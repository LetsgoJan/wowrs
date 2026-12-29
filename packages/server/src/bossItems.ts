import { BOW, COAT_LESS_PERCENT, CROWN, FEATHER, MAUL, SHELL, SHIELD_COOLDOWN_MS, STOPPER, TOME, isBoss, wears, type BossItem } from "@prymoris/shared";
import type { Ball, WardedHit } from "./ball";

/** What the special items of the bosses do for who wears them (see Boss items in docs/DESIGN.md). With balanced levels in the arena they do nothing. */

/** The items that work once in a while. Their time goes on when they are taken off, and is saved. */
export const COOLDOWN_ITEMS = ["wardensShield", "borrowedShell", "timeStopper"] as const satisfies readonly BossItem[];
export type ItemCooldowns = Partial<Record<(typeof COOLDOWN_ITEMS)[number], number>>;

/** Fire of the Tome of Fire on a ball: how much damage it still does, and in how much time. */
export interface Ember extends Pick<WardedHit, "element" | "style"> {
  playerId: string;
  damage: number;
  msLeft: number;
}

export function hasBossItem(ball: Ball, item: BossItem): boolean {
  return !ball.isNpc && !ball.balanced && wears(item, ball.equipment);
}

/** Does this item work now? Then its cooldown begins. */
function use(ball: Ball, item: keyof ItemCooldowns, cooldownMs: number): boolean {
  if (!hasBossItem(ball, item) || (ball.itemCooldowns?.[item] ?? 0) > 0) return false;
  (ball.itemCooldowns ??= {})[item] = cooldownMs;
  return true;
}

/** The Warden's Shield: does it stop this hit? */
export function blocksHit(ball: Ball): boolean {
  return use(ball, "wardensShield", SHIELD_COOLDOWN_MS);
}

/** The Time Stopper: does it save this player from a deadly hit? */
export function savesLife(ball: Ball): boolean {
  if (!use(ball, "timeStopper", STOPPER.cooldownMs)) return false;
  ball.savedMs = STOPPER.safeMs;
  return true;
}

/** The Borrowed Shell: does it begin to protect now, after damage? */
export function shellCloses(ball: Ball): boolean {
  if (ball.health <= 0 || ball.health >= (ball.maxHealth * SHELL.belowPercent) / 100 || !use(ball, "borrowedShell", SHELL.cooldownMs)) return false;
  ball.shellMs = SHELL.ms;
  return true;
}

/** The part of all damage that a ball takes: less in the Borrowed Shell. */
export function takenFactor(ball: Ball): number {
  return ball.shellMs !== undefined && hasBossItem(ball, "borrowedShell") ? 1 - SHELL.lessPercent / 100 : 1;
}

/** The part of burning and poison that a ball takes: less in the Rag Coat. */
export function overTimeFactor(ball: Ball): number {
  return hasBossItem(ball, "ragCoat") ? 1 - COAT_LESS_PERCENT / 100 : 1;
}

/** Crawler Boots: nothing slows, freezes or stuns this ball (only its own shooting still slows it). */
export function unstoppable(ball: Ball): boolean {
  return hasBossItem(ball, "crawlerBoots");
}

/** The Hollow Crown: the damage of its attacks, more after every creature it defeated. */
export function crownMultiplier(ball: Ball): number {
  return ball.crown && hasBossItem(ball, "hollowCrown") ? 1 + (CROWN.percent * ball.crown.count) / 100 : 1;
}

/** A player defeated a creature. */
export function crownKill(player: Ball): void {
  if (hasBossItem(player, "hollowCrown")) player.crown = { count: Math.min(CROWN.most, (player.crown?.count ?? 0) + 1), msLeft: CROWN.ms };
}

/** The Ramhead Maul: is the swing that begins now a strong one? Every attack begins the rest again. */
export function strongSwing(player: Ball): boolean {
  return hasBossItem(player, "ramheadMaul") && (player.restMs ?? 0) >= MAUL.restMs;
}

/** What a hit of a player does besides its damage: the Tome of Fire sets on fire, the Winter Feather slows. */
export function playerHitEffects(attacker: Ball, target: Ball, hit: WardedHit, dealt: number): void {
  if (hasBossItem(attacker, "tomeOfFire") && (TOME.elements as readonly string[]).includes(hit.element)) {
    const embers = (target.embers ??= []);
    let ember = embers.find((e) => e.playerId === attacker.id && e.element === hit.element && e.style === hit.style);
    if (!ember) embers.push((ember = { playerId: attacker.id, element: hit.element, style: hit.style, damage: 0, msLeft: 0 }));
    ember.damage += (dealt * TOME.percent) / 100; // what still burns is not lost
    ember.msLeft = TOME.ms;
  }
  // The parts of the big bosses have no brain.
  if (hit.style === "ranged" && target.brain && !isBoss(target.name) && hasBossItem(attacker, "winterFeather")) target.chilledMs = FEATHER.ms;
}

/** How fast an NPC walks: slower after a hit of a player with the Winter Feather. */
export function chillFactor(npc: Ball): number {
  return npc.chilledMs !== undefined ? 1 - FEATHER.slowPercent / 100 : 1;
}

/** How much further than usual an NPC follows this player: as much as its Heartwood Bow reaches further. */
export function extraLeash(player: Ball): number {
  return player.style === "ranged" && hasBossItem(player, "heartwoodBow") ? BOW.leash : 0;
}

/** Counts down everything the items began. */
export function tickBossItems(balls: readonly Ball[], dtMs: number): void {
  for (const b of balls) {
    if (b.chilledMs !== undefined && (b.chilledMs -= dtMs) <= 0) delete b.chilledMs;
    if (b.isNpc) continue;
    b.restMs = (b.restMs ?? 0) + dtMs;
    if (b.savedMs !== undefined && (b.savedMs -= dtMs) <= 0) delete b.savedMs;
    if (b.shellMs !== undefined && (b.shellMs -= dtMs) <= 0) delete b.shellMs;
    if (b.crown && (b.crown.msLeft -= dtMs) <= 0) delete b.crown;
    if (!b.itemCooldowns) continue;
    for (const item of COOLDOWN_ITEMS) if (b.itemCooldowns[item] !== undefined && (b.itemCooldowns[item] -= dtMs) <= 0) delete b.itemCooldowns[item];
    if (Object.keys(b.itemCooldowns).length === 0) delete b.itemCooldowns;
  }
}

/** Reads saved cooldowns defensively. Undefined when there are none. */
export function parseItemCooldowns(raw: unknown): ItemCooldowns | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const most = { wardensShield: SHIELD_COOLDOWN_MS, borrowedShell: SHELL.cooldownMs, timeStopper: STOPPER.cooldownMs };
  const cooldowns: ItemCooldowns = {};
  for (const item of COOLDOWN_ITEMS) {
    const ms = (raw as Record<string, unknown>)[item];
    if (typeof ms === "number" && ms > 0) cooldowns[item] = Math.min(ms, most[item]);
  }
  return Object.keys(cooldowns).length > 0 ? cooldowns : undefined;
}

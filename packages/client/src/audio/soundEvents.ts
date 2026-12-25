import {
  ITEM_TYPES,
  TIDE_WARDEN,
  bulletPosition,
  countItem,
  type BallState,
  type BulletHit,
  type BulletShot,
  type Inventory,
  type PlayerPossessions,
  type JobView,
  type WorkState,
} from "@prymoris/shared";
import { nearWizard } from "../shopScreen";
import { SNAP_DISTANCE } from "../prediction";
import type { SoundEvent } from "./player";
import { LOCK_RATTLES, RECALL_SOUNDS, SPELL_SOUNDS } from "./sounds";

/**
 * Which sounds to play, found by comparing what the client knew before with what it knows now
 * (see Audio in docs/DESIGN.md). Nothing here plays sound: these are plain functions that can be
 * tested without a browser.
 */

/** Sounds of the balls on the map: getting hit, NPCs defeated, level ups, switching spell, freezing; and of the own player: spells unlocked (by an altar, its lock rattling while it is unlocked, or the Wizard) and a recall, from its start until it is done. */
export function ballSounds(before: readonly BallState[] | null, now: readonly BallState[], myId: string | null): SoundEvent[] {
  if (!before) return [];
  const events: SoundEvent[] = [];
  const old = new Map(before.map((b) => [b.id, b]));
  for (const b of now) {
    const prev = old.get(b.id);
    const at = { x: b.x, y: b.y, source: b.id };
    // The Tide Warden comes out of the sea; his shield of water comes and goes with a splash.
    if (b.isNpc && b.name === TIDE_WARDEN && !prev) events.push({ sound: "seaRises", ...at });
    if (!prev) continue;
    if (b.isNpc && !b.shielded !== !prev.shielded) events.push({ sound: "splash", ...at });
    if (b.health < prev.health) events.push({ sound: "hit", ...at });
    if (b.frozen && !prev.frozen) events.push({ sound: "freeze", ...at });
    if (b.isNpc) continue;
    if (b.element !== prev.element) events.push({ sound: SPELL_SOUNDS[b.element], ...at });
    // Every level up (of any element in any combat style) raises the total level.
    if (b.totalLevel > prev.totalLevel) events.push({ sound: "levelUp", ...at });
    if (b.id !== myId) continue;
    if (b.availableSpells.some((e) => !prev.availableSpells.includes(e))) events.push({ sound: nearWizard(b, now) ? "spellAvailable" : "spellUnlock" });
    if (b.recall !== undefined && recallStep(b.recall) !== recallStep(prev.recall)) events.push({ sound: RECALL_SOUNDS[recallStep(b.recall)] });
    if (b.unlocking && rattleStep(b.unlocking.progress) !== (prev.unlocking ? rattleStep(prev.unlocking.progress) : -1)) events.push({ sound: LOCK_RATTLES[rattleStep(b.unlocking.progress)] });
    // A recall in the town itself: the map stays the same.
    if (prev.recall !== undefined && b.recall === undefined && Math.hypot(b.x - prev.x, b.y - prev.y) > SNAP_DISTANCE) events.push({ sound: "teleport" });
  }
  const ids = new Set(now.map((b) => b.id));
  for (const b of before) {
    if (!ids.has(b.id) && b.isNpc && !b.friendly) events.push({ sound: "npcDefeated", x: b.x, y: b.y, source: b.id });
  }
  return events;
}

/** Which of LOCK_RATTLES an unlock at an altar has reached. */
function rattleStep(progress: number): number {
  return Math.min(LOCK_RATTLES.length - 1, Math.floor(progress * LOCK_RATTLES.length));
}

/** Which of RECALL_SOUNDS a recall has reached; -1 without a recall. */
function recallStep(progress: number | undefined): number {
  return progress === undefined ? -1 : Math.min(RECALL_SOUNDS.length - 1, Math.floor(progress * RECALL_SOUNDS.length));
}

/** Sounds of the world: trees that fall (become a stump) and ore rocks that are mined (become empty). */
export function workSounds(before: WorkState | null, now: WorkState): SoundEvent[] {
  if (!before) return [];
  const events: SoundEvent[] = [];
  for (const s of now.stumps) {
    if (!before.stumps.some((o) => o.x === s.x && o.y === s.y)) events.push({ sound: "treeFall", x: s.x, y: s.y });
  }
  for (const r of now.rocks) {
    const prev = before.rocks.find((o) => o.x === r.x && o.y === r.y);
    if (prev && prev.crack !== null && r.crack === null) events.push({ sound: "rockCrumble", x: r.x, y: r.y });
  }
  return events;
}

/** Sounds of fire bullets: where they are fired, and where they hit something (from the shots seen before). */
export class BulletSounds {
  private shots = new Map<number, BulletShot>();

  receive(shots: readonly BulletShot[], hits: readonly BulletHit[]): SoundEvent[] {
    const events: SoundEvent[] = [];
    for (const s of shots) {
      this.shots.set(s.id, s);
      events.push({ sound: "shot", x: s.x, y: s.y });
    }
    for (const h of hits) {
      const shot = this.shots.get(h.id);
      if (!shot) continue;
      this.shots.delete(h.id);
      events.push({ sound: "bulletHit", ...bulletPosition(shot, h.time) });
    }
    // Bullets that never hit anything fly away: forget the oldest.
    while (this.shots.size > 200) this.shots.delete(this.shots.keys().next().value!);
    return events;
  }

  clear(): void {
    this.shots.clear();
  }
}

/** The inventory got more of some item (a job success, a supply object): one pop. */
export function inventorySounds(before: Inventory | null, now: Inventory): SoundEvent[] {
  if (!before) return [];
  return ITEM_TYPES.some((item) => countItem(now, item) > countItem(before, item)) ? [{ sound: "pop" }] : [];
}

/**
 * Sounds of the Wizard's shop: coins paid (the coin jingle), a health potion drunk (a gulp; not
 * when the player dropped one since `before`), and teleporting unlocked with the scroll (a chime).
 */
export function shopSounds(before: PlayerPossessions | null, now: PlayerPossessions, dropped: boolean): SoundEvent[] {
  if (!before) return [];
  const events: SoundEvent[] = [];
  if (now.coins < before.coins) events.push({ sound: "coins" });
  if (!dropped && countItem(now.inventory, "healthPotion") < countItem(before.inventory, "healthPotion")) events.push({ sound: "gulp" });
  if (now.teleportUnlocked && !before.teleportUnlocked) events.push({ sound: "chime" });
  return events;
}

function sameAttempt(a: JobView, b: JobView): boolean {
  return a.job === b.job && a.x === b.x && a.y === b.y;
}

/**
 * Sounds of the own job: starting an attempt, how it ended (`rewarded`: the server said it
 * succeeded), and the minigame (the bobber dipping, a good chop, ...).
 */
export function jobSounds(before: JobView | null, now: JobView | null, rewarded: boolean): SoundEvent[] {
  if (!now) return before ? [{ sound: rewarded ? "success" : "fail" }] : [];
  const fresh = !before || !sameAttempt(before, now);
  const prev = fresh ? null : before;
  const events: SoundEvent[] = fresh ? [{ sound: "jobStart" }] : [];
  const push = (sound: SoundEvent["sound"]) => events.push({ sound });
  switch (now.job) {
    case "fishing":
      if (now.dipping && !(prev?.job === "fishing" && prev.dipping)) push("splash");
      break;
    case "woodcutting":
      if (now.chops > (prev?.job === "woodcutting" ? prev.chops : 0)) push("chop");
      break;
    case "mining":
      if (now.hits > (prev?.job === "mining" ? prev.hits : 0)) push("clink");
      break;
    case "smelting":
      if (prev?.job === "smelting" && now.temperature > prev.temperature) push("roar");
      break;
    case "cooking":
      if (now.stage === "raw") push("sizzle");
      else if (prev?.job === "cooking" && prev.stage === "raw") push("ding");
      break;
    case "iceSawing":
      if (prev?.job === "iceSawing" && now.sawn > prev.sawn) push("scrape");
      break;
    case "brewing":
      if (!prev || (prev.job === "brewing" && prev.whistling !== now.whistling)) push("whistle");
      if (prev?.job === "brewing" && now.releases > prev.releases) push("hiss");
      break;
  }
  return events;
}

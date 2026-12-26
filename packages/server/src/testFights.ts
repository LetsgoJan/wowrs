import {
  COMBAT_STYLES,
  ELEMENTS,
  MOVE_STEP_MS,
  PROJECTILES,
  TICK_MS,
  allStyles,
  elementDamageMultiplier,
  emptyInventory,
  npcStyle,
  perElement,
  styleBeats,
  xpForLevel,
  type CalledNpcType,
  type CombatStyle,
} from "@prymoris/shared";
import { CENTER, TEST_MAP } from "./testWorld";
import { World } from "./world";

/**
 * Whole fights of one player who plays well against one NPC, for the balance tests: with the element with the 50% bonus, and
 * it moves. The player has this level in every element and combat style, and no armour or potions.
 */

/**
 * How the player fights.
 * - trade: stands next to the NPC and swings (melee).
 * - kite: shoots, and keeps walking away from the NPC when it comes close.
 * - sidestep: shoots from a distance and walks sideways half of the time: a person does not dodge everything.
 */
export type Tactic = "trade" | "kite" | "sidestep";
const TACTICS: readonly Tactic[] = ["trade", "kite", "sidestep"];

/**
 * The player steps aside this long, and then stands still this long (ms). Not a round number: with 1000 it would dodge every
 * shot of an NPC that shoots every 2 seconds.
 */
const SIDESTEP_MS = 1150;
/** The player stays this far from the middle of the open test map, so it never runs into the edge. */
const ROOM = 600;

export interface FightResult {
  won: boolean;
  /** The part of its health that the player lost. */
  lost: number;
  seconds: number;
}

export function skilledFight(type: CalledNpcType, level: number, tactic: Tactic, style: CombatStyle): FightResult {
  const world = new World(() => 0.5, TEST_MAP);
  const reach = style === "melee" ? type.radius + 14 : Math.min(200, PROJECTILES[style].range - 20);
  const element = ELEMENTS.find((e) => elementDamageMultiplier(e, type.element) === 1.5)!;
  world.addPlayer("a", "Alice", {
    progress: {
      styleXp: allStyles(perElement(xpForLevel(level))),
      style,
      unlockedSpells: [...ELEMENTS],
      element,
      mapId: "frelyord",
      position: { x: CENTER + reach, y: CENTER },
      health: null,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: true,
      scrollBought: false,
    },
  });
  const id = world.spawnNpcAt({ ...type, spawnMarker: "goblinSpawn" }, CENTER, CENTER);
  let seq = 0;
  let lost = 0;
  let ms = 0;
  for (; ms < 240_000; ms += TICK_MS) {
    const balls = world.snapshot();
    const me = balls.find((b) => b.id === "a");
    const npc = balls.find((b) => b.id === id);
    if (!me) return { won: false, lost: 1, seconds: ms / 1000 };
    lost = 1 - me.health / me.maxHealth;
    if (!npc) return { won: true, lost, seconds: ms / 1000 };
    world.aim("a", { x: npc.x, y: npc.y });
    const to = walk(tactic, me, npc, reach, ms);
    for (let i = 0; i < TICK_MS / MOVE_STEP_MS; i++) {
      world.setInput("a", { left: to.x < -0.38, right: to.x > 0.38, up: to.y < -0.38, down: to.y > 0.38 }, ++seq);
    }
    world.tick(TICK_MS);
  }
  return { won: false, lost, seconds: ms / 1000 };
}

/** The direction (unit length, or 0) in which the player walks now. */
function walk(tactic: Tactic, me: { x: number; y: number }, npc: { x: number; y: number }, reach: number, ms: number): { x: number; y: number } {
  const still = { x: 0, y: 0 };
  const dx = me.x - npc.x;
  const dy = me.y - npc.y;
  const distance = Math.hypot(dx, dy) || 1;
  const away = { x: dx / distance, y: dy / distance };
  const near = { x: -away.x, y: -away.y };
  if (tactic === "trade") return distance > reach ? near : still;
  if (distance > reach + 10) return near;
  if (tactic === "sidestep") return Math.floor(ms / SIDESTEP_MS) % 2 ? still : { x: -away.y, y: away.x };
  if (distance > reach - 30) return still;
  // Away from the NPC, but bending back to the middle when it gets too far from it.
  const outX = (me.x - CENTER) / ROOM;
  const outY = (me.y - CENTER) / ROOM;
  const pull = Math.hypot(outX, outY) ** 4;
  const side = Math.sign(away.x * outY - away.y * outX) || 1;
  const x = away.x + pull * side * away.y;
  const y = away.y - pull * side * away.x;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

/** The best this player can do: over all tactics, with the combat style that beats that of the NPC, or melee to trade. */
export function bestFight(type: CalledNpcType, level: number): FightResult {
  const strong = COMBAT_STYLES.find((s) => styleBeats(s, npcStyle(type)))!;
  const results = TACTICS.flatMap((tactic) => {
    const styles: CombatStyle[] = tactic === "trade" ? ["melee"] : strong === "melee" ? ["ranged"] : [strong];
    return styles.map((style) => skilledFight(type, level, tactic, style));
  });
  return results.reduce((best, r) => ((r.won && !best.won) || (r.won === best.won && r.lost < best.lost) ? r : best));
}

/** The lowest level (in steps of 1) at which this player wins; 100 when it never does. */
export function levelNeeded(type: CalledNpcType): number {
  let low = 1;
  let high = 100;
  while (low < high) {
    const level = Math.floor((low + high) / 2);
    if (bestFight(type, level).won) high = level;
    else low = level + 1;
  }
  return low;
}

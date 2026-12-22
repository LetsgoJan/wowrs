import {
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  regenPerSecond,
  tileCenter,
  type Element,
} from "@wowrs/shared";
import { openMap } from "./testBalls";
import { RepeatXp } from "./repeatXp";
import { World, type Random } from "./world";

/** Shared setup for the World tests (world.*.test.ts). */

/** Random that returns the given values in turn. */
export function fixedRandom(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

/** Most tests use an open 200 x 200 tile map (2000 x 2000 units) with the player spawn in the middle. */
export const TEST_MAP = openMap(200);
export const WORLD_SIZE = 2000;
export const CENTER = tileCenter(100);

/** Full health of a new player, and how much it regenerates per second. */
export const FULL = DEFAULT_PLAYER_STATS.maxHealth;
export const REGEN = regenPerSecond(DEFAULT_PLAYER_STATS);

export function testWorld(random?: Random, map = TEST_MAP) {
  return new World(random, map);
}

/** World with one player "a" on the player spawn in the center. */
export function worldWithPlayerInCenter() {
  const world = testWorld(fixedRandom(0));
  world.addPlayer("a", "Alice");
  return world;
}

/** The velocity of a ball (units per second). */
export function vel(world: World, id = "a") {
  const p = world.snapshot().find((p) => p.id === id)!;
  return { vx: p.vx, vy: p.vy };
}

export function pos(world: World, id = "a") {
  const p = world.snapshot().find((p) => p.id === id)!;
  return { x: p.x, y: p.y };
}

/** Unlocks an elemental spell and switches to it. */
export function chooseSpell(world: World, id: string, element: Element) {
  world.unlockSpell(id, element);
  world.setElement(id, element);
}

export function hp(world: World, id = "a") {
  return world.snapshot().find((p) => p.id === id)!.health;
}

/**
 * Combat and XP tests use an earth player against earth Goblins: the only pairing
 * without an elemental damage bonus in either direction.
 */
export const EARTH_RANDOM = fixedRandom(2.5 / 7); // ELEMENTS[2] = earth

export function worldWithEarthPlayer() {
  const world = testWorld(EARTH_RANDOM);
  world.addPlayer("a", "Alice");
  return world;
}


/**
 * Makes a player count as walking (its velocity is not 0) without moving it: NPCs only start chasing players
 * that do not stand completely still (see NPC behaviour in docs/DESIGN.md). Its next movement step sets its
 * velocity as usual.
 */
export function walking(world: World, id = "a"): void {
  const ball = world.takePlayer(id)!;
  ball.vx = 1e-6;
  world.putPlayer(ball);
}

/**
 * For tests about XP that fight a harmless dummy for long: it evades (it deals no damage), which is a reset, and after
 * that the player would get repeat XP. This world forgets every kill and reset, so the player always gets full XP.
 */
export function withoutRepeatXp(world: World): World {
  world.repeatXp = new RepeatXp(() => 0);
  world.repeatXp.mark = () => {};
  return world;
}

/** A player holds the mouse button on this point (with melee: it swings there every second), and counts as walking, so that NPCs near it fight back. */
export function attack(world: World, x: number, y = CENTER, id = "a"): void {
  walking(world, id);
  world.aim(id, { x, y });
}

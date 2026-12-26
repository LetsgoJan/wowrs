import { describe, it, expect } from "vitest";
import { allStyles } from "@prymoris/shared";
import { BULLET_DAMAGE, BULLET_LIFETIME_MS, FIRE_SPITTER_SHOTS_PER_SECOND, perElement, tileCenter, xpForLevel } from "@prymoris/shared";
import { parseProgress } from "./progress";
import { FireSpitters } from "./fireSpitters";
import { mapFromRows, testPlayer } from "./testBalls";
import { World } from "./world";

/** Deterministic pseudo-random numbers in [0, 1). */
function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Random for one predictable shot: the first wait is 0 and the first angle 0 (to the right);
 * after that it returns almost 1, so the next shot only comes after more than 1.8 seconds.
 */
function oneShotRight() {
  let i = 0;
  return () => (i++ < 2 ? 0 : 1 - 1e-12);
}

describe("FireSpitters", () => {
  it("fire FIRE_SPITTER_SHOTS_PER_SECOND bullets per second on average, at random moments", () => {
    const spitters = new FireSpitters([{ x: 0, y: 0 }], seeded());
    for (let t = 0; t < 100_000; t += 50) spitters.tick(t, t + 50, []);
    const { shots } = spitters.takeEvents();
    expect(shots.length / 100).toBeGreaterThan(FIRE_SPITTER_SHOTS_PER_SECOND * 0.95);
    expect(shots.length / 100).toBeLessThan(FIRE_SPITTER_SHOTS_PER_SECOND * 1.05);
    const gaps = new Set(shots.slice(1).map((s, i) => Math.round(s.firedAt - shots[i].firedAt)));
    expect(gaps.size).toBeGreaterThan(20); // not at a fixed rhythm
  });

  it("fire in random directions, from the spitter", () => {
    const spitters = new FireSpitters([{ x: 30, y: 40 }], seeded(7));
    spitters.tick(0, 2000, []);
    const { shots } = spitters.takeEvents();
    for (const s of shots) {
      expect([s.x, s.y]).toEqual([30, 40]);
      expect(Math.hypot(s.dx, s.dy)).toBeCloseTo(1);
    }
    const quadrants = new Set(shots.map((s) => `${Math.sign(s.dx)},${Math.sign(s.dy)}`));
    expect(quadrants.size).toBe(4);
  });

  it("hit a player in the way for BULLET_DAMAGE, after which the bullet is gone", () => {
    const spitters = new FireSpitters([{ x: 0, y: 0 }], oneShotRight());
    const player = testPlayer("p", 100, 0);
    let total = 0;
    for (let t = 0; t < 1000; t += 50) total += spitters.tick(t, t + 50, [player]).get("p") ?? 0;
    expect(total).toBe(BULLET_DAMAGE);
    const { hits } = spitters.takeEvents();
    expect(hits).toHaveLength(1);
    expect(hits[0].time).toBeGreaterThan(0);
    expect(hits[0].time).toBeLessThan(400); // ~86 units at 256 per second
    expect(spitters.bullets).toHaveLength(0);
  });

  it("drop bullets at the end of their range", () => {
    const spitters = new FireSpitters([{ x: 0, y: 0 }], oneShotRight());
    spitters.tick(0, 50, []);
    expect(spitters.bullets).toHaveLength(1);
    spitters.tick(50, BULLET_LIFETIME_MS + 100, []);
    expect(spitters.bullets).toHaveLength(0);
  });
});

describe("World with a fire spitter", () => {
  it("hurts players with bullets and reports the shots and hits", () => {
    // A spitter in lava, next to hot floor with the player spawn.
    const map = mapFromRows(["LLLhhhhh", "LXLhhPhh", "LLLhhhhh"]);
    // The spitter fires right away, straight to the right (towards the player).
    const world = new World(oneShotRight(), map);
    // Level 20 in every element, enough health for a bullet (a new player would die of it).
    world.addPlayer("a", "Alice", { progress: { ...parseProgress("{}", "fire"), styleXp: allStyles(perElement(xpForLevel(20))), position: null } });
    const max = world.snapshot()[0].health;
    for (let i = 0; i < 10; i++) world.tick(50);
    expect(world.snapshot()[0].health).toBe(max - BULLET_DAMAGE);
    const { shots, hits } = world.takeBulletEvents();
    expect(shots[0]).toMatchObject({ x: tileCenter(1), y: tileCenter(1), dx: 1 });
    expect(hits).toEqual([{ id: shots[0].id, time: expect.any(Number) }]);
    expect(world.time).toBe(500);
  });
});

it("a fire spitter does not shoot forever in one tick when the random number is 0", () => {
  const spitters = new FireSpitters([{ x: 0, y: 0 }], () => 0);
  expect(spitters.tick(0, 50, []).size).toBe(0);
});

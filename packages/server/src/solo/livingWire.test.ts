import { BUILD_MS, WIRE_POSTS, mostBonus, onWire } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { ANGRY_MS, IDLE_MS, SHOCK_DAMAGE, WAKE_HITS, WIRE_HEALTH } from "./livingWire";
import { Bot, GOOD_WEB, SoloArena, hitWirePost as hitPost, wakeWire, wirePlan } from "./testSolo";

const ALL = WIRE_HEALTH.reduce((a, b) => a + b, 0);
const inFight = (seed = 1, potions = 0) => new SoloArena({ boss: "wire" }, { level: 90, seed, potions });
const wire = (solo: SoloArena) => solo.scene.wire!;
const kinds = (solo: SoloArena) => Object.values(wire(solo).bodies);
const body = (solo: SoloArena, kind: string) => solo.bodies.find((b) => wire(solo).bodies[b.id] === kind)!;

const hitBall = (solo: SoloArena, times: number) => {
  const ball = body(solo, "ball");
  for (let i = 0; i < times; i++) expect(ball.ward!.factor({ element: "earth", style: "ranged", from: ball, firedAt: 0 })).toBe(0);
};
const lay = (solo: SoloArena, from: number) => {
  if (from === 0) wakeWire(solo);
  else for (const i of GOOD_WEB.slice(from, from + 4)) hitPost(solo, i);
  solo.watch(100);
};
/** Hurts the boss so that this much is left of all its health, and lays the next wires. */
const next = (solo: SoloArena, left: number, from: number) => {
  solo.world.damage(body(solo, "ball").id, solo.scene.bar.left * ALL - left);
  solo.watch(100);
  expect(wire(solo).building).toBeDefined();
  lay(solo, from);
};

describe("the Living Wire", () => {
  it("begins with three wires that the player lays, from post to post", () => {
    const solo = inFight();
    solo.watch(100);
    expect(wire(solo).building).toMatchObject({ left: 3, from: null });
    expect(body(solo, "ball").ward!.untouchable).toBe(true);
    hitPost(solo, 0);
    hitPost(solo, 9);
    hitPost(solo, 0); // there is one already
    expect(wire(solo)).toMatchObject({ laid: [[0, 9]], wires: [], building: { left: 2, from: 0 } });
    hitPost(solo, 6);
    hitPost(solo, 8);
    hitBall(solo, WAKE_HITS);
    solo.watch(100);
    expect(wire(solo)).toMatchObject({ laid: [], wires: [[0, 9], [0, 6], [6, 8]] });
    expect(wire(solo).building).toBeUndefined();
    expect(body(solo, "ball").ward!.untouchable).toBeFalsy();
  });

  it("sleeps for as long as the player wants, until it is hit 10 times with the first web laid", () => {
    const solo = inFight();
    const player = solo.player!;
    const ball = { ...body(solo, "ball") };
    const quiet = () => {
      solo.run(60_000);
      expect(player.health).toBe(player.maxHealth);
      expect(solo.scene).toMatchObject({ marks: [], stings: [], bar: { left: 1 } });
      expect(body(solo, "ball")).toMatchObject({ x: ball.x, y: ball.y });
      expect(wire(solo).wires).toEqual([]);
    };
    quiet();
    expect(wire(solo)).toMatchObject({ building: { left: 3, from: null }, asleep: 10 });
    expect(wire(solo).building!.until).toBeUndefined();
    for (const i of GOOD_WEB.slice(0, 4)) hitPost(solo, i);
    quiet();
    expect(wire(solo).laid).toHaveLength(3);
    expect(wire(solo).building).toBeUndefined();
    hitBall(solo, 9);
    quiet();
    expect(wire(solo).asleep).toBe(1);
    hitBall(solo, 1);
    solo.watch(100);
    expect(wire(solo).asleep).toBeUndefined();
    expect(wire(solo).wires).toHaveLength(3);
    solo.watch(5000);
    expect(body(solo, "ball")).not.toMatchObject({ x: ball.x, y: ball.y });
  });

  it("lays the next wires itself when the time is up", () => {
    const solo = inFight();
    lay(solo, 0);
    solo.world.damage(body(solo, "ball").id, WIRE_HEALTH[0] + 10);
    solo.watch(100);
    expect(wire(solo).building!.until).toBeGreaterThan(solo.world.time);
    solo.watch(BUILD_MS + 100);
    expect(wire(solo).wires).toHaveLength(6);
    expect(kinds(solo)).toEqual(["ball", "spear"]);
  });

  it("gets another body with every three wires, with one health bar for all", () => {
    const solo = inFight();
    lay(solo, 0);
    expect(kinds(solo)).toEqual(["ball"]);
    next(solo, WIRE_HEALTH[1] + WIRE_HEALTH[2] - 10, 3);
    expect(kinds(solo)).toEqual(["ball", "spear"]);
    next(solo, WIRE_HEALTH[2] - 10, 6);
    expect(kinds(solo)).toEqual(["ball", "spear", "plasma"]);
    expect(wire(solo).wires).toHaveLength(9);
    expect(wire(solo).gaps).toMatchObject({ width: 70, speed: 85 });
    solo.world.damage(body(solo, "plasma").id, WIRE_HEALTH[2] * 0.8);
    solo.watch(100);
    expect(solo.scene.bar.left).toBeLessThan(0.1);
    expect(wire(solo).gaps.speed).toBe(170);
    solo.world.damage(body(solo, "spear").id, WIRE_HEALTH[2]);
    solo.watch(100);
    expect(solo.won).toBe(true);
    expect(solo.bodies).toEqual([]);
  });

  it("takes more from a narrow web, and from shots that cross wires", () => {
    const solo = inFight();
    lay(solo, 0);
    const ball = body(solo, "ball");
    const { bonus } = wire(solo);
    expect(bonus).toBeGreaterThan(0);
    expect(bonus).toBeLessThanOrEqual(mostBonus(3));
    // Straight through the middle of the first wire.
    const [a, b] = [WIRE_POSTS[0], WIRE_POSTS[9]];
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    Object.assign(ball, { x: middle.x + 12, y: middle.y - 20 });
    const melee = ball.ward!.factor({ element: "earth", style: "ranged", from: ball })!;
    const shot = ball.ward!.factor({ element: "earth", style: "ranged", from: { x: middle.x - 12, y: middle.y + 20 }, firedAt: 0 })!;
    expect(melee).toBeCloseTo(1.95 * (1 + bonus / 100));
    expect(shot / melee).toBeCloseTo(1.15);
  });

  it("shocks who touches a wire, but not in its gap", () => {
    const solo = inFight();
    lay(solo, 0);
    solo.watch(1500);
    const player = solo.player!;
    const { gaps } = wire(solo);
    const far = () => gaps.far + ((solo.world.time - gaps.at) * gaps.speed) / 1000;
    const on = (u: number) => ({ x: WIRE_POSTS[0].x + (WIRE_POSTS[9].x - WIRE_POSTS[0].x) * u, y: WIRE_POSTS[0].y + (WIRE_POSTS[9].y - WIRE_POSTS[0].y) * u });
    const place = [0.3, 0.7].map(on).find((p) => onWire([0, 9], 0, far(), gaps.width + 40, p, 3))!;
    Object.assign(player, place, { health: player.maxHealth });
    solo.run(50);
    expect(player.maxHealth - player.health).toBeGreaterThan(SHOCK_DAMAGE * 0.8);
    expect(player.frozenMs).toBeGreaterThan(0);
  });

  it("gets angry when a body is left alone, and swaps wires when the player does nothing", () => {
    const solo = inFight();
    lay(solo, 0);
    const before = wire(solo).wires;
    solo.watch(IDLE_MS + 200);
    expect(wire(solo).wires).toHaveLength(3);
    expect(wire(solo).wires).not.toEqual(before);
    solo.watch(ANGRY_MS);
    expect(wire(solo).angry).toEqual([body(solo, "ball").id]);
    solo.world.damage(body(solo, "ball").id, 10);
    solo.watch(50);
    expect(wire(solo).angry).toEqual([]);
  });

  it("can be beaten by who dodges and brought potions, but not by who stands still", () => {
    const won = [1, 2, 3].map((seed) => inFight(seed, 14)).map((solo) => solo.play(new Bot(solo, wirePlan, 100)).won);
    expect(won).toContain(true);
    const still = inFight();
    lay(still, 0);
    still.run(90_000);
    expect(still.player).toBeUndefined();
  });
});

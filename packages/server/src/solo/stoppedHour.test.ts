import { ARENA_MIDDLE, midnightDark } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { BELL_STROKES, ECHO_MS, HOUR_LEVEL, LAST_HEALTH, LAST_STOP_MS, PART_HEALTH, STOP_EVERY_MS } from "./stoppedHour";
import { Bot, SoloArena, hourPlan } from "./testSolo";

const ALL = PART_HEALTH * 3 + LAST_HEALTH;
const inFight = (seed = 1) => new SoloArena({ boss: "hour" }, { level: 99, seed });
const hour = (solo: SoloArena) => solo.scene.hour!;
const he = (solo: SoloArena) => solo.bodies[0];
/** Goes on until this is so, with a player that nothing kills. */
function until(solo: SoloArena, so: () => boolean, most = 60_000): void {
  for (let t = 0; t < most && !so(); t += 50) solo.watch(50);
  expect(so()).toBe(true);
}
const leave = (solo: SoloArena, health: number) => solo.world.damage(he(solo).id, he(solo).health - health);
const mine = (solo: SoloArena) => hour(solo).shots.filter((s) => s.mine);

describe("the Stopped Hour", () => {
  it("is one above the highest level of a player, and begins with ice", () => {
    const solo = inFight();
    expect(he(solo)).toMatchObject({ level: HOUR_LEVEL, element: "ice", maxHealth: ALL });
    expect(hour(solo).part).toBe(0);
  });

  it("is hit by the shots of the player, that fly in the time of the fight", () => {
    const solo = inFight();
    solo.watch(200, () => solo.fight("fire", "ranged", he(solo)));
    expect(mine(solo).length).toBeGreaterThan(0);
    solo.watch(2000, () => solo.fight("fire", "ranged", he(solo)));
    expect(he(solo).health).toBeLessThan(ALL);
  });

  it("stops the time: all shots hang still, and fly together at the tick", () => {
    const solo = inFight();
    until(solo, () => hour(solo).stop !== undefined, STOP_EVERY_MS[0] + 5000);
    const { stop } = hour(solo);
    expect(stop!.until - stop!.from).toBeGreaterThanOrEqual(3000);
    expect(stop!.until - stop!.from).toBeLessThanOrEqual(6000);
    // From above him, away from his swings.
    const health = he(solo).health;
    const shoot = () => solo.fight("fire", "ranged", stop!);
    solo.watch(1500, shoot);
    const waiting = mine(solo);
    expect(waiting.length).toBeGreaterThan(3);
    expect(hour(solo).shots.every((s) => s.v === 0)).toBe(true);
    expect(he(solo).health).toBe(health);
    let most = 0;
    solo.watch(stop!.until - solo.world.time + 1200, () => {
      shoot();
      most = Math.max(most, hour(solo).volley?.hits ?? 0);
    });
    expect(hour(solo).stop).toBeUndefined();
    expect(most).toBeGreaterThan(4);
    expect(health - he(solo).health).toBeGreaterThan(300);
  });

  it("stands where the hand points when the clock ticks", () => {
    for (const seed of [1, 2, 3]) {
      const solo = inFight(seed);
      until(solo, () => hour(solo).stop !== undefined);
      const stop = hour(solo).stop!;
      solo.watch(stop.until - solo.world.time);
      expect(Math.hypot(he(solo).x - stop.x, he(solo).y - stop.y)).toBeLessThan(12);
    }
  });

  it("has an echo from the second part on, that is where he was three seconds ago", () => {
    const solo = inFight();
    solo.watch(1000);
    expect(hour(solo).echo).toBeUndefined();
    leave(solo, ALL - PART_HEALTH - 10);
    solo.watch(ECHO_MS + 100);
    const before = { x: he(solo).x, y: he(solo).y };
    solo.watch(ECHO_MS);
    const { echo } = hour(solo);
    expect(Math.hypot(echo!.x - before.x, echo!.y - before.y)).toBeLessThan(15);
  });

  it("turns the time back: what was shot comes home", () => {
    const solo = inFight();
    leave(solo, ALL - PART_HEALTH - 10);
    until(solo, () => {
      solo.fight("nature", "ranged", { x: solo.player!.x, y: solo.player!.y - 100 });
      return hour(solo).back !== undefined;
    });
    solo.watch(50);
    expect(mine(solo).some((s) => s.v < 0)).toBe(true);
  });

  it("makes shots slow in the dark half at midnight, and hits it at the twelfth stroke", () => {
    const solo = inFight();
    leave(solo, ALL - PART_HEALTH - 10);
    solo.watch(100);
    leave(solo, ALL - 2 * PART_HEALTH - 10);
    solo.watch(100);
    expect(hour(solo).part).toBe(2);
    until(solo, () => hour(solo).shots.some((s) => midnightDark(hour(solo).midnight!.angle, s) && s.v > 0 && s.v < 40));
    until(solo, () => hour(solo).bell?.strokes === BELL_STROKES);
    const player = solo.player!;
    const stand = (dark: boolean) => {
      const angle = hour(solo).midnight!.angle + (dark ? -1 : 1) * (Math.PI / 2);
      Object.assign(player, { x: ARENA_MIDDLE.x + Math.cos(angle) * 180, y: ARENA_MIDDLE.y + Math.sin(angle) * 180, health: player.maxHealth });
    };
    let lost = 0;
    while (hour(solo).bell) {
      stand(true);
      solo.run(50);
      lost = player.maxHealth - player.health;
    }
    expect(lost).toBeGreaterThan(1200);
  });

  it("only dies by the thirteenth stroke, a last long stop that comes again when it was not enough", () => {
    const solo = inFight();
    for (const part of [1, 2, 3]) {
      // More than enough: the rest of the fight still comes.
      leave(solo, ALL - part * PART_HEALTH);
      solo.watch(100);
      expect(hour(solo).part).toBe(part);
    }
    until(solo, () => hour(solo).stop !== undefined, 3000);
    const { stop } = hour(solo);
    expect(stop).toMatchObject({ last: true, ...ARENA_MIDDLE });
    expect(stop!.until - stop!.from).toBe(LAST_STOP_MS);
    solo.watch(LAST_STOP_MS + 500);
    until(solo, () => hour(solo).stop !== undefined, 5000);
    solo.world.damage(he(solo).id, LAST_HEALTH * 2);
    expect(solo.won).toBe(true);
  });

  it("is hard, but goes down against who dodges and aims ahead", () => {
    const left = [4, 5].map((seed) => inFight(seed)).map((solo) => solo.play(new Bot(solo, hourPlan)));
    for (const result of left) expect(result.left).toBeLessThan(75);
    const still = inFight();
    still.run(60_000);
    expect(still.player).toBeUndefined();
  });
});

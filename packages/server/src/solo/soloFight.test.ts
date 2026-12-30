import { REGEN_DELAY_MS, SOLO_BOSSES, SKELETON_COUNTERS, SOLO_BOSS_NAMES, killCounter } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import type { SoloChoice } from "../ball";
import { SoloArena, wakeWire } from "./testSolo";

const choice = (boss: (typeof SOLO_BOSSES)[number]): SoloChoice => (boss === "bones" ? { boss, skeleton: 0, levels: [20, 20, 20, 20] } : { boss });

/** Runs in circles for this long, and counts the stings that hit: those that are gone while they were close to the player. */
function stung(solo: SoloArena, ms: number): number {
  let hits = 0;
  let before = solo.scene.stings;
  solo.watch(ms, () => {
    const [player, now] = [solo.player!, solo.scene.stings];
    const a = solo.ms / 900;
    solo.fight("fire", "ranged", null, { x: Math.cos(a), y: Math.sin(a) });
    hits += before.filter((s) => !now.some((n) => n.id === s.id) && Math.hypot(s.x - player.x, s.y - player.y) < 45).length;
    before = now;
  });
  return hits;
}

describe("the stings of the solo bosses", () => {
  it("nearly always hit, also who keeps running", () => {
    for (const boss of SOLO_BOSSES) {
      const solo = new SoloArena(choice(boss), { level: boss === "bones" ? 60 : 99 });
      // The Living Wire only begins when the first web is laid; the Stopped Hour lets them hang while it stops the time.
      if (boss === "wire") wakeWire(solo);
      const hits = stung(solo, 30_000);
      expect([boss, hits >= 9 && hits <= 16]).toEqual([boss, true]);
    }
  });

  it("keep the player from healing by itself, but for a moment now and then", () => {
    const solo = new SoloArena({ boss: "hermit" });
    solo.watch(3000);
    const player = solo.player!;
    let heals = 0;
    solo.watch(40_000, () => {
      if (player.msSinceDamage > REGEN_DELAY_MS) heals += 50;
    });
    expect(heals).toBeLessThan(2000);
  });

  it("hang still while the time stands still, and are gone when the boss is beaten", () => {
    const solo = new SoloArena({ boss: "hour" }, { level: 99 });
    for (let i = 0; i < 400 && !solo.scene.hour!.stop; i++) solo.watch(50);
    solo.watch(50);
    const before = solo.scene.stings;
    solo.watch(1000);
    expect(solo.scene.stings).toEqual(before);

    const crab = new SoloArena({ boss: "hermit" });
    crab.watch(2300);
    expect(crab.scene.stings.length).toBeGreaterThan(0);
    for (const b of crab.bodies) if (b.name === "Empty House") crab.world.damage(b.id, 1e6);
    for (const b of crab.bodies) crab.world.damage(b.id, 1e6);
    crab.run(100);
    expect([crab.won, crab.scene.stings]).toEqual([true, []]);
  });
});

it("counts every solo boss once for the leaderboard when it is beaten, under its own name", () => {
  for (const boss of SOLO_BOSSES) {
    const solo = new SoloArena(choice(boss), { level: 99 });
    const beaten = () => solo.player!.counts?.[killCounter(SOLO_BOSS_NAMES[boss])];
    if (boss === "wire") wakeWire(solo);
    expect([boss, beaten()]).toEqual([boss, undefined]);
    // The end of a fight, without playing it out.
    (solo.battle as unknown as { win(text: string): void }).win("Won.");
    solo.run(500);
    expect([boss, solo.won, beaten()]).toEqual([boss, true, 1]);
    if (boss === "bones") expect(SKELETON_COUNTERS.map((id) => solo.player!.counts?.[id] ?? 0).sort()).toEqual([0, 0, 0, 0, 1]);
  }
});

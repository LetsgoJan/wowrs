import { describe, it, expect } from "vitest";
import type { BallState, Element } from "@prymoris/shared";
import { LOCK_MAX_SCALE, SpellUnlocks, UNLOCK_BURST_MS, UNLOCK_GROW_MS, lockPose, lockShards, unlockedAtAltar } from "./spellUnlock";

const ball = (id: string, availableSpells: Element[], x = 0) => ({ id, name: id, x, y: 0, availableSpells, friendly: id === "Wizard" }) as BallState;

describe("spells unlocked at an altar", () => {
  it("are the new ones of the own player", () => {
    expect(unlockedAtAltar([ball("a", ["fire"]), ball("b", [])], [ball("a", ["fire", "ice"]), ball("b", ["water"])], "a")).toEqual(["ice"]);
    expect(unlockedAtAltar([ball("a", ["fire"])], [ball("a", ["fire"])], "a")).toEqual([]);
  });

  it("not those known when joining or changing map, nor those the Wizard lends", () => {
    expect(unlockedAtAltar(null, [ball("a", ["fire"])], "a")).toEqual([]);
    expect(unlockedAtAltar([ball("a", [])], [ball("a", ["fire"]), ball("Wizard", [], 40)], "a")).toEqual([]);
  });
});

describe("the unlock animation", () => {
  it("grows the lock as far as the server says, smoothly in between; bursts it when unlocked and is over", () => {
    const unlocks = new SpellUnlocks();
    const me = (unlocking?: { element: Element; progress: number }) => ({ ...ball("a", []), unlocking }) as BallState;
    expect(unlocks.phase("fire", 0)).toBeNull();
    unlocks.serverState(me({ element: "fire", progress: 0.5 }), 1000);
    expect(unlocks.phase("fire", 1000)).toEqual({ phase: "grow", progress: 0.5 });
    expect(unlocks.phase("fire", 1000 + UNLOCK_GROW_MS / 10)!.progress).toBeCloseTo(0.6);
    expect(unlocks.phase("fire", 1000 + UNLOCK_GROW_MS)!.progress).toBeLessThan(1);
    expect(unlocks.phase("ice", 1000)).toBeNull();
    unlocks.start("fire", 2000);
    expect(unlocks.phase("fire", 2000)).toEqual({ phase: "burst", progress: 0 });
    expect(unlocks.phase("fire", 2000 + UNLOCK_BURST_MS)).toBeNull();
  });

  it("is gone when the unlock stops", () => {
    const unlocks = new SpellUnlocks();
    unlocks.serverState({ ...ball("a", []), unlocking: { element: "fire", progress: 0.7 } } as BallState, 1000);
    unlocks.serverState(ball("a", []), 1050);
    expect(unlocks.phase("fire", 1050)).toBeNull();
  });

  it("the lock starts at its normal size and only gets bigger", () => {
    const scales = [0, 0.25, 0.5, 0.75, 1].map((p) => lockPose(p, 123).scale);
    expect(scales[0]).toBe(1);
    expect(scales.at(-1)).toBe(LOCK_MAX_SCALE);
    expect([...scales].sort((a, b) => a - b)).toEqual(scales);
  });

  it("the pieces fly away from the middle", () => {
    const distance = (p: number) => Math.min(...lockShards(p).map((s) => Math.hypot(s.x, s.y)));
    expect(distance(0.5)).toBeGreaterThan(distance(0));
  });
});

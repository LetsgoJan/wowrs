import { describe, it, expect } from "vitest";
import { BELL_PLACE, BESS_PLACE, NO_INPUT, TIDE_WARDEN, DROWNED_SAILOR, emptyInventory, type Element, type ItemType } from "@wowrs/shared";
import { STEP, startDrownedBell, type DrownedBellState } from "./drownedBell";
import { holdKeys } from "./testKeys";
import { beside, questPlayer, questWorld } from "./testQuest";
import { WARDEN_PHASES, WARDEN_WAITS_MS } from "./tideWarden";
import type { World } from "./world";

/** South of the bell, on the side of the sea. */
const atBell = beside(BELL_PLACE, 0, 30);
const atBellStep = (changes: Partial<DrownedBellState> = {}): DrownedBellState => ({
  ...startDrownedBell(() => 0.3),
  notes: [0, 1, 2],
  pieces: [0, 1, 2],
  stones: 9,
  step: STEP.bell,
  hung: true,
  ...changes,
});
const ball = (world: World, name: string) => world.snapshot().find((b) => b.name === name);
const warden = (world: World) => ball(world, TIDE_WARDEN);
const run = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += 50) world.tick(50);
};
/** Takes health from the Tide Warden until his next shield (or his end). */
function weaken(world: World) {
  world.damage(warden(world)!.id, 500);
  world.tick(50);
}

describe("the bell on the cape", () => {
  it("hangs after E with the bell and its clapper, and can be rung then", () => {
    const items: ItemType[] = ["drownedBell", "bellClapper"];
    const p = questPlayer(questWorld(), atBell, { state: atBellStep({ hung: false }), inventory: emptyInventory().map((_, i) => items[i] ?? null) });
    expect([p.hint(), p.view()!.bellHangs]).toEqual(["Press E to hang the bell", false]);
    p.act();
    expect([p.hint(), p.view()!.bellHangs]).toEqual(["Press E to ring the bell", true]);
    expect(p.inventory().every((i) => i === null)).toBe(true);
    expect(warden(p.world)).toBeUndefined();
  });

  it("calls the Tide Warden, who comes to the player over the beach and the grass", () => {
    const p = questPlayer(questWorld(), beside(BELL_PLACE, 0, -30), { state: atBellStep() });
    p.act();
    expect(warden(p.world)).toBeDefined();
    expect(p.hint()).toBeNull(); // ringing again does nothing now
    run(p.world, 4000);
    expect(warden(p.world)!.inCombat).toBe(true);
  });
});

describe("the fight with the Tide Warden", () => {
  it("has three phases: a shield that only the bell breaks, with sailors, and a stronger attack", () => {
    const { world, act, hint } = questPlayer(questWorld(), atBell, { state: atBellStep(), level: 60 });
    act();
    for (let phase = 1; phase < WARDEN_PHASES.length; phase++) {
      weaken(world);
      const { health, shielded, attack } = warden(world)!;
      expect([shielded, attack]).toEqual([true, WARDEN_PHASES[phase - 1].attack]);
      expect(ball(world, DROWNED_SAILOR)).toBeDefined();
      run(world, 5000);
      expect(warden(world)!.health).toBe(health); // no damage, and no regeneration
      expect(hint()).toBe("Press E to ring the bell");
      act();
      expect(warden(world)!.shielded).toBeUndefined();
      expect(warden(world)!.attack).toBe(WARDEN_PHASES[phase].attack);
    }
    weaken(world);
    expect([warden(world), ball(world, DROWNED_SAILOR)]).toEqual([undefined, undefined]);
  });

  it("others can help, but do not see or ring the bell; everybody near who hung the bell goes on", () => {
    const world = questWorld();
    const a = questPlayer(world, atBell, { state: atBellStep(), level: 60 });
    const b = questPlayer(world, beside(BELL_PLACE, 30, 0), { id: "b", state: atBellStep(), level: 60 });
    const c = questPlayer(world, beside(BELL_PLACE, -30, 0), { id: "c", level: 60 });
    const d = questPlayer(world, BESS_PLACE, { id: "d", state: atBellStep() });
    expect(c.hint()).toBe("Press E to read the plate");
    a.act();
    for (let i = 1; i < WARDEN_PHASES.length; i++) {
      weaken(world);
      c.act(); // reads the plate
      expect(warden(world)!.shielded).toBe(true);
      b.act();
      expect(warden(world)!.shielded).toBeUndefined();
    }
    weaken(world);
    expect([a, b, d].map((p) => p.state()!.step)).toEqual([STEP.maren, STEP.maren, STEP.bell]);
    expect(c.state()).toBeUndefined();
  });

  it("who finished the quest keeps the bell, and can fight him again as often as they want", () => {
    const { world, act, hint, state, view } = questPlayer(questWorld(), atBell, { state: atBellStep({ step: STEP.done, ending: "mercy" }), level: 60 });
    expect(view()!.bellHangs).toBe(true);
    for (let fight = 0; fight < 2; fight++) {
      expect(hint()).toBe("Press E to ring the bell");
      act();
      for (let i = 1; i < WARDEN_PHASES.length; i++) {
        weaken(world);
        act();
      }
      weaken(world);
      expect(warden(world)).toBeUndefined();
      expect(state()).toMatchObject({ step: STEP.done, ending: "mercy", hung: true });
    }
  });

  it("he goes back into the sea when everybody is gone, and can be called again", () => {
    const world = questWorld();
    const p = questPlayer(world, atBell, { state: atBellStep() });
    p.act();
    weaken(world);
    questPlayer(world, BESS_PLACE);
    run(world, WARDEN_WAITS_MS - 200);
    expect(warden(world)).toBeDefined();
    run(world, 400);
    expect([warden(world), ball(world, DROWNED_SAILOR)]).toEqual([undefined, undefined]);
    questPlayer(world, atBell);
    p.act();
    expect(warden(world)!.health).toBe(warden(world)!.maxHealth);
  });
});

/**
 * Plays out the fight: the players stay near the bell and ring it as soon as he puts up his shield.
 * Returns whether they won, and the part of its health the first player has left.
 */
export function playFight(level: number, element: Element, players = 1) {
  const world = questWorld();
  const party = Array.from({ length: players }, (_, i) =>
    questPlayer(world, beside(BELL_PLACE, i * 25 - (players - 1) * 12, 30), { id: `p${i}`, state: atBellStep(), level, element }),
  );
  for (const p of party) holdKeys(world, p.id, NO_INPUT);
  party[0].act();
  let ms = 0;
  while (warden(world) && party.some((p) => world.hasBall(p.id)) && ms < 300_000) {
    world.tick(50);
    ms += 50;
    if (warden(world)?.shielded) party.find((p) => world.hasBall(p.id))?.act();
  }
  const first = world.snapshot().find((b) => b.id === "p0");
  return { won: !warden(world), left: first ? first.health / first.maxHealth : 0, seconds: ms / 1000 };
}

describe("the balance of the fight", () => {
  it("one player at an average level of 22 wins with fire, but only just; without it needs help", () => {
    const fire = playFight(22, "fire");
    expect(fire.won).toBe(true);
    expect(fire.left).toBeLessThan(0.3);
    expect(playFight(22, "water").won).toBe(false);
    expect(playFight(22, "water", 2).won).toBe(true);
  });

  it("is too much for a beginner, and no danger at level 40", () => {
    expect(playFight(15, "fire").won).toBe(false);
    expect(playFight(40, "water").won).toBe(true);
  });
});

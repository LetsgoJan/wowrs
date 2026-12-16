import { describe, it, expect } from "vitest";
import { DROWNED_SAILOR, MAUD, NO_INPUT, SEA_MONSTER_NAMES, TIDE_WARDEN, VILLAGE_PLACE, emptyInventory, type Element, type Inventory } from "@wowrs/shared";
import { STEP, startFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { holdKeys } from "./testKeys";
import { beside, questPlayer, questWorld } from "./testQuest";
import { FIRST_WAVE, QUIET_MS, SEA_MONSTER_TYPES, SEA_WAITS_MS, WARDEN_PHASES } from "./villageAttack";
import type { World } from "./world";

const home = beside(VILLAGE_PLACE, 60, 60);
const FAR = beside(VILLAGE_PLACE, -3000, 0);
const haul = (changes: Partial<FortyPacesState> = {}): FortyPacesState => ({ ...startFortyPaces(), step: STEP.haul, ...changes });
const crate = (): Inventory => emptyInventory().map((_, i) => (i === 0 ? "salvage" : null));

const monsters = (world: World) => world.snapshot().filter((b) => SEA_MONSTER_NAMES.includes(b.name));
const warden = (world: World) => world.snapshot().find((b) => b.name === TIDE_WARDEN);
const run = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += 50) world.tick(50);
};
/** Ends the first wave and waits for the Tide Warden. */
function toWarden(world: World) {
  for (const b of monsters(world)) world.damage(b.id, 1e6);
  run(world, QUIET_MS + 200);
}
/** Beats the Tide Warden, with all his shields. */
function beatWarden(world: World) {
  for (let i = 0; i < 10 && warden(world); i++) {
    for (const b of monsters(world)) if (b.name === DROWNED_SAILOR) world.damage(b.id, 1e6);
    world.tick(50);
    world.damage(warden(world)!.id, 450);
    world.tick(50);
  }
}

describe("the attack on the village", () => {
  it("begins when a player brings a crate home, and not without one", () => {
    const world = questWorld();
    const p = questPlayer(world, home, { state: haul(), level: 60 });
    run(world, 500);
    expect([monsters(world).length, p.state()!.attacked]).toEqual([0, false]);
    questPlayer(world, home, { inventory: crate() });
    world.tick(50);
    expect(monsters(world)).toHaveLength(FIRST_WAVE.length);
    expect([p.state()!.attacked, p.inventory()[0]]).toEqual([true, null]);
    expect(world.snapshot().some((b) => b.name === "Greta" && b.x > 8000 && b.y < 10_000)).toBe(false); // nobody stands outside
    run(world, 4000);
    expect(monsters(world).some((b) => b.inCombat)).toBe(true); // they reach the player
  });

  it("the Tide Warden comes after the first wave, and after a moment of quiet", () => {
    const world = questWorld();
    questPlayer(world, home, { state: haul(), inventory: crate(), level: 60 });
    world.tick(50);
    for (const b of monsters(world)) world.damage(b.id, 1e6);
    run(world, QUIET_MS - 200);
    expect(monsters(world)).toEqual([]);
    run(world, 400);
    expect(monsters(world).map((b) => b.name)).toEqual([TIDE_WARDEN]);
    run(world, 6000);
    expect(warden(world)!.inCombat).toBe(true);
  });

  it("he has three phases: his shield holds as long as his sailors are there", () => {
    const world = questWorld();
    questPlayer(world, beside(VILLAGE_PLACE, -150, 0), { state: haul(), inventory: crate(), level: 60 });
    world.tick(50);
    toWarden(world);
    for (let phase = 1; phase < WARDEN_PHASES.length; phase++) {
      world.damage(warden(world)!.id, 450);
      world.tick(50);
      expect([warden(world)!.shielded, warden(world)!.attack]).toEqual([true, WARDEN_PHASES[phase - 1].attack]);
      const sailors = monsters(world).filter((b) => b.name === DROWNED_SAILOR);
      expect(sailors).toHaveLength(2);
      world.damage(sailors[0].id, 1e6);
      run(world, 100);
      expect(warden(world)!.shielded).toBe(true);
      for (const b of sailors) world.damage(b.id, 1e6);
      run(world, 100);
      expect([warden(world)!.shielded, warden(world)!.attack]).toEqual([undefined, WARDEN_PHASES[phase].attack]);
    }
  });

  it("when he is beaten, who brought a crate goes on; for others the village is as it was", () => {
    const world = questWorld();
    const a = questPlayer(world, home, { state: haul(), inventory: crate(), level: 60 });
    const helper = questPlayer(world, beside(home, 40, 0), { id: "b", level: 60 });
    const early = questPlayer(world, beside(home, 0, 40), { id: "c", state: haul(), level: 60 });
    world.tick(50);
    toWarden(world);
    beatWarden(world);
    expect(monsters(world)).toEqual([]);
    expect([a.state()!.step, helper.state(), early.state()!.step]).toEqual([STEP.confession, undefined, STEP.haul]);
    const names = (id: string) => world.snapshot().filter((n) => n.isNpc && !world.hiddenFrom(id).has(n.id) && Math.hypot(n.x - VILLAGE_PLACE.x, n.y - VILLAGE_PLACE.y) < 400).map((n) => n.name);
    expect(names("a")).toEqual([MAUD]);
    expect(names("b")).toHaveLength(10);
  });

  it("the sea goes back when everybody is gone, and comes again with another crate", () => {
    const world = questWorld();
    const p = questPlayer(world, home, { state: haul(), inventory: crate(), level: 60 });
    world.tick(50);
    questPlayer(world, FAR);
    run(world, SEA_WAITS_MS - 200);
    expect(monsters(world).length).toBeGreaterThan(0);
    run(world, 400);
    expect(monsters(world)).toEqual([]);
    expect(p.state()).toMatchObject({ step: STEP.haul, attacked: true });
    questPlayer(world, home, { inventory: crate() });
    world.tick(50);
    expect(monsters(world)).toHaveLength(FIRST_WAVE.length);
  });

  it("all of them are sea monsters", () => {
    for (const t of SEA_MONSTER_TYPES) expect([t.name, t.race, t.element]).toEqual([t.name, "seaMonster", "water"]);
    expect(SEA_MONSTER_TYPES.map((t) => t.name).sort()).toEqual([...SEA_MONSTER_NAMES].sort());
  });
});

/** Plays out the whole attack: the players stand still in the village, without potions. */
export function playAttack(level: number, element: Element, players = 1) {
  const world = questWorld();
  const party = Array.from({ length: players }, (_, i) =>
    questPlayer(world, beside(home, i * 25, 0), { id: `p${i}`, state: haul(), inventory: crate(), level, element }),
  );
  for (const p of party) holdKeys(world, p.id, NO_INPUT);
  world.tick(50);
  let ms = 0;
  const won = () => party.some((p) => p.state()?.step === STEP.confession);
  while (!won() && party.some((p) => world.hasBall(p.id)) && ms < 400_000) {
    world.tick(50);
    ms += 50;
  }
  const first = world.snapshot().find((b) => b.id === "p0");
  return { won: won(), left: first ? first.health / first.maxHealth : 0, seconds: ms / 1000 };
}

describe("the balance of the attack", () => {
  it("one player at an average level of 22 wins with fire, but only just; without it needs help", () => {
    const fire = playAttack(22, "fire");
    expect(fire.won).toBe(true);
    expect(fire.left).toBeLessThan(0.4);
    expect(playAttack(22, "water").won).toBe(false);
    expect(playAttack(22, "water", 2).won).toBe(true);
  });

  it("is too much for a beginner, and no danger at level 40", () => {
    expect(playAttack(14, "fire").won).toBe(false);
    expect(playAttack(40, "water").won).toBe(true);
  });
});

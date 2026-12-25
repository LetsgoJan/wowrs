import { describe, expect, it } from "vitest";
import { TALISMAN_DROPS, emptyBank, emptyInventory, type Bank, type Inventory } from "@prymoris/shared";
import type { JobEvent } from "./jobs";
import type { Ball } from "./ball";
import { DragonTalisman } from "./dragonTalisman";
import type { QuestWorld } from "./quests";
import { testGoblin, testPlayer } from "./testBalls";

/** The Dragon's drop with these random numbers, one after the other; what everybody was told. */
function defeat(randoms: number[], players: Ball[], npcName = "Dragon") {
  const told: { id: string; event: JobEvent }[] = [];
  const world = { random: () => randoms.shift() ?? 0, tell: (id: string, event: JobEvent) => told.push({ id, event }) } as unknown as QuestWorld;
  const dragon = testGoblin("dragon", 0, 0, "fire");
  dragon.name = npcName;
  new DragonTalisman(world).defeated(dragon, players);
  return told;
}

function fighter(id: string, inventory: Inventory = emptyInventory(), bank?: Bank): Ball {
  const p = testPlayer(id, 0, 0, "water");
  p.name = id.toUpperCase();
  p.inventory = inventory;
  if (bank) p.bank = bank;
  return p;
}

const full = (): Inventory => emptyInventory().map(() => "fish");
const has = (p: Ball) => [...(p.inventory ?? []), ...(p.bank ?? []).map((s) => s?.item ?? null)].filter((i) => i === "fireTalisman").length;

describe("the Fire Talisman of the Dragon", () => {
  it("drops 1 in 200 times", () => {
    expect(TALISMAN_DROPS.fireTalisman.chance).toBe(1 / 200);
    const [a, b] = [fighter("a"), fighter("b")];
    expect(defeat([0.005, 0], [a, b])).toEqual([]);
    expect(has(a) + has(b)).toBe(0);
  });

  it("goes to one of the fighters, chosen at random; the others are told who got it", () => {
    const players = [fighter("a"), fighter("b"), fighter("c")];
    const told = defeat([0.0009, 0.5], players);
    expect(players.map(has)).toEqual([0, 1, 0]);
    expect(told).toEqual([
      { id: "a", event: { type: "notice", text: "The Dragon left a Fire Talisman, and B got it." } },
      { id: "c", event: { type: "notice", text: "The Dragon left a Fire Talisman, and B got it." } },
      { id: "b", event: { type: "questNews", text: "Something glows in the ashes of the Dragon. You found a Fire Talisman!" } },
    ]);
    const last = [fighter("a"), fighter("b"), fighter("c")];
    defeat([0, 0.9999], last);
    expect(last.map(has)).toEqual([0, 0, 1]);
  });

  it("gives every fighter the same chance", () => {
    const players = [fighter("a"), fighter("b"), fighter("c"), fighter("d")];
    for (let i = 0; i < 40; i++) defeat([0, (i + 0.5) / 40], players);
    expect(players.map(has)).toEqual([10, 10, 10, 10]);
  });

  it("goes into the bank when the inventory is full, and is lost without room in either", () => {
    const banked = fighter("a", full(), emptyBank());
    defeat([0, 0], [banked]);
    expect([banked.inventory!.includes("fireTalisman"), banked.bank!.some((s) => s?.item === "fireTalisman")]).toEqual([false, true]);
    const lost = fighter("a", full());
    const told = defeat([0, 0], [lost]);
    expect(has(lost)).toBe(0);
    expect(told[0].event).toMatchObject({ text: expect.stringContaining("no room") });
  });

  it("only comes from the Dragon, and not when nobody fought it", () => {
    const a = fighter("a");
    defeat([0, 0], [a], "Fire Imp");
    expect(has(a)).toBe(0);
    expect(defeat([0, 0], [])).toEqual([]);
  });
});

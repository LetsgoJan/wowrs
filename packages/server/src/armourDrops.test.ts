import { describe, expect, it } from "vitest";
import { ARMOUR_ITEMS, NPC_TYPES, TIDE_WARDEN, armourOf, emptyBank, emptyInventory, type Bank, type Inventory } from "@prymoris/shared";
import { ArmourDrops } from "./armourDrops";
import type { Ball } from "./ball";
import type { JobEvent } from "./jobs";
import type { QuestWorld } from "./quests";
import { testGoblin, testPlayer } from "./testBalls";

/** An NPC of this kind, element and level is defeated, with these random numbers one after the other; what everybody was told. */
function defeat(randoms: number[], players: Ball[], { name = "Goblin", element = "earth", level = 50, factors = {} }: { name?: string; element?: "earth" | "water"; level?: number; factors?: Record<string, number> } = {}) {
  const told: { id: string; event: JobEvent }[] = [];
  const world = { random: () => randoms.shift() ?? 0, tell: (id: string, event: JobEvent) => told.push({ id, event }) } as unknown as QuestWorld;
  const npc = testGoblin("n", 0, 0, element);
  npc.name = name;
  npc.level = level;
  npc.xpFighters = new Map(Object.entries(factors).map(([id, factor]) => [id, { name: id, factor }]));
  new ArmourDrops(world).defeated(npc, players);
  return told;
}

function fighter(id: string, inventory: Inventory = emptyInventory(), bank?: Bank): Ball {
  const p = testPlayer(id, 0, 0, "water");
  p.inventory = inventory;
  if (bank) p.bank = bank;
  return p;
}

const armour = (p: Ball) => [...(p.inventory ?? []), ...(p.bank ?? []).map((s) => s?.item ?? null)].filter((i) => i && armourOf(i));
const full = (): Inventory => emptyInventory().map(() => "fish");
/** Without a free slot, and without a stack of armour. */
const fullBank = (): Bank => emptyBank().map(() => ({ item: "fish", count: 1 }));

describe("armour drops", () => {
  it("drop with a chance of the level of the NPC / 500", () => {
    const a = fighter("a");
    expect(defeat([0.1], [a], { level: 50 })).toEqual([]);
    expect(defeat([0.0999, 0, 0], [a], { level: 50 })).toHaveLength(1);
    expect(defeat([0.01], [a], { level: 5 })).toEqual([]);
    expect(armour(a)).toHaveLength(1);
  });

  it("are a random piece of the element of the NPC, for a random one of its fighters", () => {
    const players = [fighter("a"), fighter("b"), fighter("c")];
    const told = defeat([0, 0.99, 0.5], players, { name: "Shark", element: "water" });
    expect(players.map(armour)).toEqual([[], ["waterBoots"], []]);
    expect(told).toEqual([{ id: "b", event: { type: "questNews", text: "The Shark dropped Water Boots." } }]);
  });

  it("give every fighter the same chance", () => {
    const players = [fighter("a"), fighter("b"), fighter("c"), fighter("d")];
    for (let i = 0; i < 40; i++) defeat([0, 0, (i + 0.5) / 40], players);
    expect(players.map((p) => armour(p).length)).toEqual([10, 10, 10, 10]);
  });

  it("are lost more often for a fighter with repeat XP, and do not go to another one", () => {
    const players = [fighter("a"), fighter("b")];
    const factors = { a: 0.4, b: 1 };
    expect(defeat([0, 0, 0, 0.4], players, { factors })).toEqual([]); // a is chosen, but does not get it
    expect(defeat([0, 0, 0, 0.3999], players, { factors })).toHaveLength(1);
    expect(defeat([0, 0, 0.5, 0.9999], players, { factors })).toHaveLength(1); // b still has its whole chance
    expect(players.map((p) => armour(p).length)).toEqual([1, 1]);
  });

  it("go into the bank when the inventory is full; without room they are lost", () => {
    const a = fighter("a", full(), emptyBank());
    defeat([0, 0, 0], [a]);
    expect(a.bank![0]).toEqual({ item: "earthHelmet", count: 1 });
    defeat([0, 0, 0], [a]);
    expect(a.bank!.slice(0, 2)).toEqual([{ item: "earthHelmet", count: 2 }, null]);
    const b = fighter("b", full(), fullBank());
    expect(defeat([0, 0, 0], [b])).toEqual([{ id: "b", event: { type: "notice", text: "The Goblin dropped an Earth Helmet, but you have no room for it." } }]);
    expect(armour(b)).toEqual([]);
  });

  it("come only from NPCs that respawn, not from those of quests", () => {
    const a = fighter("a");
    expect(defeat([0, 0, 0], [a], { name: TIDE_WARDEN, element: "water", level: 75 })).toEqual([]);
    expect(armour(a)).toEqual([]);
  });

  it("can be every piece of every element that has NPCs", () => {
    const elements = new Set(NPC_TYPES.map((t) => t.element));
    expect(ARMOUR_ITEMS.filter((i) => elements.has(armourOf(i)!.element))).toHaveLength(ARMOUR_ITEMS.length);
  });
});

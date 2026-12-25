import { describe, it, expect } from "vitest";
import {
  BANKER,
  BANKER_PLACE,
  BANK_FULL,
  BANK_MAX_SLOTS,
  BANK_OPEN_COST,
  BANK_SLOTS_STEP,
  ITEM_TYPES,
  BANK_MAP,
  emptyBank,
  emptyInventory,
  parseBank,
  type Bank,
  type Inventory,
} from "@prymoris/shared";
import { parseProgress, serializeProgress } from "./progress";
import { World } from "./world";

/** The real inside of the bank, with Alice in front of the counter, before the Banker (or this far to the left) and these coins, items and bank. */
function setup(coins: number, more: { inventory?: Inventory; bank?: Bank; away?: number } = {}) {
  const world = new World(Math.random, BANK_MAP, "bank");
  world.spawnQuestNpcs();
  const position = { x: BANKER_PLACE.x - (more.away ?? 0), y: BANKER_PLACE.y - 45 };
  const progress = { ...parseProgress("{}", "fire"), mapId: "bank" as const, coins, position, inventory: more.inventory ?? emptyInventory(), ...(more.bank ? { bank: more.bank } : {}) };
  world.addPlayer("a", "Alice", { progress });
  /** E at the Banker, then these answers (by their place in the list). */
  const talk = (...answers: number[]) => {
    world.jobKey("a", true);
    world.jobKey("a", false);
    for (const answer of answers) world.answer("a", answer);
    return world.ownState("a")!;
  };
  return { world, talk };
}

const one = (item: string) => ({ item, count: 1 });

describe("the bank", () => {
  it("the Banker opens an account for its price, not without the coins", () => {
    const poor = setup(BANK_OPEN_COST - 1);
    expect(poor.talk().dialog).toMatchObject({ speaker: BANKER, options: [`Open an account (${BANK_OPEN_COST} coins)`, "Goodbye"] });
    expect(poor.talk(0).dialog?.text).toMatch(/Come back when you have them/);
    expect(poor.world.possessions("a")).toMatchObject({ coins: BANK_OPEN_COST - 1, bank: null });

    const { world, talk } = setup(BANK_OPEN_COST + 10);
    talk(0);
    expect(world.possessions("a")).toMatchObject({ coins: 10, bank: emptyBank() });
    world.answer("a", 0); // "Open my bank"
    expect(world.ownState("a")!.events).toContainEqual({ type: "bank" });
  });

  it("sells more slots, each time for twice as much, up to the maximum", () => {
    const { world, talk } = setup(30_005, { bank: emptyBank() });
    let coins = 30_005;
    for (const [cost, text] of [[2000, "2,000"], [4000, "4,000"], [8000, "8,000"], [16_000, "16,000"]] as const) {
      expect(talk().dialog!.options[1]).toBe(`Buy 28 more slots (${text} coins)`);
      world.answer("a", 1);
      coins -= cost;
      expect(world.possessions("a")!.coins).toBe(coins);
      world.answer("a", null);
    }
    expect(world.possessions("a")!.bank).toHaveLength(BANK_MAX_SLOTS);
    expect(talk().dialog!.options).toEqual(["Open my bank", "Goodbye"]);
  });

  it("does not sell more slots without the coins for this upgrade", () => {
    const { world, talk } = setup(3999, { bank: emptyBank(2 * BANK_SLOTS_STEP) });
    expect(talk(1).dialog?.text).toMatch(/More slots cost 4,000 coins/);
    expect(world.possessions("a")!.coins).toBe(3999);
    expect(world.possessions("a")!.bank).toHaveLength(2 * BANK_SLOTS_STEP);
  });

  it("moves items between the inventory and the bank", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 3, "fish", "teleportScroll", "log");
    const { world } = setup(0, { inventory, bank: emptyBank() });
    world.items.bank("a", { type: "deposit", slot: 0 });
    world.items.bank("a", { type: "deposit", slot: 1 });
    expect(world.possessions("a")!.inventory.slice(0, 3)).toEqual([null, null, "log"]);
    world.items.bank("a", { type: "depositAll" });
    expect(world.possessions("a")!.bank!.slice(0, 3)).toEqual(["fish", "teleportScroll", "log"].map(one));
    world.items.bank("a", { type: "withdraw", slot: 1 });
    expect(world.possessions("a")!.inventory.slice(0, 2)).toEqual(["teleportScroll", null]);
  });

  it("takes every kind of item, and every item can be dropped", () => {
    const inventory = emptyInventory().map((_, i) => ITEM_TYPES[i] ?? null);
    const { world } = setup(0, { inventory, bank: emptyBank() });
    world.items.bank("a", { type: "depositAll" });
    expect(world.possessions("a")).toMatchObject({ inventory: emptyInventory(), bank: inventory.map((item) => item && one(item)) });
    const other = setup(0, { inventory }).world;
    inventory.forEach((_, slot) => other.items.dropItem("a", slot));
    expect(other.possessions("a")!.inventory).toEqual(emptyInventory());
  });

  it("says so when the bank is full", () => {
    const inventory = emptyInventory();
    inventory[0] = "log";
    const { world } = setup(0, { inventory, bank: emptyBank().map(() => ({ item: "fish" as const, count: 1 })) });
    world.items.bank("a", { type: "deposit", slot: 0 });
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: BANK_FULL });
    expect(world.possessions("a")!.inventory[0]).toBe("log");
  });

  it("works only near the Banker", () => {
    const inventory = emptyInventory();
    inventory[0] = "fish";
    const { world } = setup(0, { inventory, bank: emptyBank(), away: 100 });
    world.items.bank("a", { type: "deposit", slot: 0 });
    expect(world.possessions("a")!.inventory[0]).toBe("fish");
  });

  it("is saved with the character and kept when it dies", () => {
    const bank = emptyBank();
    bank[2] = { item: "ironBar", count: 1234 };
    const { world } = setup(0, { bank });
    const saved = parseProgress(serializeProgress(world.progress("a")!), "fire");
    expect(saved.bank!.slice(0, 3)).toEqual([null, null, { item: "ironBar", count: 1234 }]);
    expect(parseProgress("{}", "fire").bank).toBeUndefined();
  });

  it("reads a saved bank defensively", () => {
    expect(parseBank(undefined)).toBeNull();
    expect(parseBank(["fish", "sword"])).toEqual([one("fish"), ...emptyBank().slice(1)]);
    expect(parseBank([{ item: "fish", count: 0 }, { item: "fish", count: 1.5 }, { item: "sword", count: 1 }, {}, 5])).toEqual(emptyBank());
    expect(parseBank(Array(BANK_MAX_SLOTS + 50).fill("log"))).toHaveLength(BANK_MAX_SLOTS);
    expect(parseBank(Array(BANK_SLOTS_STEP + 1).fill(null))).toHaveLength(2 * BANK_SLOTS_STEP);
  });

  it("stacks every kind of item in one slot, without a limit", () => {
    const { world } = setup(0, { inventory: emptyInventory().map(() => "fish"), bank: [{ item: "log", count: 7 }, { item: "fish", count: 5_000_000 }, ...emptyBank().slice(2)] });
    world.items.bank("a", { type: "depositAll" });
    expect(world.possessions("a")!.bank!.slice(0, 3)).toEqual([{ item: "log", count: 7 }, { item: "fish", count: 5_000_028 }, null]);
  });

  it("turns a bank from before the stacks into stacks: nothing is lost, and the slots stay", () => {
    const old = ["fish", "log", "fish", null, "fish", "fireHelmet", "log"];
    expect(parseBank(old)).toEqual([{ item: "fish", count: 3 }, { item: "log", count: 2 }, null, null, null, one("fireHelmet"), ...emptyBank().slice(6)]);
  });

  it("a full bank still takes what it has a stack of", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 2, "log", "fish");
    const bank: Bank = ITEM_TYPES.filter((i) => i !== "log").slice(0, BANK_SLOTS_STEP).map((item) => ({ item, count: 1 }));
    const { world } = setup(0, { inventory, bank });
    world.items.bank("a", { type: "depositAll" });
    expect(world.possessions("a")!.inventory.slice(0, 2)).toEqual(["log", null]);
    expect(world.possessions("a")!.bank![0]).toEqual({ item: "fish", count: 2 });
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: BANK_FULL });
  });

  it("takes one item of a stack, or as many as fit", () => {
    const { world } = setup(0, { bank: [{ item: "fish", count: 40 }, { item: "log", count: 2 }, ...emptyBank().slice(2)] });
    const now = () => world.possessions("a")!;
    world.items.bank("a", { type: "withdraw", slot: 0, to: 5 });
    expect([now().inventory[5], now().inventory[0], now().bank![0]?.count]).toEqual(["fish", null, 39]);
    world.items.bank("a", { type: "withdraw", slot: 0, to: 5 }); // taken: the first free one
    expect(now().inventory[0]).toBe("fish");
    world.items.bank("a", { type: "withdraw", slot: 1, all: true });
    expect([now().inventory.filter((i) => i === "log").length, now().bank![1]]).toEqual([2, null]);
    world.items.bank("a", { type: "withdraw", slot: 0, all: true });
    expect([now().inventory.filter((i) => i === "fish").length, now().bank![0]]).toEqual([26, { item: "fish", count: 14 }]);
    world.items.bank("a", { type: "withdraw", slot: 0 });
    expect(now().bank![0]?.count).toBe(14);
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "Your inventory is full." });
  });

  it("puts an item in the slot it is dragged to, or on its stack", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 4, "fish", "fish", "log", "ironBar");
    const { world } = setup(0, { inventory, bank: emptyBank() });
    world.items.bank("a", { type: "deposit", slot: 0, to: 9 });
    world.items.bank("a", { type: "deposit", slot: 1, to: 3 }); // there is a stack
    world.items.bank("a", { type: "deposit", slot: 2, to: 9 }); // taken: the first free one
    world.items.bank("a", { type: "deposit", slot: 3, to: 100 }); // not a slot of this bank
    const { bank } = world.possessions("a")!;
    expect([bank![9], bank![3], bank![0], bank![1]]).toEqual([{ item: "fish", count: 2 }, null, one("log"), one("ironBar")]);
    expect(bank).toHaveLength(BANK_SLOTS_STEP);
  });

  it("moves a stack to another slot; what is there comes in its place", () => {
    const bank = emptyBank();
    bank.splice(0, 2, { item: "fish", count: 3 }, { item: "log", count: 8 });
    const { world } = setup(0, { bank });
    world.items.bank("a", { type: "move", from: 0, to: 1 });
    world.items.bank("a", { type: "move", from: 1, to: 27 });
    world.items.bank("a", { type: "move", from: 0, to: 28 }); // not a slot of this bank
    const now = world.possessions("a")!.bank!;
    expect([now[0], now[1], now[27], now.length]).toEqual([{ item: "log", count: 8 }, null, { item: "fish", count: 3 }, 28]);
    const far = setup(0, { bank, away: 100 }).world;
    far.items.bank("a", { type: "move", from: 0, to: 5 });
    expect(far.possessions("a")!.bank![0]).toEqual({ item: "fish", count: 3 });
  });
});

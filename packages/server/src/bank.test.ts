import { describe, it, expect } from "vitest";
import {
  BANKER,
  BANKER_PLACE,
  BANK_FULL,
  BANK_MAX_SLOTS,
  BANK_OPEN_COST,
  BANK_SLOTS_STEP,
  BANK_UPGRADE_COST,
  ITEM_TYPES,
  BANK_MAP,
  emptyBank,
  emptyInventory,
  parseBank,
  type Bank,
  type Inventory,
} from "@wowrs/shared";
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

  it("sells more slots, up to the maximum", () => {
    const { world, talk } = setup(BANK_OPEN_COST + 10 * BANK_UPGRADE_COST);
    talk(0);
    world.answer("a", null);
    for (let i = 0; i < 10; i++) talk(1);
    expect(world.possessions("a")!.bank).toHaveLength(BANK_MAX_SLOTS);
    expect(world.possessions("a")!.coins).toBe((10 - (BANK_MAX_SLOTS / BANK_SLOTS_STEP - 1)) * BANK_UPGRADE_COST);
    expect(talk().dialog!.options).toEqual(["Open my bank", "Goodbye"]);
  });

  it("moves items between the inventory and the bank", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 3, "fish", "teleportScroll", "log");
    const { world } = setup(0, { inventory, bank: emptyBank() });
    world.bank("a", { type: "deposit", slot: 0 });
    world.bank("a", { type: "deposit", slot: 1 });
    expect(world.possessions("a")!.inventory.slice(0, 3)).toEqual([null, null, "log"]);
    world.bank("a", { type: "depositAll" });
    expect(world.possessions("a")!.bank!.slice(0, 3)).toEqual(["fish", "teleportScroll", "log"]);
    world.bank("a", { type: "withdraw", slot: 1 });
    expect(world.possessions("a")!.inventory.slice(0, 2)).toEqual(["teleportScroll", null]);
  });

  it("takes every kind of item, and every item can be dropped", () => {
    const inventory = emptyInventory().map((_, i) => ITEM_TYPES[i] ?? null);
    const { world } = setup(0, { inventory, bank: emptyBank() });
    world.bank("a", { type: "depositAll" });
    expect(world.possessions("a")).toMatchObject({ inventory: emptyInventory(), bank: inventory });
    const other = setup(0, { inventory }).world;
    inventory.forEach((_, slot) => other.dropItem("a", slot));
    expect(other.possessions("a")!.inventory).toEqual(emptyInventory());
  });

  it("says so when the bank is full", () => {
    const inventory = emptyInventory();
    inventory[0] = "log";
    const { world } = setup(0, { inventory, bank: Array.from({ length: BANK_SLOTS_STEP }, () => "fish" as const) });
    world.bank("a", { type: "deposit", slot: 0 });
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: BANK_FULL });
    expect(world.possessions("a")!.inventory[0]).toBe("log");
  });

  it("works only near the Banker", () => {
    const inventory = emptyInventory();
    inventory[0] = "fish";
    const { world } = setup(0, { inventory, bank: emptyBank(), away: 100 });
    world.bank("a", { type: "deposit", slot: 0 });
    expect(world.possessions("a")!.inventory[0]).toBe("fish");
  });

  it("is saved with the character and kept when it dies", () => {
    const bank = emptyBank();
    bank[2] = "ironBar";
    const { world } = setup(0, { bank });
    const saved = parseProgress(serializeProgress(world.progress("a")!), "fire");
    expect(saved.bank!.slice(0, 3)).toEqual([null, null, "ironBar"]);
    expect(parseProgress("{}", "fire").bank).toBeUndefined();
  });

  it("reads a saved bank defensively", () => {
    expect(parseBank(undefined)).toBeNull();
    expect(parseBank(["fish", "sword"])).toEqual(["fish", ...emptyBank().slice(1)]);
    expect(parseBank(Array(BANK_MAX_SLOTS + 50).fill("log"))).toHaveLength(BANK_MAX_SLOTS);
    expect(parseBank(Array(BANK_SLOTS_STEP + 1).fill(null))).toHaveLength(2 * BANK_SLOTS_STEP);
  });
});

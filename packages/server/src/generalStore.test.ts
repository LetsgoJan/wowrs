import { describe, it, expect } from "vitest";
import { ARMOUR_SELL_PRICE, SHOPKEEPER, SHOPKEEPER_PLACE, STORE_MAP, STORE_NOTICES, emptyInventory, type Inventory } from "@prymoris/shared";
import { parseProgress } from "./progress";
import { World } from "./world";

/** The real inside of the General Store, with Alice in front of the counter, before the Shopkeeper (or this far to the left). */
function setup(inventory: Inventory, more: { away?: number; equipment?: Record<string, string> } = {}) {
  const world = new World(Math.random, STORE_MAP, "store");
  world.spawnQuestNpcs();
  const position = { x: SHOPKEEPER_PLACE.x - (more.away ?? 0), y: SHOPKEEPER_PLACE.y - 45 };
  const progress = { ...parseProgress("{}", "fire"), mapId: "store" as const, coins: 5, position, inventory, ...(more.equipment ? { equipment: more.equipment } : {}) };
  world.addPlayer("a", "Alice", { progress });
  return { world };
}

const withItems = (...items: Inventory) => {
  const inventory = emptyInventory();
  inventory.splice(0, items.length, ...items);
  return inventory;
};

describe("the General Store", () => {
  it("the Shopkeeper talks and opens the store", () => {
    const { world } = setup(emptyInventory());
    world.jobKey("a", true);
    world.jobKey("a", false);
    expect(world.ownState("a")!.dialog).toMatchObject({ speaker: SHOPKEEPER, options: ["Sell armour", "Goodbye"] });
    world.answer("a", 0);
    expect(world.ownState("a")!.events).toContainEqual({ type: "store" });
  });

  it("buys a piece of armour for 30 coins, with a coin popup", () => {
    const { world } = setup(withItems("fireHelmet", "fish"));
    world.items.sell("a", { type: "slot", slot: 0 });
    expect(world.possessions("a")).toMatchObject({ coins: 5 + ARMOUR_SELL_PRICE, inventory: withItems(null, "fish") });
    expect(world.ownState("a")!.events).toContainEqual({ type: "coins", coins: ARMOUR_SELL_PRICE });
  });

  it("does not buy other items, and says so", () => {
    const { world } = setup(withItems("waterTalisman"));
    world.items.sell("a", { type: "slot", slot: 0 });
    expect(world.possessions("a")).toMatchObject({ coins: 5, inventory: withItems("waterTalisman") });
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: STORE_NOTICES.onlyArmour });
  });

  it("sells all armour in the inventory at once, not what is worn", () => {
    const { world } = setup(withItems("fireHelmet", "log", "earthBoots", "giantsRing"), { equipment: { head: "waterHelmet" } });
    world.items.sell("a", { type: "all" });
    expect(world.possessions("a")).toMatchObject({ coins: 5 + 2 * ARMOUR_SELL_PRICE, inventory: withItems(null, "log", null, "giantsRing"), equipment: { head: "waterHelmet" } });
    world.items.sell("a", { type: "all" });
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: STORE_NOTICES.noArmour });
  });

  it("works only near the Shopkeeper", () => {
    const { world } = setup(withItems("fireHelmet"), { away: 100 });
    world.items.sell("a", { type: "slot", slot: 0 });
    expect(world.possessions("a")).toMatchObject({ coins: 5, inventory: withItems("fireHelmet") });
  });
});

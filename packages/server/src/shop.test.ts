import { describe, it, expect } from "vitest";
import { NO_INPUT, POTION_COOLDOWN_MS, SHOP_NOTICES, countItem, emptyInventory, type Inventory } from "@prymoris/shared";
import { startFortyPaces, STEP } from "./fortyPacesState";
import { buy, coolDownPotions, dropItem, useItem } from "./shop";
import { mapFromRows, testPlayer } from "./testBalls";
import { holdKeys } from "./testKeys";
import { testWorld } from "./testWorld";
import { parseProgress } from "./progress";

function shopper(coins: number, inventory: Inventory = emptyInventory()) {
  const p = testPlayer("a", 0, 0);
  p.coins = coins;
  p.inventory = inventory;
  return p;
}

describe("buying in the Wizard's shop", () => {
  it("a health potion costs 100 coins and goes into a free slot; as many as you like", () => {
    const p = shopper(250);
    expect(buy(p, "healthPotion")).toBeNull();
    expect(buy(p, "healthPotion")).toBeNull();
    expect([p.coins, countItem(p.inventory!, "healthPotion")]).toEqual([50, 2]);
    expect(buy(p, "healthPotion")).toBe(SHOP_NOTICES.notEnoughCoins);
    expect(p.coins).toBe(50);
  });

  it("the teleport scroll costs 1000 coins and can be bought only once", () => {
    const p = shopper(2500);
    expect(buy(p, "teleportScroll")).toBeNull();
    expect([p.coins, p.scrollBought, countItem(p.inventory!, "teleportScroll")]).toEqual([1500, true, 1]);
    expect(buy(p, "teleportScroll")).toBe(SHOP_NOTICES.scrollOnce);
    // Also not after using it.
    const unlocked = shopper(2500);
    unlocked.teleportUnlocked = true;
    expect(buy(unlocked, "teleportScroll")).toBe(SHOP_NOTICES.scrollOnce);
    expect(unlocked.coins).toBe(2500);
  });

  it("the teleport scroll can be bought again after dropping it unused", () => {
    const p = shopper(2000);
    buy(p, "teleportScroll");
    dropItem(p, 0);
    expect([p.inventory![0], p.scrollBought]).toEqual([null, false]);
    expect(buy(p, "teleportScroll")).toBeNull();
    expect(p.coins).toBe(0);
  });

  it("the Driftmoor Shell costs 500 coins, only for who finished Forty Paces and has none", () => {
    const p = shopper(1200);
    expect(buy(p, "driftmoorShell")).toBe(SHOP_NOTICES.shellLocked);
    p.quests = { fortyPaces: { ...startFortyPaces(), step: STEP.done, ending: "treasure" } };
    expect(buy(p, "driftmoorShell")).toBeNull();
    expect([p.coins, countItem(p.inventory!, "driftmoorShell")]).toEqual([700, 1]);
    expect(buy(p, "driftmoorShell")).toBe(SHOP_NOTICES.shellOwned);
    p.inventory![0] = null;
    p.bank = [{ item: "driftmoorShell", count: 1 }];
    expect(buy(p, "driftmoorShell")).toBe(SHOP_NOTICES.shellOwned);
    expect(p.coins).toBe(700);
  });

  it("needs a free slot", () => {
    const p = shopper(500, emptyInventory().map(() => "fish"));
    expect(buy(p, "healthPotion")).toBe(SHOP_NOTICES.inventoryFull);
    expect(p.coins).toBe(500);
  });

  it("does not sell what is not in the shop", () => {
    const p = shopper(500);
    expect(buy(p, "fish")).toBeNull();
    expect([p.coins, countItem(p.inventory!, "fish")]).toEqual([500, 0]);
  });
});

describe("using items", () => {
  function withPotion(health: number) {
    const p = shopper(0);
    p.inventory![3] = "healthPotion";
    p.maxHealth = 1000;
    p.health = health;
    return p;
  }

  it("a health potion heals 20% of the max health, not above the max, and is gone", () => {
    const p = withPotion(500);
    expect(useItem(p, 3)).toBeNull();
    expect([p.health, p.inventory![3]]).toEqual([700, null]);
    const nearlyFull = withPotion(950);
    useItem(nearlyFull, 3);
    expect(nearlyFull.health).toBe(1000);
  });

  it("is not drunk at full health", () => {
    const p = withPotion(1000);
    expect(useItem(p, 3)).toBe(SHOP_NOTICES.fullHealth);
    expect(p.inventory![3]).toBe("healthPotion");
  });

  it("the next potion can be drunk 3 seconds later", () => {
    const p = withPotion(100);
    p.inventory![4] = "healthPotion";
    useItem(p, 3);
    expect(useItem(p, 4)).toBe(SHOP_NOTICES.potionCooldown);
    coolDownPotions([p], POTION_COOLDOWN_MS - 1);
    expect(useItem(p, 4)).toBe(SHOP_NOTICES.potionCooldown);
    coolDownPotions([p], 1);
    expect(useItem(p, 4)).toBeNull();
    expect(p.health).toBe(500);
  });

  it("a teleport scroll unlocks teleporting for good and is gone", () => {
    const p = shopper(0);
    p.inventory![0] = "teleportScroll";
    expect(useItem(p, 0)).toBeNull();
    expect([p.teleportUnlocked, p.inventory![0]]).toEqual([true, null]);
  });

  it("other items and empty slots do nothing", () => {
    const p = shopper(0);
    p.inventory![1] = "fish";
    expect([useItem(p, 1), useItem(p, 2), p.inventory![1]]).toEqual([null, null, "fish"]);
  });
});

describe("World: the Wizard's shop", () => {
  // The Wizard at tile (1, 1), the player spawn at (3, 1): 20 units apart.
  const map = mapFromRows(["ggggggggggg", "gxgPggggggg", "ggggggggggg", "ggggggggggg", "ggggggggggg", "ggggggggggg", "ggggggggggg"]);

  function shopWorld(coins: number) {
    const world = testWorld(undefined, map);
    world.spawnWizards();
    const fresh = parseProgress("{}", "fire");
    world.addPlayer("a", "Alice", { progress: { ...fresh, mapId: "frelyord", coins } });
    return world;
  }

  it("E near the Wizard opens its shop", () => {
    const world = shopWorld(0);
    expect(world.ownState("a")!.hint).toBe("Press {action} to shop");
    world.jobKey("a", true);
    expect(world.ownState("a")!.events).toEqual([{ type: "shop" }]);
  });

  it("tells the player the cooldown when a potion is drunk, and not when it is refused", () => {
    const world = shopWorld(200);
    world.items.buy("a", "healthPotion");
    world.items.buy("a", "healthPotion");
    world.items.useItem("a", 0); // at full health
    expect(world.ownState("a")!.events).toEqual([{ type: "notice", text: SHOP_NOTICES.fullHealth }]);
    const ball = world.takePlayer("a")!;
    ball.health = 1;
    world.putPlayerOnSpawn(ball);
    world.items.useItem("a", 0);
    expect(world.ownState("a")!.events).toEqual([{ type: "potionCooldown", ms: POTION_COOLDOWN_MS }]);
    world.items.useItem("a", 1);
    expect(world.ownState("a")!.events).toEqual([{ type: "notice", text: SHOP_NOTICES.potionCooldown }]);
  });

  it("buying works near a Wizard only, and tells why it did not", () => {
    const world = shopWorld(150);
    world.items.buy("a", "healthPotion");
    world.items.buy("a", "healthPotion");
    expect(world.possessions("a")!.coins).toBe(50);
    expect(world.ownState("a")!.events).toEqual([{ type: "notice", text: SHOP_NOTICES.notEnoughCoins }]);
    holdKeys(world, "a", { ...NO_INPUT, down: true });
    for (let i = 0; i < 10; i++) world.tick(50);
    world.items.buy("a", "healthPotion");
    expect(countItem(world.possessions("a")!.inventory, "healthPotion")).toBe(1);
  });

  it("using the scroll unlocks teleporting, which is saved", () => {
    const world = shopWorld(1000);
    world.items.buy("a", "teleportScroll");
    const slot = world.possessions("a")!.inventory.indexOf("teleportScroll");
    world.items.useItem("a", slot);
    expect(world.possessions("a")).toMatchObject({ coins: 0, teleportUnlocked: true, scrollBought: true });
    expect(world.progress("a")).toMatchObject({ teleportUnlocked: true, scrollBought: true });
    expect(world.snapshot().find((b) => b.id === "a")).not.toHaveProperty("teleportUnlocked");
  });
});

describe("saved progress: teleporting", () => {
  it("is locked for new characters and old saves in the town, free for old saves in Frelyord", () => {
    expect(parseProgress("{}", "fire")).toMatchObject({ teleportUnlocked: false, scrollBought: false });
    expect(parseProgress(JSON.stringify({ mapId: "town", position: { x: 5, y: 5 } }), "fire").teleportUnlocked).toBe(false);
    expect(parseProgress(JSON.stringify({ mapId: "world", position: { x: 5, y: 5 } }), "fire").teleportUnlocked).toBe(true);
    expect(parseProgress(JSON.stringify({ mapId: "frelyord", teleportUnlocked: false }), "fire").teleportUnlocked).toBe(false);
    expect(parseProgress(JSON.stringify({ teleportUnlocked: true, scrollBought: true }), "fire")).toMatchObject({ teleportUnlocked: true, scrollBought: true });
  });
});

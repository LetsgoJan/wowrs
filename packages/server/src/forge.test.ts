import { describe, expect, it } from "vitest";
import { FORGE_HINT, FORGE_PLACE, FORGE_RANGE, SMITHY, SMITHY_MAP, emptyInventory, parseClientMessage, type Inventory } from "@prymoris/shared";
import { handleMessage } from "./handleMessage";
import { parseProgress } from "./progress";
import { World } from "./world";

const withItems = (...items: Inventory) => {
  const inventory = emptyInventory();
  inventory.splice(0, items.length, ...items);
  return inventory;
};

/** The real inside of the smithy, with Alice this far below the middle of the anvil. */
function setup(inventory: Inventory, away = 20) {
  const world = new World(Math.random, SMITHY_MAP, "smithy");
  world.spawnQuestNpcs();
  const progress = { ...parseProgress("{}", "fire"), mapId: "smithy" as const, position: { x: FORGE_PLACE.x, y: FORGE_PLACE.y + away }, inventory };
  world.addPlayer("a", "Alice", { progress });
  return world;
}

const BOOTS = withItems("natureBoots", "fish", "lavaBoots");

describe("the forge", () => {
  it("E at the anvil opens it", () => {
    const world = setup(emptyInventory());
    expect(world.ownState("a")!.hint).toBe(FORGE_HINT);
    world.jobKey("a", true);
    expect(world.ownState("a")!.events).toContainEqual({ type: "forge" });
  });

  it("fuses the chosen pieces into the first of their slots", () => {
    const world = setup([...BOOTS]);
    world.items.fuse("a", [2, 0], "fusedBoots:lava1,nature1");
    expect(world.possessions("a")!.inventory).toEqual(withItems("fusedBoots:lava1,nature1", "fish"));
  });

  it("does nothing when the result is not what the player saw, or with wrong slots", () => {
    const world = setup([...BOOTS]);
    world.items.fuse("a", [0, 2], "fusedBoots:nature2");
    world.items.fuse("a", [0, 0], "fusedBoots:nature2");
    world.items.fuse("a", [0, 5], "fusedBoots:nature2");
    world.items.fuse("a", [0, 1, 2], "fusedBoots:lava1,nature1");
    world.items.fuse("a", [], "fusedBoots:lava1,nature1");
    expect(world.possessions("a")!.inventory).toEqual(BOOTS);
  });

  it("works only near the anvil", () => {
    const world = setup([...BOOTS], FORGE_RANGE + 5);
    world.items.fuse("a", [0, 2], "fusedBoots:lava1,nature1");
    expect(world.possessions("a")!.inventory).toEqual(BOOTS);
    expect(Math.hypot(SMITHY.inside.arrive.x - FORGE_PLACE.x, SMITHY.inside.arrive.y - FORGE_PLACE.y)).toBeGreaterThan(FORGE_RANGE);
  });

  it("does not work while trading", () => {
    const fused: unknown[] = [];
    const game = (trading: boolean) => ({ hasBall: () => true, trades: { isTrading: () => trading }, fuse: (...args: unknown[]) => fused.push(args) }) as never;
    const msg = parseClientMessage(JSON.stringify({ type: "fuse", slots: [0, 2], item: "fusedBoots:nature2" }))!;
    handleMessage(game(true), "a", msg, { debug: false });
    expect(fused).toEqual([]);
    handleMessage(game(false), "a", msg, { debug: false });
    expect(fused).toEqual([["a", [0, 2], "fusedBoots:nature2"]]);
  });

  it("reads only real slots and fused items from a message", () => {
    const read = (slots: unknown, item: unknown = "fusedBoots:nature2") => parseClientMessage(JSON.stringify({ type: "fuse", slots, item }));
    expect(read([0, 27])).not.toBeNull();
    for (const slots of [[0, 28], [-1, 0], [0.5, 1], "01", Array(29).fill(0), undefined]) expect(read(slots), JSON.stringify(slots)).toBeNull();
    expect(read([0, 1], "fish")).toBeNull();
  });
});

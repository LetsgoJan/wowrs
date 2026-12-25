import { describe, expect, it } from "vitest";
import { emptyInventory, type Equipment, type Inventory } from "@prymoris/shared";
import { parseProgress, serializeProgress } from "./progress";
import { testWorld } from "./testWorld";

describe("wearing items", () => {
  function world(inventory: Inventory, equipment: Equipment = {}) {
    const w = testWorld();
    w.addPlayer("a", "Alice", { progress: { ...parseProgress("{}", "water"), inventory, equipment } });
    return w;
  }
  const holding = (...items: Inventory): Inventory => emptyInventory().map((_, i) => items[i] ?? null);

  it("a click puts an item on, another takes it off, and other players are not told", () => {
    const w = world(holding("waterTalisman", "fish"));
    w.items.useItem("a", 0);
    w.items.useItem("a", 1); // cannot be worn
    expect(w.possessions("a")).toMatchObject({ equipment: { amulet: "waterTalisman" }, inventory: holding(null, "fish") });
    expect(w.snapshot().find((b) => b.id === "a")).not.toHaveProperty("equipment");
    w.items.unequip("a", "amulet");
    expect(w.possessions("a")!.equipment).toEqual({});
    expect(w.possessions("a")!.inventory).toEqual(holding("waterTalisman", "fish"));
  });

  it("taking off with a full inventory tells why not", () => {
    const w = world(emptyInventory().map(() => "fish"), { ring: "giantsRing" });
    w.items.unequip("a", "ring");
    expect(w.possessions("a")!.equipment).toEqual({ ring: "giantsRing" });
    expect(w.ownState("a")!.events).toContainEqual({ type: "notice", text: "Your inventory is full." });
  });

  it("is saved with the character", () => {
    const w = world(holding("giantsRing"));
    w.items.useItem("a", 0);
    const saved = parseProgress(serializeProgress(w.progress("a")!), "fire");
    expect([saved.equipment, saved.inventory]).toEqual([{ ring: "giantsRing" }, emptyInventory()]);
    expect(parseProgress("{}", "fire")).not.toHaveProperty("equipment");
  });
});

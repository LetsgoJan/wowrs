import { describe, expect, it } from "vitest";
import { emptyInventory, parseClientMessage, type Inventory } from "@prymoris/shared";
import { parseProgress } from "./progress";
import { testWorld } from "./testWorld";

describe("Space: drinking a health potion", () => {
  function world(inventory: Inventory) {
    const w = testWorld();
    w.addPlayer("a", "Alice", { progress: { ...parseProgress("{}", "water"), inventory, health: 10 } });
    return w;
  }
  const holding = (...items: Inventory): Inventory => emptyInventory().map((_, i) => items[i] ?? null);
  const health = (w: ReturnType<typeof world>) => w.snapshot().find((b) => b.id === "a")!.health;

  it("drinks the first health potion in the inventory, like clicking it", () => {
    const w = world(holding("fish", null, "healthPotion", "healthPotion"));
    w.items.drinkPotion("a");
    expect(w.possessions("a")!.inventory.slice(0, 4)).toEqual(["fish", null, null, "healthPotion"]);
    expect(health(w)).toBeGreaterThan(10);
    // The next one only after the cooldown, as with a click.
    w.items.drinkPotion("a");
    expect(w.possessions("a")!.inventory[3]).toBe("healthPotion");
  });

  it("does nothing without a health potion", () => {
    const w = world(holding("fish"));
    w.items.drinkPotion("a");
    expect(w.possessions("a")!.inventory.slice(0, 2)).toEqual(["fish", null]);
    expect(health(w)).toBe(10);
  });

  it("is a message of its own", () => {
    expect(parseClientMessage('{"type":"drinkPotion"}')).toEqual({ type: "drinkPotion" });
  });
});

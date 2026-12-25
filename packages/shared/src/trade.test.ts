import { describe, expect, it } from "vitest";
import { countItem, emptyInventory, fillWithItem, type ItemType } from "./inventory";
import { parseClientMessage, parseServerMessage } from "./protocol";
import { isTradable, swapOffers, type TradeSide } from "./trade";

function side(items: ItemType[], coins = 0, offer: Partial<TradeSide["offer"]> = {}): TradeSide {
  const inventory = emptyInventory();
  items.forEach((item, i) => (inventory[i] = item));
  return { inventory, coins, offer: { slots: [], coins: 0, ...offer } };
}

describe("swapOffers", () => {
  it("swaps the items and coins of both offers", () => {
    const a = side(["fish", "log"], 10, { slots: [1] });
    const b = side(["fireTalisman"], 100, { coins: 60 });
    expect(swapOffers(a, b)).toEqual([70, 40]);
    expect(a.inventory.filter(Boolean)).toEqual(["fish"]);
    expect(b.inventory.filter(Boolean)).toEqual(["fireTalisman", "log"]);
  });

  it("uses the slots of what goes away: two full inventories can swap", () => {
    const a = side([], 0, { slots: [0, 1] });
    const b = side([], 0, { slots: [5, 6] });
    fillWithItem(a.inventory, "fish");
    fillWithItem(b.inventory, "log");
    expect(swapOffers(a, b)).toEqual([0, 0]);
    expect([countItem(a.inventory, "log"), countItem(a.inventory, "fish")]).toEqual([2, 26]);
    expect([countItem(b.inventory, "fish"), countItem(b.inventory, "log")]).toEqual([2, 26]);
  });

  it("changes nothing when it cannot be done", () => {
    const full = side([]);
    fillWithItem(full.inventory, "fish");
    const giver = () => side(["log"], 5, { slots: [0] });
    const wrong: [TradeSide, TradeSide][] = [
      [giver(), full],
      [side([], 5, { coins: 6 }), side([])],
      [side([], 5, { coins: -1 }), side([])],
      [side([], 5, { coins: 0.5 }), side([])],
      [side([], 5, { slots: [0] }), side([])],
      [side(["log"], 0, { slots: [0, 0] }), side([])],
      [side(["giantsRing"], 0, { slots: [0] }), side([])],
    ];
    for (const [a, b] of wrong) {
      const before = structuredClone([a, b]);
      expect(swapOffers(a, b)).toBeNull();
      expect(swapOffers(b, a)).toBeNull();
      expect([a, b]).toEqual(before);
    }
  });
});

describe("isTradable", () => {
  it("keeps the items that belong to one player", () => {
    for (const item of ["gullLetter", "salvage", "driftmoorShell", "giantsRing", "teleportScroll"] as const) expect(isTradable(item)).toBe(false);
    for (const item of ["fish", "healthPotion", "waterTalisman", "fireHelmet"] as const) expect(isTradable(item)).toBe(true);
  });
});

describe("the messages of a trade", () => {
  const parse = (msg: object) => parseClientMessage(JSON.stringify(msg));

  it("reads valid ones and refuses others", () => {
    for (const msg of [{ type: "tradeAsk" }, { type: "tradeAsk", to: "7" }, { type: "tradeAccept" }, { type: "tradeCancel" }, { type: "tradeItem", slot: 27 }, { type: "tradeCoins", coins: 0 }]) {
      expect(parse(msg)).toEqual(msg);
    }
    for (const msg of [{ type: "tradeAsk", to: 7 }, { type: "tradeItem", slot: 28 }, { type: "tradeItem" }, { type: "tradeCoins", coins: -1 }, { type: "tradeCoins", coins: 1.5 }, { type: "tradeCoins", coins: "5" }]) {
      expect(parse(msg)).toBeNull();
    }
    expect(parseServerMessage('{"type":"trade","trade":null,"asked":"Bob"}')).toEqual({ type: "trade", trade: null, asked: "Bob" });
  });
});

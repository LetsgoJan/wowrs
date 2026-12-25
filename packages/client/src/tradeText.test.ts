import { describe, expect, it } from "vitest";
import type { TradeView } from "@prymoris/shared";
import { canAccept, offerHint, readCoins, tradeStatus } from "./tradeText";

const view = (mine: Partial<TradeView["mine"]> = {}, theirs: Partial<TradeView["theirs"]> = {}, locked = false): TradeView => ({
  partner: "Bob",
  mine: { slots: [], coins: 0, accepted: false, ...mine },
  theirs: { items: [], coins: 0, accepted: false, ...theirs },
  locked,
});

describe("the trade window", () => {
  it("lets the player accept once, when something is offered and nothing just changed", () => {
    expect(canAccept(view())).toBe(false);
    expect(canAccept(view({ slots: [3] }))).toBe(true);
    expect(canAccept(view({}, { coins: 5 }))).toBe(true);
    expect(canAccept(view({ slots: [3] }, {}, true))).toBe(false);
    expect(canAccept(view({ slots: [3], accepted: true }))).toBe(false);
  });

  it("tells who accepted", () => {
    expect(tradeStatus(view({ accepted: true }))).toBe("Waiting for Bob to accept.");
    expect(tradeStatus(view({}, { accepted: true }))).toContain("Bob accepted");
  });

  it("reads the coins, at most what the player has", () => {
    expect(readCoins("1,234", 5000)).toBe(1234);
    expect(readCoins("9999", 50)).toBe(50);
    expect(readCoins("", 50)).toBe(0);
    expect(readCoins("-5", 50)).toBeNull();
    expect(readCoins("abc", 50)).toBeNull();
  });

  it("says what a click on an item does", () => {
    expect(offerHint("fish", false)).toBe("Click to offer it");
    expect(offerHint("fish", true)).toBe("Click to take it back");
    expect(offerHint("giantsRing", false)).toBe("You cannot trade it");
  });
});

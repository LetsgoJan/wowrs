import { describe, expect, it } from "vitest";
import { TRADE_RANGE, jobHint, type BallState } from "@prymoris/shared";
import { hintAction, playerNear, shownButtons, type TouchSituation } from "./touchButtons";

const NOTHING: TouchSituation = { busy: false, talking: false, actionHint: null, working: false, teleport: null, askedToTrade: null, playerNear: false };
const shown = (now: Partial<TouchSituation>, last: string | null = null) => shownButtons({ ...NOTHING, ...now }, last);

describe("the buttons next to the thumb", () => {
  it("are only there when they do something", () => {
    expect(shown({})).toEqual({ action: null, teleport: null, trade: null });
    expect(shown({ actionHint: jobHint("fishing"), teleport: { locked: true }, playerNear: true })).toEqual({
      action: "Fish",
      teleport: { text: "Teleport", locked: true },
      trade: "Trade",
    });
    expect(shown({ playerNear: true, askedToTrade: "Bob" }).trade).toBe("Trade with Bob");
  });

  it("the action button says what the hint says, without the key and what is between brackets", () => {
    const hint = "Press {action} to enter a duel (balanced levels, 50 coins)";
    expect(hintAction(hint)).toBe("Enter a duel (balanced levels, 50 coins)");
    expect(shown({ actionHint: hint }).action).toBe("Enter a duel");
  });

  it("goes on saying what it did while doing a job, when there is no hint", () => {
    expect(shown({ working: true }, "Chop trees").action).toBe("Chop trees");
    expect(shown({ working: true }).action).toBe("Go");
    expect(shown({}, "Chop trees").action).toBeNull();
  });

  it("closes the shop, and is gone when the player is busy", () => {
    expect(shown({ talking: true, actionHint: "Press {action} to shop", playerNear: true })).toEqual({ action: "Close", teleport: null, trade: null });
    expect(shown({ busy: true, actionHint: "Press {action} to talk", teleport: { locked: false } })).toEqual({ action: null, teleport: null, trade: null });
  });
});

describe("a player to trade with", () => {
  const ball = (id: string, x: number, isNpc = false) => ({ id, x, y: 0, isNpc }) as BallState;
  const me = ball("me", 0);
  it("is another player within reach", () => {
    expect(playerNear(me, [me, ball("npc", 10, true), ball("far", TRADE_RANGE + 1)])).toBe(false);
    expect(playerNear(me, [me, ball("bob", TRADE_RANGE)])).toBe(true);
  });
});

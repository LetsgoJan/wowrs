import { describe, it, expect } from "vitest";
import { BANKER, BANK_MAX_SLOTS, emptyBank, type BallState } from "@wowrs/shared";
import { BANK_COLUMNS, bankLayout, bankTarget, bankTooltip, nearBanker } from "./bankScreen";
import { inventoryLayout } from "./inventoryScreen";

describe("the bank window", () => {
  it("has a row of slots per 14, in the middle of the screen, clear of the inventory", () => {
    const small = bankLayout(1280, 720, 28);
    expect(small.slots).toHaveLength(28);
    expect(small.slots[BANK_COLUMNS].y).toBeGreaterThan(small.slots[0].y);
    expect(small.slots[BANK_COLUMNS].x).toBe(small.slots[0].x);
    const big = bankLayout(1280, 720, BANK_MAX_SLOTS);
    expect(big.panel.y).toBeGreaterThanOrEqual(0);
    expect(big.panel.y + big.panel.height).toBeLessThanOrEqual(720);
    expect(Math.abs(big.panel.x + big.panel.width / 2 - 640)).toBeLessThanOrEqual(1);
    expect(Math.abs(small.panel.y + small.panel.height / 2 - 360)).toBeLessThanOrEqual(1);
    expect(big.panel.x + big.panel.width).toBeLessThan(inventoryLayout(1280, 720).panel.x);
  });

  it("knows the slot, the button or the panel under the mouse, and names the item", () => {
    const bank = emptyBank();
    bank[15] = "fish";
    const { slots, depositAll, panel } = bankLayout(1280, 720, bank.length);
    const at = (r: { x: number; y: number }) => [r.x + 2, r.y + 2] as const;
    expect(bankTarget(1280, 720, bank, ...at(slots[15]))).toEqual({ slot: 15 });
    expect(bankTarget(1280, 720, bank, ...at(depositAll))).toBe("depositAll");
    expect(bankTarget(1280, 720, bank, ...at(panel))).toBe("panel");
    expect(bankTarget(1280, 720, bank, 0, 0)).toBeNull();
    expect(bankTooltip(1280, 720, bank, ...at(slots[15]))).toBe("Fish");
    expect(bankTooltip(1280, 720, bank, ...at(slots[0]))).toBeNull();
  });

  it("stays open only near the Banker", () => {
    const ball = (name: string, x: number) => ({ id: name, name, x, y: 0, friendly: true }) as BallState;
    const me = ball("me", 0);
    expect(nearBanker(me, [ball(BANKER, 40)])).toBe(true);
    expect(nearBanker(me, [ball(BANKER, 80)])).toBe(false);
  });
});

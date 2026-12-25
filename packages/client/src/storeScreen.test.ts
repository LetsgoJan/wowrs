import { describe, it, expect } from "vitest";
import { SHOPKEEPER, STORE_RANGE, type BallState } from "@prymoris/shared";
import { nearShopkeeper, storeLayout, storeTarget } from "./storeScreen";

const [W, H] = [1000, 800];

describe("the General Store window", () => {
  it("is a panel in the middle at the top with a 'Sell all armour' button", () => {
    const { panel, sellAll } = storeLayout(W, H);
    expect(panel.x + panel.width / 2).toBe(W / 2);
    expect(storeTarget(W, H, sellAll.x + 5, sellAll.y + 5)).toBe("sellAll");
    expect(storeTarget(W, H, panel.x + 5, panel.y + 5)).toBe("panel");
    expect(storeTarget(W, H, panel.x - 5, panel.y + 5)).toBeNull();
  });

  it("stays open only near the Shopkeeper", () => {
    const me = { x: 0, y: 0 } as BallState;
    const shopkeeper = (x: number) => ({ name: SHOPKEEPER, friendly: true, x, y: 0 }) as BallState;
    expect(nearShopkeeper(me, [shopkeeper(STORE_RANGE)])).toBe(true);
    expect(nearShopkeeper(me, [shopkeeper(STORE_RANGE + 1)])).toBe(false);
  });
});

import { describe, it, expect } from "vitest";
import { SHOP_ARTICLES, emptyInventory, type BallState } from "@wowrs/shared";
import { articleAt, insideShop, nearWizard, shopLayout, soldOut } from "./shopScreen";

const possessions = (teleportUnlocked: boolean, scrollBought: boolean) => ({ coins: 0, inventory: emptyInventory(), teleportUnlocked, scrollBought, bank: null });

describe("the shop screen", () => {
  it("is in the middle of the screen, with a row per article; clicking a row picks its article", () => {
    const { panel, rows } = shopLayout(1000, 800);
    expect(panel.x + panel.width / 2).toBe(500);
    expect(Math.abs(panel.y + panel.height / 2 - 400)).toBeLessThanOrEqual(1);
    expect(rows).toHaveLength(SHOP_ARTICLES.length);
    expect(articleAt(1000, 800, rows[0].x + 5, rows[0].y + 5)?.item).toBe("healthPotion");
    expect(articleAt(1000, 800, rows[1].x + 5, rows[1].y + 5)?.item).toBe("teleportScroll");
    expect(articleAt(1000, 800, panel.x + 1, panel.y + 1)).toBeNull(); // the title
    expect(insideShop(1000, 800, panel.x + 1, panel.y + 1)).toBe(true);
    expect(insideShop(1000, 800, 5, 5)).toBe(false);
  });

  it("shows the teleport scroll as sold once it was bought or used; potions never", () => {
    const [potion, scroll] = SHOP_ARTICLES;
    expect([soldOut(scroll, possessions(false, false)), soldOut(scroll, possessions(false, true)), soldOut(scroll, possessions(true, false))]).toEqual([false, true, true]);
    expect(soldOut(potion, possessions(true, true))).toBe(false);
  });

  it("knows when the player is near a Wizard (the shop closes otherwise)", () => {
    const ball = (name: string, x: number, friendly = true) => ({ name, x, y: 0, friendly }) as BallState;
    const me = ball("Alice", 0, false);
    expect(nearWizard(me, [me, ball("Wizard", 50)])).toBe(true);
    expect(nearWizard(me, [me, ball("Wizard", 51)])).toBe(false);
    expect(nearWizard(me, [me, ball("Wizard", 10, false)])).toBe(false); // a player called Wizard cannot exist, but still
  });
});

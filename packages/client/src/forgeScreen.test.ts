import { describe, expect, it } from "vitest";
import { FORGE_PLACE, FORGE_RANGE, FUSE_NOTICES, emptyInventory, type BallState } from "@prymoris/shared";
import { ForgeChoice, forgeLayout, forgeTarget, forgeView, nearForge } from "./forgeScreen";

const [W, H] = [1000, 800];

describe("the forge window", () => {
  it("is a panel in the middle at the top with a 'Fuse' button", () => {
    const { panel, fuse } = forgeLayout(W, H);
    expect(panel.x + panel.width / 2).toBe(W / 2);
    expect(forgeTarget(W, H, fuse.x + 5, fuse.y + 5)).toBe("fuse");
    expect(forgeTarget(W, H, panel.x + 5, panel.y + 5)).toBe("panel");
    expect(forgeTarget(W, H, panel.x - 5, panel.y + 5)).toBeNull();
  });

  it("stays open only near the anvil", () => {
    const at = (dx: number) => ({ x: FORGE_PLACE.x + dx, y: FORGE_PLACE.y }) as BallState;
    expect([nearForge(at(FORGE_RANGE)), nearForge(at(FORGE_RANGE + 1))]).toEqual([true, false]);
  });

  it("chooses armour, and leaves it out again or when it is gone from its slot", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 4, "natureBoots", "fish", "natureBoots", "lavaBoots");
    const choice = new ForgeChoice();
    expect([0, 1, 2, 3, 5].map((slot) => choice.toggle(inventory, slot))).toEqual([true, false, true, true, false]);
    expect(choice.slots(inventory)).toEqual([0, 2, 3]);
    choice.toggle(inventory, 2);
    expect(choice.slots(inventory)).toEqual([0, 3]);
    inventory[0] = "fireBoots";
    expect(choice.slots(inventory)).toEqual([3]);
    choice.toggle(inventory, 0);
    expect(choice.slots(inventory)).toEqual([3, 0]);
    choice.clear();
    expect(choice.slots(inventory)).toEqual([]);
  });

  it("shows what the chosen pieces give, or why not", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 3, "natureBoots", "natureBoots", "iceHelmet");
    expect(forgeView(inventory, [])).toEqual({ chosen: 0, columns: [], notice: null });
    expect(forgeView(inventory, [0])).toMatchObject({ chosen: 1, notice: FUSE_NOTICES.tooFew });
    expect(forgeView(inventory, [0, 1])).toMatchObject({ chosen: 2, item: "fusedBoots:nature2" });
    expect(forgeView(inventory, [0, 2])).toEqual({ chosen: 2, columns: [], notice: FUSE_NOTICES.otherPiece });
  });

  it("shows how many pieces of each element are in it, what they give, and the total: also of one fused item", () => {
    const inventory = emptyInventory();
    inventory.splice(0, 4, "fusedBoots:lava1,nature12", "lavaBoots", "iceBoots", "airBoots");
    expect(forgeView(inventory, [0]).columns).toEqual([
      { element: "nature", pieces: 12, points: 6 },
      { element: "lava", pieces: 1, points: 1 },
      { element: null, pieces: 13, points: 7 },
    ]);
    expect(forgeView(inventory, [0, 1]).columns.at(-1)).toEqual({ element: null, pieces: 14, points: 8 });
    // Refused, but it shows why.
    const four = forgeView(inventory, [0, 1, 2, 3]);
    expect(four).toMatchObject({ notice: FUSE_NOTICES.worse });
    expect(four.columns).toContainEqual({ element: "ice", pieces: 1, points: 0 });
  });
});

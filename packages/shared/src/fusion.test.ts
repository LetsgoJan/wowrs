import { describe, expect, it } from "vitest";
import { addToBank, emptyBank, parseBank } from "./bank";
import { ELEMENTS } from "./elements";
import { equip, parseEquipment } from "./equipment";
import { FUSE_NOTICES, armourPoints, fuse, piecesIn, piecesTogether, pointsOf, wornArmour, type MadeOf } from "./fusion";
import { emptyInventory, isItemType, itemName, parseInventory } from "./inventory";
import { wornEffect } from "./shop";
import { isTradable } from "./trade";

/** This many pieces, spread as evenly as can be over the first `elements` elements. */
const spread = (pieces: number, elements: number): MadeOf =>
  Object.fromEntries(ELEMENTS.slice(0, elements).map((e, i) => [e, Math.floor(pieces / elements) + (i < pieces % elements ? 1 : 0)]));
const total = (made: MadeOf) => piecesIn(pointsOf(made));

describe("fusing armour", () => {
  it("adds up the pieces: two of an element give 2, two elements 1 each", () => {
    expect(fuse(["natureBoots", "natureBoots"])).toEqual({ item: "fusedBoots:nature2" });
    expect(armourPoints("fusedBoots:nature2")).toEqual({ nature: 2 });
    expect(fuse(["natureBoots", "lavaBoots"])).toEqual({ item: "fusedBoots:lava1,nature1" });
    expect(armourPoints("fusedBoots:lava1,nature1")).toEqual({ lava: 1, nature: 1 });
  });

  it("does not care about the order", () => {
    const two = fuse(["iceHelmet", "fireHelmet"]) as { item: string };
    expect(fuse([two.item, "fireHelmet"])).toEqual(fuse(["fireHelmet", "fireHelmet", "iceHelmet"]));
  });

  it("costs more for every next point: three times +10 is about 8 times as cheap as one time +30", () => {
    const pieces = (points: number) => {
      let n = 1;
      while (pointsOf({ fire: n }).fire! < points) n++;
      return n;
    };
    expect([1, 2, 3, 5, 10, 14, 20, 30, 31].map(pieces)).toEqual([1, 2, 3, 6, 33, 85, 239, 787, 867]);
    expect(pointsOf({ lava: 33, nature: 33, ice: 33 })).toEqual({ lava: 10, nature: 10, ice: 10 });
  });

  it("gives the most in total with 3 elements, and little when spread over many", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => total(spread(99, n)))).toEqual([14, 22, 30, 20, 15, 6, 1]);
    for (let pieces = 1; pieces <= 1500; pieces++) {
      for (const elements of [1, 2, 4, 5, 6, 7]) expect(total(spread(pieces, elements)), `${pieces} pieces, ${elements} elements`).toBeLessThanOrEqual(total(spread(pieces, 3)));
    }
  });

  it("gives nothing for a few pieces of many elements: +1 against each takes 12, 30, 60 and 105 pieces with 4 to 7 elements", () => {
    const least = (elements: number) => {
      let each = 1;
      while (total(spread(each * elements, elements)) < elements) each++;
      return each * elements;
    };
    expect([1, 2, 3, 4, 5, 6, 7].map(least)).toEqual([1, 2, 3, 12, 30, 60, 105]);
    expect(fuse(ELEMENTS.map((e) => `${e}Boots`))).toEqual({ notice: FUSE_NOTICES.worse });
    // One that was made before this rule still is an item.
    expect(wornEffect("fusedBoots:fire1,lava1,nature1,ice1" as never)).toBe("no armour while you wear it");
  });

  it("counts the pieces of items of the same kind together", () => {
    expect(piecesTogether(["fusedBoots:lava1,nature12", "lavaBoots", "iceBoots"])).toEqual({ lava: 2, nature: 12, ice: 1 });
    expect(piecesTogether(["lavaBoots", "lavaHelmet"])).toBeNull();
    expect(piecesTogether(["lavaBoots", "fish"])).toBeNull();
  });

  it("is refused for other items, other pieces, one piece, and when it gives less than before", () => {
    expect(fuse(["fireBoots", "fireTalisman"])).toEqual({ notice: FUSE_NOTICES.onlyArmour });
    expect(fuse(["fireBoots", "fireHelmet"])).toEqual({ notice: FUSE_NOTICES.otherPiece });
    expect(fuse(["fireBoots"])).toEqual({ notice: FUSE_NOTICES.tooFew });
    expect(fuse([])).toEqual({ notice: FUSE_NOTICES.tooFew });
    expect(fuse(["fusedBoots:lava33,nature33,ice33", "fireBoots"])).toEqual({ notice: FUSE_NOTICES.worse });
    expect(fuse(["fusedBoots:fire9999999", "fireBoots"])).toEqual({ notice: FUSE_NOTICES.tooBig });
    // Up to 3 elements more pieces never make it worse.
    expect(fuse(["fusedBoots:lava33,nature33", "iceBoots"])).toEqual({ item: "fusedBoots:lava33,nature33,ice1" });
  });
});

describe("a fused item", () => {
  const item = "fusedBoots:lava1,nature12";

  it("is an item like the others: worn, saved, stacked in the bank, traded", () => {
    expect(itemName(item)).toBe("Fused Boots");
    expect(wornEffect(item)).toBe("+6 nature and +1 lava armour while you wear it");
    const inventory = emptyInventory();
    inventory[0] = item;
    expect(parseInventory(JSON.parse(JSON.stringify(inventory)))).toEqual(inventory);
    const equipment = {};
    expect(equip(inventory, equipment, 0)).toBe(true);
    expect(parseEquipment({ ...equipment, head: item })).toEqual({ feet: item });
    expect(wornArmour([item, "natureHelmet"], "nature")).toBe(7);
    const bank = emptyBank();
    for (let i = 0; i < 2; i++) addToBank(bank, item);
    expect(parseBank(bank)![0]).toEqual({ item, count: 2 });
    expect(isTradable(item)).toBe(true);
  });

  it("can be written in one way only, and nothing else is one", () => {
    expect(isItemType(item)).toBe(true);
    for (const wrong of ["fusedBoots:nature12,lava1", "fusedBoots:lava1", "fusedBoots:lava0,nature2", "fusedBoots:lava02", "fusedBoots:lava1,lava1", "fusedHat:lava2", "fusedBoots:gold2", "fusedBoots:", "fusedBoots", "fusedBoots:lava-2", "fusedBoots:lava2,", "fusedBoots:lava99999999"]) {
      expect(isItemType(wrong), wrong).toBe(false);
    }
  });
});

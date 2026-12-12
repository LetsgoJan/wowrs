import { describe, it, expect } from "vitest";
import { STATION_RADIUS, emptyInventory, type Station, type StationType } from "@wowrs/shared";
import { testPlayer } from "./testBalls";
import { useStation } from "./stations";

const station = (type: StationType, job: Station["job"], kind: Station["kind"]): Station => ({ type, job, kind, x: 0, y: 0, radius: STATION_RADIUS });
const WOODPILE = station("woodpile", "woodcutting", "deposit");
const CRATE = station("oreCrate", "smelting", "supply");
const RACK = station("barRack", "smelting", "deposit");

describe("supply and deposit objects", () => {
  it("a supply object fills every free slot with its raw item", () => {
    const p = testPlayer("a", 0, 30);
    p.inventory = emptyInventory();
    p.inventory[3] = "log";
    expect(useStation(p, CRATE)).toBe(null);
    expect(p.inventory.filter((i) => i === "ironOre")).toHaveLength(27);
    expect(p.inventory[3]).toBe("log");
  });

  it("a supply object says so when the inventory is full", () => {
    const p = testPlayer("a", 0, 30);
    p.inventory = Array.from({ length: 28 }, () => "log" as const);
    expect(useStation(p, CRATE)).toEqual({ type: "notice", text: "Your inventory is full." });
  });

  it("a deposit object takes all items of its job and pays their coins; nothing else", () => {
    const p = testPlayer("a", 0, 30);
    p.coins = 10;
    p.inventory = emptyInventory();
    p.inventory[0] = "log";
    p.inventory[1] = "fish";
    p.inventory[5] = "log";
    expect(useStation(p, WOODPILE)).toEqual({ type: "coins", coins: 2 * 182 });
    expect(p.coins).toBe(10 + 364);
    expect(p.inventory.slice(0, 6)).toEqual([null, "fish", null, null, null, null]);
  });

  it("a deposit object without any of its items says so; raw items are not taken", () => {
    const p = testPlayer("a", 0, 30);
    p.inventory = emptyInventory();
    p.inventory[0] = "ironOre";
    expect(useStation(p, RACK)).toEqual({ type: "notice", text: "You have no iron bars." });
    expect(p.inventory[0]).toBe("ironOre");
  });
});

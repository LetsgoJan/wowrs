import { describe, it, expect } from "vitest";
import { ADMIN_PAGE_SIZE } from "@prymoris/shared";
import { cellText, changedValues, hasNextPage, headText, nextSort, pageText, sameSort } from "./adminText";

describe("admin window texts", () => {
  it("shows a time as a date, and other values as they are", () => {
    expect(cellText("1700000000000", "time")).toMatch(/2023/);
    expect(cellText("1700000000000")).toBe("1700000000000");
    expect(cellText("", "time")).toBe("");
  });

  it("shows a duration in whole hours and minutes", () => {
    expect(["0", "59999", "3900000", "360000000"].map((ms) => cellText(ms, "duration"))).toEqual(["0h 0m", "0h 0m", "1h 5m", "100h 0m"]);
  });

  it("shows a short duration in minutes and seconds, and a number with commas", () => {
    expect(["0", "59999", "125000", ""].map((ms) => cellText(ms, "short"))).toEqual(["0m 0s", "1m 0s", "2m 5s", ""]);
    expect(["123456", ""].map((n) => cellText(n, "number"))).toEqual(["123,456", ""]);
  });

  it("tells which rows a page shows", () => {
    expect(pageText(0, 0)).toBe("No rows");
    expect(pageText(0, 3)).toBe("1–3 of 3");
    expect(pageText(1, 1312)).toBe(`${ADMIN_PAGE_SIZE + 1}–${2 * ADMIN_PAGE_SIZE} of 1,312`);
    expect([hasNextPage(0, ADMIN_PAGE_SIZE), hasNextPage(0, ADMIN_PAGE_SIZE + 1)]).toEqual([false, true]);
  });

  it("sends only what was changed, and a PIN only when one is filled in", () => {
    const original = { name: "Bob", coins: "5", health: "" };
    expect(changedValues(original, { name: "Bob", coins: "6", health: "", pin: "" })).toEqual({ coins: "6" });
    expect(changedValues(original, { name: "Bob", coins: "5", health: "", pin: "1234" })).toEqual({ pin: "1234" });
  });

  it("sorts on a column: a new one ascending (times newest first), the same one the other way", () => {
    expect(nextSort(undefined, 2)).toEqual({ column: 2, desc: false });
    expect(nextSort(undefined, 4, "time")).toEqual({ column: 4, desc: true });
    expect(nextSort(undefined, 4, "number")).toEqual({ column: 4, desc: true });
    expect(nextSort({ column: 2, desc: false }, 2)).toEqual({ column: 2, desc: true });
    expect(nextSort({ column: 2, desc: true }, 2)).toEqual({ column: 2, desc: false });
    expect(nextSort({ column: 2, desc: true }, 0)).toEqual({ column: 0, desc: false });
  });

  it("shows the order with an arrow on the head of its column", () => {
    expect(headText("Coins", 3, undefined)).toBe("Coins");
    expect(headText("Coins", 3, { column: 3, desc: false })).toBe("Coins ▲");
    expect(headText("Coins", 3, { column: 3, desc: true })).toBe("Coins ▼");
    expect(headText("Coins", 3, { column: 1, desc: true })).toBe("Coins");
    expect([sameSort(undefined, undefined), sameSort({ column: 1, desc: true }, { column: 1, desc: true }), sameSort(undefined, { column: 0, desc: false })]).toEqual([true, true, false]);
  });
});

import { describe, expect, it } from "vitest";
import { visibleArea } from "./visibleArea";

describe("the part of the page that shows", () => {
  it("is the whole page without a keyboard", () => {
    expect(visibleArea(390, null)).toEqual({ top: 0, height: 390, keyboard: false });
    expect(visibleArea(390, { height: 390, offsetTop: 0, scale: 1 })).toEqual({ top: 0, height: 390, keyboard: false });
    // The bars of the browser are no keyboard.
    expect(visibleArea(390, { height: 340, offsetTop: 0, scale: 1 }).keyboard).toBe(false);
  });

  it("is what the keyboard leaves free, also when the phone moved the page up", () => {
    expect(visibleArea(390, { height: 180, offsetTop: 60, scale: 1 })).toEqual({ top: 60, height: 180, keyboard: true });
  });

  it("is the whole page when the player zoomed in", () => {
    expect(visibleArea(390, { height: 150, offsetTop: 80, scale: 2 })).toEqual({ top: 0, height: 390, keyboard: false });
  });
});

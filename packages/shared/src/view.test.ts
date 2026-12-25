import { describe, it, expect } from "vitest";
import { PROJECTILES } from "./combatStyles";
import { MAX_VIEW, MIN_VIEW, VIEW_MARGIN, clampView, inView, normalView, normalZoom } from "./view";

describe("the view of a player", () => {
  const center = { x: 1000, y: 1000 };
  const view = { width: 800, height: 400 };

  it("is its screen with a margin around it", () => {
    expect(inView(center, view, { x: 1400 + VIEW_MARGIN, y: 800 - VIEW_MARGIN })).toBe(true);
    expect(inView(center, view, { x: 1401 + VIEW_MARGIN, y: 1000 })).toBe(false);
    expect(inView(center, view, { x: 1000, y: 799 - VIEW_MARGIN })).toBe(false);
    expect(inView(center, view, { x: 1401, y: 1000 }, 0)).toBe(false);
  });

  it("has a largest size", () => {
    expect(clampView(view)).toEqual(view);
    expect(clampView({ width: 1e9, height: 100 })).toEqual({ width: MAX_VIEW.width, height: 100 });
  });
});

describe("the normal view", () => {
  it("is as large as the screen, one unit per pixel", () => {
    expect(normalView({ width: 1920, height: 1080 })).toEqual({ width: 1920, height: 1080 });
    expect(normalZoom({ width: 0, height: 0 })).toBe(1); // not on the page yet
  });

  it("zooms out on a small screen, held either way, to see further than a shot flies", () => {
    expect(normalView({ width: 810, height: 405 })).toEqual({ width: 1080, height: MIN_VIEW });
    expect(normalView({ width: 405, height: 810 })).toEqual({ width: MIN_VIEW, height: 1080 });
    expect(MIN_VIEW / 2).toBeGreaterThan(PROJECTILES.ranged.range);
  });
});

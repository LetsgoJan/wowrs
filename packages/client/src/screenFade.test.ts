import { describe, it, expect } from "vitest";
import { SCREEN_FADE_MS } from "@prymoris/shared";
import { MAX_BLACK_MS, ScreenFade } from "./screenFade";

describe("the black screen into and out of a private battle", () => {
  it("gets black, stays black until the player has arrived, and gets normal again", () => {
    const fade = new ScreenFade();
    expect(fade.alpha(0)).toBe(0);
    fade.start(1000);
    expect([fade.alpha(1000), fade.alpha(1000 + SCREEN_FADE_MS / 2)]).toEqual([0, 0.5]);
    expect(fade.alpha(1000 + SCREEN_FADE_MS + 500)).toBe(1);
    const arrived = 1000 + SCREEN_FADE_MS + 600;
    fade.arrive(arrived);
    expect([fade.alpha(arrived), fade.alpha(arrived + SCREEN_FADE_MS / 2), fade.alpha(arrived + SCREEN_FADE_MS)]).toEqual([1, 0.5, 0]);
  });

  it("does nothing when a battle ends without it (the player died)", () => {
    const fade = new ScreenFade();
    fade.arrive(100);
    expect(fade.alpha(100)).toBe(0);
  });

  it("never stays black when the player is not moved", () => {
    const fade = new ScreenFade();
    fade.start(0);
    const late = SCREEN_FADE_MS + MAX_BLACK_MS + 1;
    expect([fade.alpha(late), fade.alpha(late + SCREEN_FADE_MS)]).toEqual([1, 0]);
  });
});

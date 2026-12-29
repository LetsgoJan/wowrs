import { describe, expect, it } from "vitest";
import { ADVENTURE_BLACK_MS, ADVENTURE_FADE_MS, AdventureStart } from "./adventureStart";

const BLACK_ENDS = ADVENTURE_FADE_MS + ADVENTURE_BLACK_MS;

describe("choose your own adventure", () => {
  it("does nothing when a talk ends without new spells", () => {
    const adventure = new AdventureStart();
    adventure.talkClosed(0);
    expect(adventure.visible(10)).toBeNull();
    expect(adventure.boardOpens(1e6)).toBe(false);
  });

  it("waits for the end of the talk, gets black, shows the text and comes back", () => {
    const adventure = new AdventureStart();
    adventure.spellsUnlocked();
    expect(adventure.visible(500)).toBeNull();
    adventure.talkClosed(1000);
    expect(adventure.visible(1000)).toEqual({ black: 0, text: 0 });
    expect(adventure.visible(1000 + ADVENTURE_FADE_MS)).toEqual({ black: 1, text: 0 });
    expect(adventure.visible(1000 + BLACK_ENDS / 2)).toEqual({ black: 1, text: 1 });
    expect(adventure.visible(1000 + BLACK_ENDS)).toEqual({ black: 1, text: 0 });
    expect(adventure.visible(1000 + BLACK_ENDS + ADVENTURE_FADE_MS)).toBeNull();
  });

  it("opens the board once, while it is black, also when a frame comes late", () => {
    const adventure = new AdventureStart();
    adventure.spellsUnlocked();
    adventure.talkClosed(0);
    expect(adventure.boardOpens(BLACK_ENDS - 1)).toBe(false);
    expect(adventure.boardOpens(BLACK_ENDS + 60_000)).toBe(true);
    expect(adventure.boardOpens(BLACK_ENDS + 60_001)).toBe(false);
  });

  it("happens only once", () => {
    const adventure = new AdventureStart();
    adventure.spellsUnlocked();
    adventure.talkClosed(0);
    adventure.talkClosed(BLACK_ENDS + 5000);
    expect(adventure.visible(BLACK_ENDS + 5000)).toBeNull();
  });
});

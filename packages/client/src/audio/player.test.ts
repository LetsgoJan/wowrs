import { describe, it, expect } from "vitest";
import { MAX_SOUND_WAIT_MS, RepeatLimit, SoundPlayer, placement, type ScreenView } from "./player";
import { SOUNDS } from "./sounds";

const VIEW: ScreenView = { x: 1000, y: 500, width: 800, height: 600 };

describe("where a sound is heard", () => {
  it("sounds without a place (the own interface) play at full volume in the middle", () => {
    expect(placement({ sound: "uiClick" }, VIEW)).toEqual({ gain: 1, pan: 0 });
  });

  it("full volume in the middle of the screen, half at the edge, left or right by where it is", () => {
    expect(placement({ sound: "hit", x: 1000, y: 500 }, VIEW)).toEqual({ gain: 1, pan: 0 });
    expect(placement({ sound: "hit", x: 1400, y: 500 }, VIEW)).toEqual({ gain: 0.5, pan: 0.8 });
    expect(placement({ sound: "hit", x: 800, y: 500 }, VIEW)).toEqual({ gain: 0.75, pan: -0.4 });
    expect(placement({ sound: "hit", x: 1000, y: 800 }, VIEW)).toEqual({ gain: 0.5, pan: 0 });
  });

  it("sounds off the screen are not heard", () => {
    expect(placement({ sound: "hit", x: 1401, y: 500 }, VIEW)).toBe(null);
    expect(placement({ sound: "hit", x: 1000, y: 150 }, VIEW)).toBe(null);
  });
});

describe("quickly repeating sounds", () => {
  it("play at most once per their time per ball; other sounds always play", () => {
    const limit = new RepeatLimit();
    expect(limit.allow({ sound: "hit", source: "a" }, 0)).toBe(true);
    expect(limit.allow({ sound: "hit", source: "a" }, 499)).toBe(false);
    expect(limit.allow({ sound: "hit", source: "b" }, 499)).toBe(true);
    expect(limit.allow({ sound: "hit", source: "a" }, 500)).toBe(true);
    expect(limit.allow({ sound: "sizzle" }, 0)).toBe(true);
    expect(limit.allow({ sound: "sizzle" }, 200)).toBe(false);
    expect(limit.allow({ sound: "sizzle" }, 250)).toBe(true);
    expect(limit.allow({ sound: "pop" }, 0)).toBe(true);
    expect(limit.allow({ sound: "pop" }, 1)).toBe(true);
  });
});

describe("the sound player", () => {
  it("plays queued sounds placed on the screen at the next flush, and skips those off the screen", () => {
    const played: [unknown, number, number][] = [];
    const player = new SoundPlayer({ play: (recipe, gain, pan) => played.push([recipe, gain, pan]) }, () => 0);
    player.add({ sound: "coins" }, { sound: "hit", x: 1400, y: 500, source: "a" }, { sound: "hit", x: 5000, y: 500 });
    expect(played).toEqual([]);
    player.flush(VIEW, 0);
    expect(played).toEqual([
      [SOUNDS.coins, 1, 0],
      [SOUNDS.hit, 0.5, 0.8],
    ]);
    player.flush(VIEW, 10);
    expect(played).toHaveLength(2);
  });

  it("skips what waited too long, as in a tab in the background", () => {
    const played: unknown[] = [];
    let now = 0;
    const player = new SoundPlayer({ play: (recipe) => played.push(recipe) }, () => now);
    for (; now < 60_000; now += 100) player.add({ sound: "pop" });
    player.flush(VIEW, now + MAX_SOUND_WAIT_MS);
    expect(played).toEqual([]);
    player.add({ sound: "coins" });
    player.flush(VIEW, now + 16);
    expect(played).toEqual([SOUNDS.coins]);
  });
});

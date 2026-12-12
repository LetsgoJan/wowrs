import { describe, it, expect } from "vitest";
import { NoteQueue } from "./music";
import type { Note } from "./tunes";

const note = (at: number): Note => ({ at, duration: 1, freq: 440, instrument: "lute", volume: 1 });

describe("playing a tune over and over", () => {
  it("gives every note once, shortly before it sounds, and starts again", () => {
    const queue = new NoteQueue([note(0), note(1), note(2)], 5, 10);
    const times = (now: number, until: number) => queue.take(now, until).map((n) => n.at);
    expect(times(9, 10)).toEqual([]);
    expect(times(9.5, 11.5)).toEqual([10, 11]);
    expect(times(9.6, 11.6)).toEqual([]);
    expect(times(11, 16.5)).toEqual([12, 15, 16]);
  });

  it("skips what it missed, so a tab that slept does not play it all at once", () => {
    const queue = new NoteQueue([note(0), note(1), note(2)], 5, 0);
    expect(queue.take(101, 102.5).map((n) => n.at)).toEqual([101, 102]);
  });
});

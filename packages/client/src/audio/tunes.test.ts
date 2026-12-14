import { describe, it, expect } from "vitest";
import { TUNES, noteFrequency, parseMelody, tuneNotes, type Tune } from "./tunes";

const tunes: [string, Tune][] = Object.entries(TUNES);

describe("notes", () => {
  it("have the frequencies of the piano", () => {
    expect(noteFrequency("A4")).toBe(440);
    expect(noteFrequency("A3")).toBe(220);
    expect(noteFrequency("C4")).toBeCloseTo(261.63, 1);
    expect(noteFrequency("F#4")).toBeCloseTo(369.99, 1);
    expect(noteFrequency("Bb3")).toBeCloseTo(233.08, 1);
    expect(() => noteFrequency("H4")).toThrow();
  });
});

describe.each(tunes)("the tune of %s", (_, tune) => {
  it("has a melody that fits its bars and chords exactly", () => {
    for (const section of tune.sections) {
      if (!section.melody) continue;
      const bars = parseMelody(section.melody);
      expect(bars).toHaveLength(section.chords.split(" ").length);
      for (const bar of bars) expect(bar.reduce((sum, n) => sum + n.beats, 0)).toBe(tune.beats);
    }
  });

  it("is written out in order, within its length, and is long enough not to repeat quickly", () => {
    const { notes, length } = tuneNotes(tune);
    expect(length).toBeGreaterThan(90);
    notes.forEach((n, i) => {
      expect(n.at).toBeGreaterThanOrEqual(i ? notes[i - 1].at : 0);
      expect(n.at).toBeLessThan(length);
      expect(n.duration).toBeGreaterThan(0);
      expect(n.freq).toBeGreaterThan(80);
      expect(n.freq).toBeLessThan(1000);
    });
  });

  it("has parts where the flute rests", () => {
    const { notes } = tuneNotes(tune);
    const flute = notes.filter((n) => n.instrument === "flute");
    const gaps = flute.slice(1).map((n, i) => n.at - (flute[i].at + flute[i].duration));
    expect(Math.max(...gaps)).toBeGreaterThan(8);
  });
});

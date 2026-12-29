import { describe, it, expect } from "vitest";
import { CHORDS, TUNES, noteFrequency, parseMelody, tuneNotes, type Tune } from "./tunes";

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

  it("has parts without a melody", () => {
    const quiet = tune.sections.filter((s) => !s.melody).map((s) => s.chords.split(" ").length * tune.beats * tune.beat);
    expect(Math.max(...quiet)).toBeGreaterThan(8);
  });

  it("begins nearly every bar of its melodies with a note of the chord", () => {
    const bars = tune.sections.flatMap((s) => (s.melody ? parseMelody(s.melody).map((bar, i) => ({ first: bar[0].note, chord: CHORDS[s.chords.split(" ")[i]] })) : []));
    const letter = (note: string) => note.replace(/\d/, "");
    const fits = bars.filter(({ first, chord }) => first === "-" || chord.some((n) => letter(n) === letter(first)));
    expect(fits.length / bars.length).toBeGreaterThan(0.8);
  });
});

it("a rest in a melody is silent", () => {
  const melody = (text: string) => tuneNotes({ beats: 4, beat: 1, drone: [], patterns: [[null]], sections: [{ chords: "Am", melody: text }] }).notes.map((n) => n.at);
  expect(melody("A4:1 -:2 C5:1")).toEqual([0, 3]);
});

describe("the tunes of the battles", () => {
  it("go on without a silence, with the drum in every bar; that of the Tide Warden is the fastest of all", () => {
    for (const tune of [TUNES.seaAttack, TUNES.tideWarden, TUNES.ancient]) {
      expect(tune.pause).toBe(0);
      expect(tune.sections.every((s) => s.drum)).toBe(true);
    }
    expect(Math.min(...tunes.map(([, t]) => t.beat))).toBe(TUNES.tideWarden.beat);
  });
});

describe("the instruments", () => {
  const of = (tune: Tune) => [...new Set(tuneNotes(tune).notes.map((n) => n.instrument))].sort();

  it("play the chords in different ways: hardly any biome has the lute most of the time", () => {
    const biomes = tunes.filter(([id]) => !["town", "frelyord", "seaAttack", "tideWarden", "ancient"].includes(id));
    const mostlyLute = biomes.filter(([, tune]) => {
      const { notes, length } = tuneNotes(tune);
      const bars = new Set(notes.filter((n) => n.instrument === "lute").map((n) => Math.floor(n.at / (tune.beats * tune.beat) + 0.001)));
      return bars.size > length / (tune.beats * tune.beat) / 2;
    });
    expect(mostlyLute.map(([id]) => id).sort()).toEqual(["driftmoor", "eldergrove", "frostpeak", "stonecrown"]);
  });

  it("can hold a chord for a whole bar, under the short notes or without them", () => {
    const play = (more: Partial<Tune>) => tuneNotes({ beats: 4, beat: 1, drone: [], patterns: [[0, 1]], sections: [{ chords: "Am" }], ...more }).notes.map((n) => [n.instrument, n.duration]);
    expect(play({ held: "choir", plucked: "none" })).toEqual([["choir", 4], ["choir", 4], ["choir", 4]]);
    expect(play({}).map(([instrument]) => instrument)).toEqual(["lute", "lute"]);
  });

  it("of the town are only the lute, the flute and the drone", () => {
    expect(of(TUNES.town)).toEqual(["drone", "flute", "lute"]);
  });

  it("of every other tune are more than those", () => {
    expect(of(TUNES.frelyord)).toContain("fiddle");
    expect(of(TUNES.eldergrove)).toContain("harp");
    expect(of(TUNES.driftmoor)).toContain("fiddle");
    expect(of(TUNES.stonecrown)).toEqual(["drone", "drum", "flute", "horn", "lute"]);
    expect(of(TUNES.frostpeak)).toContain("bells");
    expect(of(TUNES.rockyShore)).toEqual(["drone", "drum", "fiddle", "squeezebox"]);
    expect(of(TUNES.deltaMarsh)).toEqual(["drone", "reed", "xylophone"]);
    expect(of(TUNES.greatPlain)).toEqual(["drone", "fiddle", "flute", "harp", "panpipe"]);
    expect(of(TUNES.fireLands)).toEqual(["deepDrum", "drone", "fiddle", "reed", "xylophone"]);
    expect(of(TUNES.lavaLands)).toEqual(["choir", "deepDrum", "drone", "horn"]);
    expect(of(TUNES.shatteredIsles)).toEqual(["bells", "drone", "harp", "panpipe"]);
    expect(of(TUNES.mistmire)).toEqual(["choir", "drone", "panpipe"]);
    expect(of(TUNES.thornwood)).toEqual(["drone", "fiddle", "flute", "lute", "xylophone"]);
    expect(of(TUNES.cinderfields)).toEqual(["deepDrum", "drone", "fiddle", "flute"]);
    expect(of(TUNES.ashenPeaks)).toEqual(["bells", "choir", "drone"]);
    expect(of(TUNES.giantsReach)).toEqual(["deepDrum", "drone", "flute", "horn", "lute"]);
    expect(of(TUNES.rimefrost)).toEqual(["bells", "drone", "fiddle"]);
    for (const tune of [TUNES.seaAttack, TUNES.tideWarden]) expect(of(tune)).toEqual(["bells", "drone", "drum", "fiddle", "horn", "lute"]);
    expect(of(TUNES.ancient)).toEqual(["bells", "drone", "drum", "fiddle", "harp", "horn", "lute"]);
  });
});

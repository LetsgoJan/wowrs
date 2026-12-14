/**
 * The music (see Audio in docs/DESIGN.md): calm medieval tunes, one for every zone, written down as chords and a
 * melody per bar. A lute plays the chords note by note, a flute the melody, over a soft drone.
 */

export type Instrument = "lute" | "flute" | "drone";

/** One note of a tune. Times are in seconds from the start of the tune. */
export interface Note {
  at: number;
  duration: number;
  freq: number;
  instrument: Instrument;
  /** How loud, around 1. */
  volume: number;
}

/** Some bars of a tune: a chord for every bar, and the melody ("D5:2 E5:1 | ..."), if the flute plays. */
export interface Section {
  chords: string;
  melody?: string;
}

export interface Tune {
  /** Beats in a bar, and how long a beat takes (seconds). */
  beats: number;
  beat: number;
  /** The notes of the drone, all through the tune. */
  drone: string[];
  /** Which note of the chord the lute plays (0 is the lowest; null is a rest), evenly over a bar; bars take turns. */
  patterns: (number | null)[][];
  sections: Section[];
}

/** The notes of a chord from low to high, as the lute has them under the fingers. */
const CHORDS: Record<string, string[]> = {
  Dm: ["D3", "A3", "D4", "F4", "A4"],
  F: ["F3", "C4", "F4", "A4", "C5"],
  C: ["C3", "G3", "C4", "E4", "G4"],
  G: ["G2", "D3", "G3", "B3", "D4"],
  Am: ["A2", "E3", "A3", "C4", "E4"],
  Em: ["E3", "B3", "E4", "G4", "B4"],
  D: ["D3", "A3", "D4", "F#4", "A4"],
  A: ["A2", "E3", "A3", "C#4", "E4"],
  Bm: ["B2", "F#3", "B3", "D4", "F#4"],
  "F#m": ["F#2", "C#3", "F#3", "A3", "C#4"],
  Gm: ["G2", "D3", "G3", "Bb3", "D4"],
  Bb: ["Bb2", "F3", "Bb3", "D4", "F4"],
  Eb: ["Eb3", "Bb3", "Eb4", "G4", "Bb4"],
  Cm: ["C3", "G3", "C4", "Eb4", "G4"],
  Ab: ["Ab2", "Eb3", "Ab3", "C4", "Eb4"],
  Fm: ["F2", "C3", "F3", "Ab3", "C4"],
};

// The town: a slow dance in three, in the old Dorian mode on D.
const TOWN_A: Section = {
  chords: "Dm Dm C C Dm F C Dm",
  melody: "D5:2 E5:1 | F5:1.5 E5:.5 D5:1 | E5:2 C5:1 | G4:3 | A4:1 D5:1 E5:1 | F5:2 A5:1 | G5:1.5 F5:.5 E5:1 | D5:3",
};
const TOWN_A2: Section = {
  chords: "Dm Dm C C Dm Am G Dm",
  melody: "D5:2 E5:1 | F5:1 G5:1 A5:1 | G5:2 E5:1 | C5:3 | F5:1.5 E5:.5 D5:1 | A4:2 C5:1 | B4:2 C5:1 | D5:3",
};
const TOWN_B: Section = {
  chords: "F F C C G G Am Am",
  melody: "A5:2 G5:1 | F5:1 G5:1 A5:1 | G5:2 E5:1 | C5:3 | B4:1 C5:1 D5:1 | G5:2 D5:1 | E5:1.5 D5:.5 C5:1 | A4:3",
};
const TOWN_LUTE: Section = { chords: "Dm C Dm Am F C G Dm" };

// Frelyord: slower, lonelier and lower, in the Aeolian mode on A.
const WILD_A: Section = {
  chords: "Am F C G Am Dm Em Am",
  melody: "E5:3 D5:1 | C5:4 | E5:2 G5:2 | D5:4 | C5:3 B4:1 | A4:2 D5:2 | B4:4 | A4:4",
};
const WILD_B: Section = {
  chords: "Am G F Em F G Am Am",
  melody: "A5:3 G5:1 | G5:2 D5:2 | F5:2 C5:2 | E5:4 | A4:2 C5:2 | B4:2 D5:2 | C5:3 B4:1 | A4:4",
};
const WILD_LUTE: Section = { chords: "Am Em F C Dm Am Em Am" };

// Eldergrove: flowing and a little mysterious, six quick beats in a bar, in the Dorian mode on E.
const FOREST_A: Section = {
  chords: "Em Em D A Em G D Em",
  melody: "E5:3 F#5:1 G5:2 | F#5:2 E5:1 B4:3 | D5:3 E5:1 F#5:2 | E5:2 C#5:1 A4:3 | B4:2 E5:1 F#5:3 | G5:3 F#5:1 D5:2 | F#5:2 E5:1 D5:3 | E5:6",
};
const FOREST_B: Section = {
  chords: "A A Em Em Bm D A Em",
  melody: "C#5:3 E5:3 | A5:2 G5:1 E5:3 | G5:3 F#5:1 E5:2 | B4:6 | D5:3 F#5:3 | A5:3 F#5:1 D5:2 | C#5:2 B4:1 C#5:3 | E5:6",
};
const FOREST_LUTE: Section = { chords: "Em D A Em G D Bm Em" };

// The Driftmoor Coast: a lament that sways like the sea, in the Aeolian mode on G.
const COAST_A: Section = {
  chords: "Gm Gm F Bb Eb Bb F Gm",
  melody: "G4:2 Bb4:1 | D5:3 | C5:1.5 Bb4:.5 A4:1 | Bb4:2 F4:1 | G4:1 Bb4:1 Eb5:1 | D5:2 Bb4:1 | C5:1 A4:1 F4:1 | G4:3",
};
const COAST_B: Section = {
  chords: "Bb F Gm Dm Eb Bb F Gm",
  melody: "F5:2 D5:1 | C5:2 F5:1 | D5:1.5 C5:.5 Bb4:1 | A4:3 | G4:1 Bb4:1 Eb5:1 | F5:2 D5:1 | C5:1.5 Bb4:.5 A4:1 | G4:3",
};
const COAST_LUTE: Section = { chords: "Gm Dm Eb Bb Cm Gm F Gm" };

// Stonecrown: a firm, dark march, in the Aeolian mode on C.
const ROCK_A: Section = {
  chords: "Cm Cm Bb Cm Ab Eb Bb Cm",
  melody: "C5:2 G4:1 C5:1 | Eb5:1.5 D5:.5 C5:2 | D5:2 Bb4:1 F4:1 | G4:4 | Ab4:1 C5:1 Eb5:2 | G5:2 F5:1 Eb5:1 | D5:1.5 C5:.5 Bb4:2 | C5:4",
};
const ROCK_B: Section = {
  chords: "Ab Bb Cm Gm Ab Eb Bb Cm",
  melody: "Eb5:2 C5:2 | F5:2 D5:2 | G5:3 F5:1 | D5:4 | C5:1 Eb5:1 Ab5:2 | G5:2 Eb5:2 | F5:1 D5:1 Bb4:2 | C5:4",
};
const ROCK_LUTE: Section = { chords: "Cm Gm Ab Eb Fm Cm Bb Cm" };

// Frostpeak: very slow and empty, with long high notes over a few plucked strings, in the Aeolian mode on B.
const SNOW_A: Section = {
  chords: "Bm Bm G D A A F#m Bm",
  melody: "F#5:4 | D5:2 C#5:2 | B4:4 | A4:2 D5:2 | E5:4 | C#5:4 | A4:2 C#5:2 | B4:4",
};
const SNOW_B: Section = {
  chords: "D A Bm F#m G D Em Bm",
  melody: "A5:4 | E5:2 C#5:2 | D5:3 B4:1 | C#5:4 | B4:2 D5:2 | F#5:4 | G5:2 E5:2 | F#5:4",
};
const SNOW_LUTE: Section = { chords: "Bm F#m G D Em Bm A Bm" };

export const TUNES = {
  town: {
    beats: 3,
    beat: 0.72,
    drone: ["D3", "A3"],
    patterns: [
      [0, 1, 2, 3, 2, 1],
      [0, 2, 3, 4, 3, 2],
    ],
    sections: [{ chords: "Dm C Dm Dm" }, TOWN_A, TOWN_A2, TOWN_B, TOWN_A2, TOWN_LUTE, TOWN_B, TOWN_A, { chords: "Dm Am C Dm" }],
  },
  frelyord: {
    beats: 4,
    beat: 0.95,
    drone: ["A2", "E3"],
    patterns: [
      [0, 1, 2, 3, 4, 3, 2, 1],
      [0, null, 2, 3, null, 3, 2, null],
    ],
    sections: [{ chords: "Am Em Am Am" }, WILD_A, WILD_LUTE, WILD_B, WILD_A, WILD_LUTE],
  },
  eldergrove: {
    beats: 6,
    beat: 0.45,
    drone: ["E3", "B3"],
    patterns: [
      [0, 2, 3, 4, 3, 2],
      [0, 1, 3, 2, 4, 3],
    ],
    sections: [{ chords: "Em D A Em" }, FOREST_A, FOREST_B, FOREST_LUTE, FOREST_A, FOREST_B, FOREST_LUTE],
  },
  driftmoor: {
    beats: 3,
    beat: 0.95,
    drone: ["G2", "D3"],
    patterns: [
      [0, 1, 2, 4, 3, 2],
      [0, null, 2, 3, 2, null],
    ],
    sections: [{ chords: "Gm F Eb Gm" }, COAST_A, COAST_LUTE, COAST_B, COAST_A, COAST_B, COAST_LUTE],
  },
  stonecrown: {
    beats: 4,
    beat: 0.68,
    drone: ["C3", "G3"],
    patterns: [
      [0, null, 1, 0, 2, null, 1, null],
      [0, 1, 2, null, 0, 1, 3, 1],
    ],
    sections: [{ chords: "Cm Cm Bb Cm" }, ROCK_A, ROCK_B, ROCK_LUTE, ROCK_A, ROCK_B, ROCK_LUTE],
  },
  frostpeak: {
    beats: 4,
    beat: 1.15,
    drone: ["B2", "F#3"],
    patterns: [
      [0, null, 2, null, 4, null, 3, null],
      [0, null, 3, null, null, 4, null, null],
    ],
    sections: [{ chords: "Bm G D Bm" }, SNOW_A, SNOW_LUTE, SNOW_B, SNOW_LUTE],
  },
} satisfies Record<string, Tune>;
export type TuneId = keyof typeof TUNES;

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The frequency (Hz) of a note like "A4" (440), "F#4" or "Bb3". */
export function noteFrequency(note: string): number {
  const [, letter, accidental, octaveText] = /^([A-G])([#b]?)(\d)$/.exec(note) ?? [];
  if (letter === undefined) throw new Error(`unknown note: ${note}`);
  const semitone = SEMITONES[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
  const octave = Number(octaveText);
  return 440 * 2 ** ((semitone - 9) / 12 + octave - 4);
}

/** The bars of a melody: the notes of each with their length in beats. */
export function parseMelody(melody: string): { note: string; beats: number }[][] {
  return melody.split("|").map((bar) =>
    bar
      .trim()
      .split(/\s+/)
      .map((text) => {
        const [note, beats] = text.split(":");
        return { note, beats: Number(beats) };
      }),
  );
}

/** Writes a tune out as notes, in the order they start, and how long it takes (seconds). */
export function tuneNotes(tune: Tune): { notes: Note[]; length: number } {
  const notes: Note[] = [];
  const barLength = tune.beats * tune.beat;
  let bar = 0;
  for (const section of tune.sections) {
    const chords = section.chords.split(" ");
    const melody = section.melody ? parseMelody(section.melody) : [];
    chords.forEach((chord, i) => {
      const start = bar * barLength;
      const pattern = tune.patterns[bar % tune.patterns.length];
      const step = barLength / pattern.length;
      pattern.forEach((string, k) => {
        if (string === null) return;
        // The first note of a bar is the bass: a little louder.
        notes.push({ at: start + k * step, duration: step * 4, freq: noteFrequency(CHORDS[chord][string]), instrument: "lute", volume: k === 0 ? 1 : 0.7 });
      });
      let at = start;
      for (const { note, beats } of melody[i] ?? []) {
        notes.push({ at, duration: beats * tune.beat * 0.94, freq: noteFrequency(note), instrument: "flute", volume: 1 });
        at += beats * tune.beat;
      }
      // The drone breathes: a new long tone every two bars, overlapping the one before.
      if (bar % 2 === 0) {
        for (const note of tune.drone) notes.push({ at: start, duration: barLength * 2.4, freq: noteFrequency(note), instrument: "drone", volume: 1 });
      }
      bar++;
    });
  }
  return { notes: notes.sort((a, b) => a.at - b.at), length: bar * barLength };
}

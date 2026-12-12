/**
 * The music (see Audio in docs/DESIGN.md): two calm medieval tunes, written down as chords and a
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
} satisfies Record<string, Tune>;
export type TuneId = keyof typeof TUNES;

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The frequency (Hz) of a note like "A4" (440). */
export function noteFrequency(note: string): number {
  const semitone = SEMITONES[note[0]];
  const octave = Number(note.slice(1));
  if (semitone === undefined || !Number.isInteger(octave)) throw new Error(`unknown note: ${note}`);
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

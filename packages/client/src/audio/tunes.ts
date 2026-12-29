/**
 * The music (see Audio in docs/DESIGN.md): calm medieval tunes, one for every biome, two for the battle with the sea and one for the Eldergrove Ancient, written down as chords and a
 * melody per bar. In the town a lute plays the chords note by note and a flute the melody, over a soft drone. Every
 * other place has instruments of its own.
 */

/** What can play a melody. */
export const LEADS = ["flute", "fiddle", "horn", "bells", "squeezebox", "reed", "panpipe", "choir"] as const;
export type Lead = (typeof LEADS)[number];
/** What can play the chords, note by note. The harp plays them an octave higher; the xylophone has bars of wood; the fiddle plays short strokes. */
export type Plucked = "lute" | "harp" | "xylophone" | "bells" | "fiddle";
/** What can hold the chords, a bar long. */
export type Held = "choir" | "squeezebox" | "fiddle" | "horn";
export type Instrument = Plucked | Lead | "drone" | "drum" | "deepDrum";

/** These sound an octave lower than their melody is written. */
const LOW: readonly Lead[] = ["horn", "choir"];

/** One note of a tune. Times are in seconds from the start of the tune. */
export interface Note {
  at: number;
  duration: number;
  freq: number;
  instrument: Instrument;
  /** How loud, around 1. */
  volume: number;
}

/** Some bars of a tune: a chord for every bar, and the melody ("D5:2 E5:1 | ...", with "-:1" for a rest), if there is one. */
export interface Section {
  chords: string;
  melody?: string;
  /** Who plays the melody: the flute if not given. */
  lead?: Lead;
  /** Who plays the chords note by note: as the tune says if not given. */
  plucked?: Plucked | "none";
  /** Who holds the chords under it: as the tune says if not given. */
  held?: Held | "none";
  /** The drum plays along. */
  drum?: boolean;
}

export interface Tune {
  /** Beats in a bar, and how long a beat takes (seconds). */
  beats: number;
  beat: number;
  /** The notes of the drone, all through the tune. */
  drone: string[];
  /** Which note of the chord the lute plays (0 is the lowest; null is a rest), evenly over a bar; bars take turns. */
  patterns: (number | null)[][];
  /** How hard the drum is hit (null is a rest), evenly over a bar, in sections with a drum. */
  drum?: (number | null)[];
  /** It is the deep drum instead of the ordinary one. */
  deep?: boolean;
  /** Who plays the chords note by note (the lute if not given), and who holds them (nobody if not given), in sections that do not say it. */
  plucked?: Plucked | "none";
  held?: Held;
  sections: Section[];
  /** Silence before it starts again (s), if it is not the usual one. */
  pause?: number;
}

/** The notes of a chord from low to high, as the lute has them under the fingers. */
export const CHORDS: Record<string, string[]> = {
  Dm: ["D3", "A3", "D4", "F4", "A4"],
  F: ["F3", "C4", "F4", "A4", "C5"],
  C: ["C3", "G3", "C4", "E4", "G4"],
  G: ["G2", "D3", "G3", "B3", "D4"],
  Am: ["A2", "E3", "A3", "C4", "E4"],
  Em: ["E3", "B3", "E4", "G4", "B4"],
  D: ["D3", "A3", "D4", "F#4", "A4"],
  A: ["A2", "E3", "A3", "C#4", "E4"],
  Bm: ["B2", "F#3", "B3", "D4", "F#4"],
  B: ["B2", "F#3", "B3", "D#4", "F#4"],
  "F#m": ["F#2", "C#3", "F#3", "A3", "C#4"],
  Gm: ["G2", "D3", "G3", "Bb3", "D4"],
  Bb: ["Bb2", "F3", "Bb3", "D4", "F4"],
  Eb: ["Eb3", "Bb3", "Eb4", "G4", "Bb4"],
  Cm: ["C3", "G3", "C4", "Eb4", "G4"],
  Ab: ["Ab2", "Eb3", "Ab3", "C4", "Eb4"],
  Fm: ["F2", "C3", "F3", "Ab3", "C4"],
  E: ["E3", "B3", "E4", "G#4", "B4"],
  Db: ["Db3", "Ab3", "Db4", "F4", "Ab4"],
  Bbm: ["Bb2", "F3", "Bb3", "Db4", "F4"],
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

// The Rocky Shore: a rough song of sailors, six quick beats in a bar that roll like a ship, in the Dorian mode on A.
const SHORE_A: Section = {
  chords: "Am G Am Em C G D Am",
  melody: "E5:2 E5:1 A5:2 G5:1 | D5:2 E5:1 D5:1 B4:2 | C5:2 D5:1 E5:2 C5:1 | B4:3 E4:3 | G5:2 G5:1 E5:2 C5:1 | D5:2 E5:1 D5:1 B4:2 | F#5:2 E5:1 D5:2 B4:1 | A4:6",
};
const SHORE_B: Section = {
  chords: "C G Am Em C G Em Am",
  melody: "G5:3 E5:2 G5:1 | B5:2 A5:1 G5:2 D5:1 | E5:2 A5:1 A5:2 B5:1 | G5:2 F#5:1 E5:3 | C5:2 E5:1 G5:2 E5:1 | D5:2 B4:1 G4:3 | B4:2 C5:1 D5:2 B4:1 | A4:6",
};
const SHORE_CHORDS: Section = { chords: "Am G D Am C Em G Am" };

// The Delta Marsh: low, slow and sultry, in the Aeolian mode on F.
const MARSH_A: Section = {
  chords: "Fm Fm Cm Fm Ab Eb Cm Fm",
  melody: "F4:3 G4:1 | Ab4:2.5 G4:.5 F4:1 | G4:2 Eb4:2 | F4:3 -:1 | C5:3 Bb4:1 | Bb4:2 G4:2 | G4:1.5 Ab4:.5 G4:1 Eb4:1 | F4:3 -:1",
};
const MARSH_B: Section = {
  chords: "Ab Eb Fm Cm Ab Eb Cm Fm",
  melody: "C5:2 Eb5:2 | Bb4:3 G4:1 | Ab4:1 C5:1 F5:2 | Eb5:3 -:1 | C5:1 Bb4:1 Ab4:2 | G4:3 Bb4:1 | G4:2 Eb4:1 G4:1 | F4:4",
};
const MARSH_CHORDS: Section = { chords: "Fm Cm Ab Fm Eb Ab Cm Fm" };

// The Great Plain: wide and at rest, with long notes over the grass, in major on G.
const PLAIN_A: Section = {
  chords: "G G C G Em C D G",
  melody: "D5:3 E5:1 | G5:4 | E5:2 C5:1 E5:1 | D5:3 -:1 | B4:1 D5:1 E5:2 | G5:2 E5:2 | D5:2 A4:2 | G4:3 -:1",
};
const PLAIN_B: Section = {
  chords: "Em C G D Em C D G",
  melody: "G5:2 B5:2 | G5:1 E5:3 | D5:1 G5:1 B5:2 | A5:3 -:1 | B5:2 G5:1 E5:1 | E5:1 G5:1 E5:1 C5:1 | D5:3 A4:1 | G4:4",
};
const PLAIN_CHORDS: Section = { chords: "G Em C G Am C D G" };

// The Fire Lands: threatening and restless, five beats in a bar, so it never comes to rest, in the Phrygian mode on A.
const FIRE_A: Section = {
  chords: "Am Bb Am Gm Am Bb Gm Am",
  melody: "A4:2 Bb4:1 A4:2 | D5:2 C5:1 Bb4:2 | A4:1 C5:1 E5:3 | D5:2 Bb4:1 G4:2 | C5:2 D5:1 E5:2 | F5:2 D5:1 Bb4:2 | Bb4:2 A4:1 G4:2 | A4:4 -:1",
};
const FIRE_B: Section = {
  chords: "F Gm Dm Am F Gm Bb Am",
  melody: "F5:2 E5:1 C5:2 | D5:2 Bb4:1 D5:2 | F5:1 E5:1 D5:3 | E5:3 C5:2 | A5:2 G5:1 F5:2 | G5:2 F5:1 D5:2 | F5:1 D5:1 Bb4:3 | A4:5",
};
const FIRE_CHORDS: Section = { chords: "Am Bb Am Gm Dm F Bb Am" };

// The Lava Lands: heavy and slow, the voices of a mountain, in the Phrygian mode on C.
const LAVA_A: Section = {
  chords: "Cm Cm Db Cm Ab Bbm Db Cm",
  melody: "G4:4 | C5:3 Db5:1 | F5:2 Db5:2 | C5:4 | Eb5:2 C5:2 | Db5:3 Bb4:1 | Ab4:2 Db5:2 | C5:4",
};
const LAVA_B: Section = {
  chords: "Ab Eb Fm Cm Db Ab Bbm Cm",
  melody: "C5:2 Eb5:2 | G5:3 Eb5:1 | F5:2 Ab5:2 | G5:4 | F5:3 Db5:1 | Eb5:2 C5:2 | Db5:2 F5:2 | C5:4",
};
const LAVA_CHORDS: Section = { chords: "Cm Db Cm Ab Fm Eb Db Cm" };

// The Shattered Isles: clear water between islands, in waves of six beats, in major on F.
const ISLES_A: Section = {
  chords: "F C Dm Bb F Gm C F",
  melody: "A5:3 G5:1 F5:2 | E5:3 G5:3 | F5:2 E5:1 D5:3 | D5:2 F5:1 Bb5:3 | A5:2 F5:1 C5:3 | D5:2 Bb4:1 D5:3 | E5:2 D5:1 C5:3 | F5:5 -:1",
};
const ISLES_B: Section = {
  chords: "Dm Bb F C Bb F C F",
  melody: "A5:2 F5:1 D5:3 | F5:2 D5:1 Bb4:3 | C5:2 F5:1 A5:3 | G5:3 E5:3 | D5:1 F5:1 Bb5:1 A5:3 | C5:2 F5:1 A5:3 | G5:3 E5:2 C5:1 | F5:5 -:1",
};
const ISLES_CHORDS: Section = { chords: "F Dm Bb C F Am Gm F" };

// Mistmire: calls in the mist, with much silence between them, in the Dorian mode on C.
const MIST_A: Section = {
  chords: "Cm Cm F Cm Eb Bb F Cm",
  melody: "G5:2 -:2 | Eb5:3 D5:1 | C5:2 -:2 | G4:4 | Bb4:2 G5:2 | F5:2 -:2 | A4:3 C5:1 | C5:2 -:2",
};
const MIST_B: Section = {
  chords: "Gm Eb F Cm Gm Eb Bb Cm",
  melody: "D5:4 | Eb5:4 | C5:4 | -:4 | Bb4:4 | G4:4 | F4:2 D5:2 | C5:4",
};
const MIST_CHORDS: Section = { chords: "Cm F Cm Gm Eb F Gm Cm" };

// The Thornwood: goblins that sneak from tree to tree: short steps, and then they stand still, in the Dorian mode on G.
const THORN_A: Section = {
  chords: "Gm Gm C Gm Gm F C Gm",
  melody: "G4:.5 A4:.5 Bb4:1 D5:1 Bb4:1 | D5:.5 E5:.5 D5:1 Bb4:1 -:1 | C5:.5 D5:.5 E5:1 G5:1 E5:1 | D5:2 -:2 | G5:.5 F5:.5 D5:1 Bb4:1 D5:1 | C5:.5 Bb4:.5 A4:1 F4:1 -:1 | G4:1 C5:1 E5:1 C5:1 | G4:2 -:2",
};
const THORN_B: Section = {
  chords: "Bb F Gm Dm Bb C Dm Gm",
  melody: "F5:1 D5:.5 F5:.5 Bb5:1 -:1 | A5:1 F5:.5 A5:.5 C5:1 -:1 | Bb5:.5 A5:.5 G5:1 D5:1 Bb4:1 | A4:2 -:2 | D5:1 Bb4:.5 D5:.5 F5:1 D5:1 | E5:1 C5:.5 E5:.5 G5:1 E5:1 | F5:1 E5:.5 D5:.5 A4:1 D5:1 | G4:2 -:2",
};
const THORN_CHORDS: Section = { chords: "Gm C Gm Dm Bb F C Gm" };

// The Cinderfields: running over burning ground, in the Aeolian mode on F sharp.
const CINDER_A: Section = {
  chords: "F#m F#m D E F#m Bm E F#m",
  melody: "F#5:.5 F#5:.5 A5:1 G#5:1 F#5:1 | C#5:.5 C#5:.5 F#5:1 E5:1 C#5:1 | D5:1 F#5:1 A5:1 F#5:1 | G#5:1.5 F#5:.5 E5:2 | A5:.5 G#5:.5 F#5:1 C#5:1 F#5:1 | D5:.5 E5:.5 F#5:1 D5:1 B4:1 | E5:1 G#5:.5 F#5:.5 E5:1 B4:1 | F#5:3 -:1",
};
const CINDER_B: Section = {
  chords: "A E D F#m Bm A E F#m",
  melody: "C#5:1 E5:1 A5:2 | B5:1 A5:.5 G#5:.5 E5:2 | F#5:1 A5:1 D5:2 | C#5:3 F#5:1 | D5:.5 F#5:.5 B5:1 A5:1 F#5:1 | E5:.5 C#5:.5 A5:1 E5:2 | G#5:1 F#5:.5 E5:.5 B4:2 | F#5:4",
};
const CINDER_CHORDS: Section = { chords: "F#m D E F#m Bm D E F#m" };

// The Ashen Peaks: mountains that burned out long ago, a slow dance for nobody, in the Aeolian mode on B flat.
const ASHEN_A: Section = {
  chords: "Bbm Fm Ab Bbm Db Ab Fm Bbm",
  melody: "Bb4:2 Db5:1 | C5:3 | Eb5:2 C5:1 | Db5:3 | F5:2 Db5:1 | Eb5:2 C5:1 | Ab4:2 C5:1 | Bb4:3",
};
const ASHEN_B: Section = {
  chords: "Db Ab Bbm Fm Db Ab Fm Bbm",
  melody: "Ab5:3 | Eb5:2 C5:1 | Db5:2 F5:1 | C5:3 | F5:3 | Ab5:2 Eb5:1 | C5:2 Ab4:1 | Bb4:3",
};
const ASHEN_CHORDS: Section = { chords: "Bbm Db Ab Fm Bbm Ab Fm Bbm" };

// Giant's Reach: the heavy steps of a giant, who means no harm, in the Mixolydian mode on C.
const GIANT_A: Section = {
  chords: "C C Bb C F Bb Gm C",
  melody: "C5:2 G4:2 | E5:1.5 D5:.5 C5:2 | D5:2 Bb4:2 | C5:4 | F5:2 C5:2 | D5:1.5 C5:.5 Bb4:2 | G4:2 D5:2 | C5:4",
};
const GIANT_B: Section = {
  chords: "F C Bb F Gm Bb F C",
  melody: "A4:1 C5:1 F5:2 | E5:2 G5:2 | F5:2 D5:2 | C5:4 | Bb4:1 D5:1 G5:2 | F5:2 D5:2 | A4:2 C5:2 | G4:2 C5:2",
};
const GIANT_CHORDS: Section = { chords: "C Bb F C Gm F Bb C" };

// The Rimefrost: alone on the ice, with a fiddle as high as the wind, in the Aeolian mode on E.
const RIME_A: Section = {
  chords: "Em C G D Em Am Bm Em",
  melody: "B5:4 | G5:3 E5:1 | D5:2 B5:2 | A5:3 -:1 | G5:2 B5:2 | A5:3 E5:1 | F#5:2 D5:2 | E5:3 -:1",
};
const RIME_B: Section = {
  chords: "C G Am Em C D Bm Em",
  melody: "E5:2 G5:2 | B5:4 | A5:2 C5:2 | B4:4 | G5:4 | F#5:2 A5:2 | B5:2 F#5:2 | G5:2 E5:2",
};
const RIME_CHORDS: Section = { chords: "Em Bm C G Am Em D Em" };

// The sea attacks the village: slow and threatening, a drum, a horn far away and the bells of a drowned church, on D with a low second.
const SEA_A: Section = {
  chords: "Dm Dm Eb Dm Gm Dm Eb A",
  melody: "D5:3 Eb5:1 | D5:4 | G4:2 Bb4:2 | A4:4 | Bb4:3 A4:1 | F5:2 D5:2 | Eb5:3 D5:1 | C#5:4",
};
const SEA_B: Section = {
  chords: "Bb Gm Eb Dm Bb Gm A A",
  melody: "F5:2 D5:2 | Bb4:4 | G4:2 Eb5:2 | D5:4 | F5:3 D5:1 | G5:2 Bb4:2 | E5:2 C#5:2 | A4:4",
};
const SEA_LUTE: Section = { chords: "Dm Eb Dm Dm Gm Eb A A" };

// The Tide Warden: the same notes, but fast and loud, with a drum that does not stop.
const WARDEN_A: Section = {
  chords: "Dm Dm Eb Dm Bb Gm A Dm",
  melody: "D5:1.5 D5:.5 F5:1 E5:1 | D5:3 A4:1 | Eb5:1.5 Eb5:.5 G5:1 F5:1 | D5:4 | Bb5:2 A5:1 G5:1 | G5:1.5 F5:.5 D5:2 | C#5:1 E5:1 A5:2 | D5:4",
};
const WARDEN_B: Section = {
  chords: "Bb C Dm Dm Gm Eb A A",
  melody: "D5:.5 F5:.5 Bb5:1 A5:1 F5:1 | E5:.5 G5:.5 C5:1 E5:1 G5:1 | F5:1 E5:.5 D5:.5 A5:2 | A4:4 | G5:1 F5:.5 Eb5:.5 D5:1 Bb4:1 | Eb5:1.5 D5:.5 Bb4:2 | C#5:1 E5:1 G5:1 E5:1 | A5:4",
};
const WARDEN_C: Section = {
  chords: "Dm F Gm Bb Eb Gm A Dm",
  melody: "A4:1 D5:1 F5:2 | A5:1.5 G5:.5 F5:2 | Bb5:1 A5:1 G5:2 | F5:1 D5:1 Bb4:2 | G5:1.5 F5:.5 Eb5:2 | D5:1 Eb5:1 G5:2 | E5:1 C#5:1 A4:2 | D5:4",
};
const WARDEN_LUTE: Section = { chords: "Dm Dm Eb Dm Gm Dm A A" };

// The Eldergrove Ancient: the tune of its forest woken up in anger. It begins with the same notes, but on heavy drums, and darker: a low second and a sharp seventh.
const ANCIENT_A: Section = {
  chords: "Em Em C B Em Am F B",
  melody: "E5:3 F#5:1 G5:2 | F#5:2 E5:1 B4:3 | C5:2 E5:1 G5:3 | F#5:2 D#5:1 B4:3 | E5:2 G5:1 B5:3 | A5:2 G5:1 E5:3 | F5:3 E5:1 C5:2 | B4:6",
};
const ANCIENT_B: Section = {
  chords: "C D Em Em Am Em F B",
  melody: "G5:3 E5:1 G5:2 | A5:3 F#5:1 D5:2 | B5:2 A5:1 G5:3 | E5:6 | C5:1 E5:1 A5:1 G5:3 | B4:1 E5:1 G5:1 F#5:3 | F5:2 E5:1 C5:3 | D#5:3 F#5:3",
};
const ANCIENT_LUTE: Section = { chords: "Em Em F Em C Am B B" };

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
    // The fiddle answers the flute.
    sections: [{ chords: "Am Em Am Am" }, WILD_A, WILD_LUTE, { ...WILD_B, lead: "fiddle" }, WILD_A, WILD_LUTE],
  },
  eldergrove: {
    beats: 6,
    beat: 0.45,
    drone: ["E3", "B3"],
    patterns: [
      [0, 2, 3, 4, 3, 2],
      [0, 1, 3, 2, 4, 3],
    ],
    // A harp takes over from the lute now and then.
    sections: [
      { chords: "Em D A Em" },
      FOREST_A,
      { ...FOREST_B, plucked: "harp" },
      FOREST_LUTE,
      { ...FOREST_A, lead: "fiddle" },
      FOREST_B,
      { ...FOREST_LUTE, plucked: "harp" },
    ],
  },
  driftmoor: {
    beats: 3,
    beat: 0.95,
    drone: ["G2", "D3"],
    patterns: [
      [0, 1, 2, 4, 3, 2],
      [0, null, 2, 3, 2, null],
    ],
    // The fiddle of a sailor, with the flute in between.
    sections: [
      { chords: "Gm F Eb Gm" },
      { ...COAST_A, lead: "fiddle" },
      COAST_LUTE,
      COAST_B,
      { ...COAST_A, lead: "fiddle" },
      { ...COAST_B, lead: "fiddle" },
      COAST_LUTE,
    ],
  },
  stonecrown: {
    beats: 4,
    beat: 0.68,
    drone: ["C3", "G3"],
    patterns: [
      [0, null, 1, 0, 2, null, 1, null],
      [0, 1, 2, null, 0, 1, 3, 1],
    ],
    drum: [1, null, 0.45, null, 0.75, null, 0.45, 0.35],
    // A horn over the drum of a march; once the flute, without the drum.
    sections: [
      { chords: "Cm Cm Bb Cm", drum: true },
      { ...ROCK_A, lead: "horn", drum: true },
      { ...ROCK_B, lead: "horn", drum: true },
      ROCK_LUTE,
      ROCK_A,
      { ...ROCK_B, lead: "horn", drum: true },
      { ...ROCK_LUTE, drum: true },
    ],
  },
  frostpeak: {
    beats: 4,
    beat: 1.15,
    drone: ["B2", "F#3"],
    patterns: [
      [0, null, 2, null, 4, null, 3, null],
      [0, null, 3, null, null, 4, null, null],
    ],
    // Bells like ice, and a lonely flute.
    sections: [{ chords: "Bm G D Bm" }, { ...SNOW_A, lead: "bells" }, SNOW_LUTE, SNOW_B, { ...SNOW_LUTE, plucked: "harp" }],
  },
  rockyShore: {
    beats: 6,
    beat: 0.42,
    drone: ["A2", "E3"],
    plucked: "none",
    held: "squeezebox",
    patterns: [
      [0, null, 2, 3, 2, 1],
      [0, 2, 3, 1, 3, 2],
    ],
    drum: [1, null, 0.35, 0.7, null, 0.45],
    // The squeezebox of a crew that stamps along, also under the fiddle that answers.
    sections: [
      { chords: "Am G Em Am" },
      { ...SHORE_A, lead: "squeezebox", drum: true },
      { ...SHORE_B, lead: "squeezebox", drum: true },
      SHORE_CHORDS,
      { ...SHORE_A, lead: "fiddle" },
      { ...SHORE_B, lead: "fiddle", drum: true },
      { ...SHORE_CHORDS, drum: true },
      { ...SHORE_A, lead: "squeezebox", drum: true },
    ],
  },
  deltaMarsh: {
    beats: 4,
    beat: 0.88,
    drone: ["F2", "C3"],
    plucked: "xylophone",
    patterns: [
      [0, null, 2, null, 3, 1, null, 2],
      [0, 1, null, 3, null, 2, 4, null],
    ],
    // A low reed over drops of wood.
    sections: [
      { chords: "Fm Cm Fm Fm" },
      { ...MARSH_A, lead: "reed" },
      MARSH_CHORDS,
      { ...MARSH_B, lead: "reed" },
      { ...MARSH_A, lead: "reed" },
      MARSH_CHORDS,
    ],
  },
  greatPlain: {
    beats: 4,
    beat: 0.85,
    drone: ["G2", "D3"],
    plucked: "none",
    held: "fiddle",
    patterns: [
      [0, 1, 2, 3, 4, 3, 2, null],
      [0, null, 2, 4, 3, null, 2, 1],
    ],
    // Pan pipes in the wind, over long strokes of fiddles like the grass; once a flute, over a harp.
    sections: [
      { chords: "G C D G" },
      { ...PLAIN_A, lead: "panpipe" },
      PLAIN_CHORDS,
      { ...PLAIN_B, lead: "panpipe" },
      { ...PLAIN_A, plucked: "harp", held: "none" },
      PLAIN_CHORDS,
    ],
  },
  fireLands: {
    beats: 5,
    beat: 0.54,
    drone: ["A2", "E3"],
    plucked: "xylophone",
    patterns: [
      [0, 0, 1, 0, 2, 0, 3, 2, 1, 2],
      [0, null, 1, 0, 2, 1, 3, null, 2, 1],
    ],
    drum: [1, null, null, 0.4, 0.4, null, 0.8, null, 0.5, 0.35],
    deep: true,
    // A reed above the deep drum and bars of wood; the fiddle flares up in between.
    sections: [
      { chords: "Am Bb Gm Am", drum: true },
      { ...FIRE_A, lead: "reed", drum: true },
      { ...FIRE_B, lead: "fiddle", drum: true },
      FIRE_CHORDS,
      { ...FIRE_A, lead: "reed", drum: true },
      { ...FIRE_B, lead: "reed", drum: true },
      { ...FIRE_CHORDS, drum: true },
    ],
  },
  lavaLands: {
    beats: 4,
    beat: 0.98,
    drone: ["G2", "C3"],
    plucked: "none",
    held: "choir",
    patterns: [
      [0, null, null, 1, 2, null, 1, null],
      [0, null, 1, null, 3, null, 2, null],
    ],
    drum: [1.1, null, null, null, 0.6, null, null, 0.4],
    deep: true,
    // Voices from the deep, and a horn.
    sections: [
      { chords: "Cm Db Bbm Cm", drum: true },
      { ...LAVA_A, lead: "choir", held: "horn", drum: true },
      { ...LAVA_B, lead: "horn", drum: true },
      LAVA_CHORDS,
      { ...LAVA_A, lead: "choir" },
      { ...LAVA_B, lead: "choir", drum: true },
    ],
  },
  shatteredIsles: {
    beats: 6,
    beat: 0.5,
    drone: ["F2", "C3"],
    plucked: "harp",
    patterns: [
      [0, 1, 2, 3, 2, 1],
      [0, 2, 3, 1, 3, 2],
    ],
    // A harp like waves, pan pipes and small bells.
    sections: [
      { chords: "F Bb C F" },
      { ...ISLES_A, lead: "panpipe" },
      { ...ISLES_CHORDS, plucked: "bells" },
      { ...ISLES_B, lead: "bells" },
      { ...ISLES_A, lead: "panpipe" },
      ISLES_CHORDS,
    ],
  },
  mistmire: {
    beats: 4,
    beat: 1.1,
    drone: ["G2", "C3"],
    plucked: "none",
    held: "choir",
    patterns: [
      [0, null, null, 2, null, null, 4, null],
      [null, null, 1, null, 3, null, null, null],
    ],
    // Pan pipes that call over voices far away, which answer.
    sections: [{ chords: "Cm F Gm Cm" }, { ...MIST_A, lead: "panpipe" }, MIST_CHORDS, { ...MIST_B, lead: "choir" }, { ...MIST_A, lead: "panpipe" }],
  },
  thornwood: {
    beats: 4,
    beat: 0.5,
    drone: ["G2", "D3"],
    plucked: "xylophone",
    patterns: [
      [0, null, 2, null, 1, null, 3, 2],
      [0, 2, null, 3, 1, null, 2, null],
    ],
    // Wood on wood, and a fiddle that sneaks along with a flute.
    sections: [
      { chords: "Gm C Dm Gm" },
      { ...THORN_A, lead: "fiddle" },
      THORN_B,
      { ...THORN_CHORDS, plucked: "lute" },
      THORN_A,
      { ...THORN_B, lead: "fiddle" },
      THORN_CHORDS,
      { ...THORN_A, lead: "fiddle" },
      THORN_CHORDS,
    ],
  },
  cinderfields: {
    beats: 4,
    beat: 0.44,
    drone: ["F#2", "C#3"],
    plucked: "fiddle",
    patterns: [
      [0, 0, 2, 0, 3, 0, 2, 1],
      [0, 1, 2, 0, 3, 2, 4, 2],
    ],
    drum: [1, null, 0.4, 0.55, null, 0.4, 0.8, null],
    deep: true,
    // A fiddle runs over the short strokes of others, the drum is right behind it.
    sections: [
      { chords: "F#m D E F#m", drum: true },
      { ...CINDER_A, lead: "fiddle", drum: true },
      { ...CINDER_B, lead: "fiddle", drum: true },
      { ...CINDER_CHORDS, drum: true },
      CINDER_A,
      { ...CINDER_B, lead: "fiddle", drum: true },
      CINDER_CHORDS,
      { ...CINDER_B, drum: true },
      { ...CINDER_A, lead: "fiddle", drum: true },
    ],
  },
  ashenPeaks: {
    beats: 3,
    beat: 1.2,
    drone: ["Bb2", "F3"],
    plucked: "bells",
    patterns: [
      [0, null, 2, null, 3, null],
      [0, null, 1, 3, null, 2],
    ],
    // Voices, and bells like the last sparks.
    sections: [{ chords: "Bbm Ab Fm Bbm" }, { ...ASHEN_A, lead: "choir" }, ASHEN_CHORDS, { ...ASHEN_B, lead: "bells", plucked: "none", held: "choir" }, { ...ASHEN_A, lead: "choir" }, ASHEN_CHORDS],
  },
  giantsReach: {
    beats: 4,
    beat: 0.85,
    drone: ["G2", "C3"],
    plucked: "none",
    held: "horn",
    patterns: [
      [0, null, 1, 2, 0, null, 3, null],
      [0, null, 2, null, 0, 1, 2, null],
    ],
    drum: [1.2, null, null, null, 1, null, null, null],
    deep: true,
    // A step on every other beat, under a horn; once he sits down, with a flute.
    sections: [
      { chords: "C Bb F C", drum: true },
      { ...GIANT_A, lead: "horn", drum: true },
      { ...GIANT_B, lead: "horn", drum: true },
      { ...GIANT_CHORDS, plucked: "lute", held: "none" },
      GIANT_B,
      { ...GIANT_A, lead: "horn", drum: true },
    ],
  },
  rimefrost: {
    beats: 4,
    beat: 1.2,
    drone: ["E3", "B3"],
    plucked: "bells",
    patterns: [
      [0, null, null, 3, null, null, 4, null],
      [0, null, 2, null, null, 3, null, null],
    ],
    // A high fiddle, and bells of ice.
    sections: [{ chords: "Em C D Em" }, { ...RIME_A, lead: "fiddle" }, RIME_CHORDS, { ...RIME_B, lead: "bells", plucked: "none", held: "fiddle" }, { ...RIME_A, lead: "fiddle" }],
  },
  seaAttack: {
    beats: 4,
    beat: 0.6,
    drone: ["A2", "D3"],
    patterns: [
      [0, null, null, 0, 1, null, null, null],
      [0, null, 2, null, 1, null, 0, null],
    ],
    drum: [1, null, null, 0.5, 0.8, null, null, null],
    sections: [
      { ...SEA_A, lead: "horn", drum: true },
      { ...SEA_B, lead: "bells", drum: true },
      { ...SEA_LUTE, drum: true },
      { ...SEA_A, lead: "horn", drum: true },
      { ...SEA_B, lead: "fiddle", drum: true },
    ],
    pause: 0,
  },
  tideWarden: {
    beats: 4,
    beat: 0.4,
    drone: ["A2", "D3"],
    patterns: [
      [0, 0, 1, 0, 2, 0, 1, 3],
      [0, 0, 2, 1, 3, 2, 1, 0],
    ],
    drum: [1.2, 0.4, 0.6, 0.4, 1.1, 0.4, 0.7, 0.7],
    // Bells toll, then the horn and the fiddle take turns.
    sections: [
      { chords: "Dm Dm Eb A", melody: "D4:4 | D4:4 | Eb4:4 | A4:4", lead: "bells", drum: true },
      { ...WARDEN_A, lead: "horn", drum: true },
      { ...WARDEN_B, lead: "fiddle", drum: true },
      { ...WARDEN_LUTE, drum: true },
      { ...WARDEN_A, lead: "fiddle", drum: true },
      { ...WARDEN_C, lead: "horn", drum: true },
      { ...WARDEN_B, lead: "horn", drum: true },
      { ...WARDEN_C, lead: "fiddle", drum: true },
    ],
    pause: 0,
  },
  ancient: {
    beats: 6,
    beat: 0.42,
    drone: ["E2", "B2"],
    patterns: [
      [0, 1, 2, 0, 1, 2, 0, 1, 3, 2, 1, 2],
      [0, 0, 1, 0, 2, 1, 0, 3, 2, 1, 2, 1],
    ],
    // Heavy steps, with roots that creak in between.
    drum: [1.2, null, 0.4, 0.5, null, 0.4, 1, null, 0.4, 0.6, 0.5, 0.6],
    // It wakes up under bells; then the horn and the fiddle take turns, once over the harp of the forest.
    sections: [
      { chords: "Em Em F B", melody: "E4:6 | E4:6 | F4:6 | B4:6", lead: "bells", drum: true },
      { ...ANCIENT_A, lead: "horn", drum: true },
      { ...ANCIENT_B, lead: "fiddle", plucked: "harp", drum: true },
      { ...ANCIENT_LUTE, drum: true },
      { ...ANCIENT_A, lead: "fiddle", drum: true },
      { ...ANCIENT_B, lead: "horn", drum: true },
    ],
    pause: 0,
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

/** How loud the chords are, next to the melody. */
const PLUCKED_VOLUME: Record<Plucked, number> = { lute: 1, harp: 1, xylophone: 1, bells: 0.5, fiddle: 0.6 };
const HELD_VOLUME: Record<Held, number> = { choir: 0.4, squeezebox: 0.4, fiddle: 0.4, horn: 0.35 };
/** The notes of a chord that are held. */
const HELD_STRINGS = [0, 2, 3];

/** The tone of the drums (Hz); the deep one falls to below it. */
const DRUM_FREQ = 82;

/** Writes a tune out as notes, in the order they start, and how long it takes (seconds). */
export function tuneNotes(tune: Tune): { notes: Note[]; length: number } {
  const notes: Note[] = [];
  const barLength = tune.beats * tune.beat;
  let bar = 0;
  for (const section of tune.sections) {
    const chords = section.chords.split(" ");
    const melody = section.melody ? parseMelody(section.melody) : [];
    const { lead = "flute", plucked = tune.plucked ?? "lute", held = tune.held ?? "none" } = section;
    chords.forEach((chord, i) => {
      const start = bar * barLength;
      const pattern = tune.patterns[bar % tune.patterns.length];
      const step = barLength / pattern.length;
      pattern.forEach((string, k) => {
        if (string === null || plucked === "none") return;
        // The first note of a bar is the bass: a little louder.
        notes.push({ at: start + k * step, duration: step * (plucked === "fiddle" ? 1 : 4), freq: noteFrequency(CHORDS[chord][string]) * (plucked === "harp" ? 2 : 1), instrument: plucked, volume: (k === 0 ? 1 : 0.7) * PLUCKED_VOLUME[plucked] });
      });
      if (held !== "none") {
        for (const string of HELD_STRINGS) notes.push({ at: start, duration: barLength, freq: noteFrequency(CHORDS[chord][string]), instrument: held, volume: HELD_VOLUME[held] });
      }
      let at = start;
      for (const { note, beats } of melody[i] ?? []) {
        if (note !== "-") notes.push({ at, duration: beats * tune.beat * 0.94, freq: noteFrequency(note) * (LOW.includes(lead) ? 0.5 : 1), instrument: lead, volume: 1 });
        at += beats * tune.beat;
      }
      if (section.drum && tune.drum) {
        const hits = tune.drum;
        const hit = barLength / hits.length;
        hits.forEach((volume, k) => {
          if (volume !== null) notes.push({ at: start + k * hit, duration: hit, freq: DRUM_FREQ, instrument: tune.deep ? "deepDrum" : "drum", volume });
        });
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

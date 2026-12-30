import { SOUNDS, type SoundId } from "../../../packages/client/src/audio/sounds";
import type { SoundOut } from "../../../packages/client/src/audio/synth";
import { clickAt } from "../shorts/endTimes";
import { AT, END, SHORT_SECONDS } from "./timing";

/** What is heard under the voice of the short about The Stopped Hour: the sounds of the game, and a clock with music on its beat. */

export const SECONDS = SHORT_SECONDS;
export const VOICE = "hour-short.wav";
export type Cue = readonly [at: number, sound: (o: SoundOut) => void, gain: number];

const game = (at: number, id: SoundId, gain = 1): Cue => [at, SOUNDS[id], gain];
const every = (from: number, to: number, step: number, cue: (at: number, i: number) => Cue): Cue[] =>
  Array.from({ length: Math.max(0, Math.ceil((to - from) / step - 1e-6)) }, (_, i) => cue(from + i * step, i));

/** The time stops: everything is sucked away, and a crack of ice. */
const stops = (at: number): Cue[] => [
  [at, (o) => { o.tone({ freq: 420, freqEnd: 38, duration: 0.7, volume: 0.6 }); o.noise({ duration: 0.5, volume: 0.3, filter: "lowpass", freq: 4000, freqEnd: 120 }); }, 1],
  game(at + 0.03, "freeze", 0.9), game(at + 0.1, "spellIce", 0.8),
];
/** It runs back: a sound that swells instead of fading out. */
const back = (at: number, seconds: number): Cue => [at, (o) => {
  o.noise({ duration: seconds, volume: 0.32, filter: "bandpass", freq: 3200, freqEnd: 350, attack: seconds * 0.85 });
  o.tone({ freq: 90, freqEnd: 520, duration: seconds, volume: 0.22, wave: "triangle", attack: seconds * 0.85 });
}, 1];
const boom = (at: number, gain = 1): Cue => [at, (o) => {
  o.tone({ freq: 130, freqEnd: 34, duration: 0.8, volume: 0.9 });
  o.noise({ duration: 0.45, volume: 0.5, filter: "lowpass", freq: 1800, freqEnd: 120 });
}, gain];
const rises = (at: number, seconds: number, gain = 1): Cue => [at, (o) => o.noise({ duration: seconds, volume: 0.35, filter: "bandpass", freq: 250, freqEnd: 4200, attack: seconds * 0.92 }), gain];
const bell = (at: number, gain = 1): Cue => [at, (o) => [220, 440.8, 528, 663, 1108].forEach((freq, i) => o.tone({ freq, duration: 2.4 / (1 + i * 0.45), volume: 0.4 / (1 + i * 0.6) })), gain];

export const effects: readonly Cue[] = [
  ...every(0, 0.6, 0.15, (at) => game(at, "shot", 0.6)),
  ...stops(AT.stop),
  back(AT.turnBack, 1.1),
  ...[3.45, 3.7, 3.95].map((at) => game(at, "shot", 0.8)),
  ...stops(AT.frozen),
  ...every(4.45, 6.7, 0.17, (at) => game(at, "scrape", 0.3)),
  // Before all of it comes: a heart, and then the blow.
  ...[6.75, 7.1, 7.45, 7.8, 8.1].map((at): Cue => [at, (o) => { o.tone({ freq: 62, freqEnd: 42, duration: 0.16, volume: 0.9 }); o.tone({ freq: 56, freqEnd: 40, at: 0.14, duration: 0.14, volume: 0.6 }); }, 1]),
  rises(7.55, 1.1), game(8.42, "teleport", 1), boom(8.72), game(8.72, "freeze", 1),
  ...every(9, 9.7, 0.12, (at) => game(at, "shot", 0.6)),
  back(AT.rewind, 1.5), ...[10.42, 10.55, 10.68, 10.8].map((at) => game(at, "bulletHit", 0.7)),
  game(12.38, "teleport", 0.6), boom(12.4, 0.8), ...[12.75, 12.9, 13.02, 13.14].map((at) => game(at, "bulletHit", 0.5)),
  game(AT.pastSelf + 0.05, "teleport", 1), game(AT.pastSelf + 0.1, "spellIce", 0.7), boom(14.2, 0.7), boom(14.3, 0.7), ...[14.5, 14.6].map((at) => game(at, "shot", 0.8)),
  bell(AT.midnight + 0.1, 0.7), rises(AT.darkness - 0.7, 0.75, 0.8), boom(AT.darkness + 0.05, 0.8),
  ...every(17.45, 20.1, 0.26, (at) => game(at, "shot", 0.35)),
  ...every(20.7, 24.46, (AT.twelfth - 20.7) / 11, (at, i) => bell(at, 0.28 + i * 0.03)),
  ...[20.85, 21.55, 22.3, 23.05, 23.8].map((at) => game(at, "teleport", 0.6)),
  rises(23.6, 0.85), boom(AT.twelfth, 1),
  ...every(25.12, 25.48, 0.03, (at) => game(at, "bulletHit", 0.4)),
  boom(AT.broken, 1.2), game(AT.broken, "rockCrumble", 1), game(AT.broken + 0.25, "clink", 1), game(AT.broken + 0.5, "clink", 0.7),
  game(26.5, "spellUnlock", 0.7),
  ...every(27.92, 28.34, 0.072, (at) => game(at, "spellLava", 0.3)),
  ...stops(AT.bent), rises(29.5, 0.6, 0.7), boom(30.12, 0.9), game(30.15, "spellAvailable", 0.9),
  boom(AT.think, 0.7), rises(32, 0.75, 0.8), boom(AT.end, 0.9), game(AT.end + 0.05, "spellUnlock", 0.5),
  // "Play as guest".
  game(AT.end + clickAt(END), "uiClick", 3), game(AT.end + clickAt(END) + 0.05, "chime", 0.9),
];

const note = (freq: number, duration: number, volume: number): Cue[1] => (o) => o.tone({ freq, duration, volume, wave: "triangle" });
/** One bar of the music from `at` on: a clock, a drum, and a run of notes over a low one. Four beats of half a second. */
function bar(at: number, low: number, chord: readonly number[], drums: boolean): Cue[] {
  return [
    [at, (o) => { o.tone({ freq: low, duration: 2.2, volume: 0.32, wave: "triangle", attack: 0.03 }); o.tone({ freq: low * 1.5, duration: 2.2, volume: 0.14, wave: "triangle", attack: 0.1 }); }, 1],
    ...every(at, at + 2, 0.25, (when, i): Cue => [when, note(chord[[0, 1, 2, 3, 2, 1, 2, 3][i]], 0.3, 0.13), 1]),
    ...every(at, at + 2, 0.5, (when, i): Cue => [when, (o) => { o.tone({ freq: i % 2 ? 1500 : 1900, duration: 0.035, volume: 0.16 }); o.noise({ duration: 0.025, volume: 0.12, filter: "highpass", freq: 3500 }); }, 1]),
    ...(drums ? [0, 0.75, 1, 1.75].map((d): Cue => [at + d, (o) => o.tone({ freq: 105, freqEnd: 44, duration: 0.26, volume: 0.7 }), 1]) : []),
  ];
}
const D = [146.8, 174.6, 220, 293.7] as const;
const BB = [146.8, 174.6, 233.1, 293.7] as const;
const A = [138.6, 164.8, 220, 277.2] as const;
const BRIGHT = [146.8, 185, 220, 293.7] as const;
const G = [146.8, 196, 246.9, 293.7] as const;
const dark = [[73.4, D], [73.4, D], [58.3, BB], [55, A]] as const;
export const music: readonly Cue[] = [
  ...every(0, 26, 2, (at) => [at, () => {}, 0] as Cue).flatMap(([at], i) => bar(at, dark[i % 4][0], dark[i % 4][1], true)),
  ...bar(AT.bend, 73.4, BRIGHT, true), ...bar(AT.bend + 2, 49, G, true), ...bar(AT.bend + 4, 55, A, false),
  ...bar(AT.end, 73.4, BRIGHT, true), ...bar(AT.end + 2, 49, G, true),
  [AT.end + 4, (o) => [73.4, 146.8, 185, 220, 293.7].forEach((freq) => o.tone({ freq, duration: 1, volume: 0.2, wave: "triangle" })), 1],
];
/** The music is gone while the time stands still, and is heard backwards while it runs back. */
export const silent = [[AT.stop, AT.turnBack], [AT.frozen, AT.atOnce + 0.3], [AT.twelfth, 25.05], [AT.bent, AT.save], [AT.think, AT.end]] as const;
export const backwards = [[AT.turnBack, AT.freeze], [AT.rewind, AT.him]] as const;

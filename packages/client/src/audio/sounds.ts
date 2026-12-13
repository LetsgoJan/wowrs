import type { SoundRecipe } from "./synth";
import { UNLOCK_GROW_MS } from "../spellUnlock";

/** The sound effects (see Audio in docs/DESIGN.md), as recipes of tones and noise. */

export const SOUND_IDS = [
  // Combat and progress.
  "hit",
  "npcDefeated",
  "shot",
  "bulletHit",
  "levelUp",
  "spellSwitch",
  "freeze",
  "spellAvailable",
  "spellUnlock",
  "teleport",
  "death",
  // The interface.
  "uiClick",
  "thud",
  "chatTick",
  "gulp",
  "chime",
  // Jobs.
  "jobStart",
  "success",
  "fail",
  "pop",
  "coins",
  "buzz",
  "murmur",
  // Minigames.
  "splash",
  "chop",
  "clink",
  "roar",
  "sizzle",
  "ding",
  "scrape",
  "whistle",
  "hiss",
  // The world.
  "treeFall",
  "rockCrumble",
  "toll",
] as const;
export type SoundId = (typeof SOUND_IDS)[number];

/** The lock of a spell bursts this long (s) after the sound starts, together with the animation. */
const LOCK_BURSTS = UNLOCK_GROW_MS / 1000;
/** The lock rattles this often before it bursts. */
const RATTLES = 13;

export const SOUNDS: Record<SoundId, SoundRecipe> = {
  // A big, old bell.
  toll: (o) => {
    for (const [freq, volume, duration] of [[147, 0.4, 3], [294, 0.25, 2.4], [352, 0.16, 1.8], [441, 0.1, 1.2], [784, 0.07, 0.7]]) {
      o.tone({ freq, duration, volume });
    }
  },
  // A dull thump.
  hit: (o) => {
    o.tone({ freq: 120, freqEnd: 60, duration: 0.12, volume: 0.6 });
    o.noise({ duration: 0.08, volume: 0.3, filter: "lowpass", freq: 400 });
  },
  // A short falling tone.
  npcDefeated: (o) => o.tone({ freq: 500, freqEnd: 150, duration: 0.35, volume: 0.4, wave: "triangle" }),
  // A short rising hiss.
  shot: (o) => o.noise({ duration: 0.15, volume: 0.25, filter: "bandpass", freq: 800, freqEnd: 3000 }),
  // A small burst.
  bulletHit: (o) => {
    o.noise({ duration: 0.2, volume: 0.4, filter: "lowpass", freq: 1500, freqEnd: 300 });
    o.tone({ freq: 200, freqEnd: 80, duration: 0.1, volume: 0.3 });
  },
  // A short rising tune of three notes.
  levelUp: (o) => [523, 659, 784].forEach((freq, i) => o.tone({ freq, at: i * 0.1, duration: i === 2 ? 0.35 : 0.18, volume: 0.35, wave: "triangle" })),
  // A soft click.
  spellSwitch: (o) => o.tone({ freq: 900, duration: 0.03, volume: 0.12, wave: "square" }),
  // A crack of ice.
  freeze: (o) => {
    o.noise({ duration: 0.25, volume: 0.35, filter: "highpass", freq: 3000 });
    o.tone({ freq: 1800, freqEnd: 900, duration: 0.15, volume: 0.15 });
  },
  // A bell.
  spellAvailable: (o) => {
    o.tone({ freq: 1320, duration: 0.6, volume: 0.3 });
    o.tone({ freq: 1980, duration: 0.4, volume: 0.15 });
  },
  // A metal lock that rattles harder and higher, bursts, and bright notes that rise out of it.
  spellUnlock: (o) => {
    for (let i = 0; i < RATTLES; i++) {
      const t = i / RATTLES;
      const at = t * LOCK_BURSTS;
      const pitch = (i % 2 ? 1 : 1.18) * (1 + 0.5 * t);
      o.tone({ freq: 1150 * pitch, at, duration: 0.07, volume: 0.05 + 0.13 * t, wave: "triangle" });
      o.tone({ freq: 2730 * pitch, at, duration: 0.05, volume: 0.02 + 0.06 * t, wave: "triangle" });
      o.noise({ at, duration: 0.03, volume: 0.06 + 0.14 * t, filter: "highpass", freq: 3500 });
    }
    o.tone({ freq: 90, freqEnd: 260, duration: LOCK_BURSTS, volume: 0.16, wave: "triangle", attack: LOCK_BURSTS * 0.8 });
    o.noise({ at: LOCK_BURSTS, duration: 0.5, volume: 0.6, filter: "lowpass", freq: 3500, freqEnd: 250 });
    o.tone({ freq: 160, freqEnd: 45, at: LOCK_BURSTS, duration: 0.35, volume: 0.55 });
    [2600, 3400, 2100].forEach((freq, i) => o.tone({ freq, at: LOCK_BURSTS + 0.05 + i * 0.07, duration: 0.12, volume: 0.1, wave: "triangle" }));
    [587, 740, 880, 1175].forEach((freq, i) => o.tone({ freq, at: LOCK_BURSTS + 0.15 + i * 0.09, duration: i === 3 ? 0.9 : 0.4, volume: 0.22, wave: "triangle" }));
  },
  // A whoosh.
  teleport: (o) => o.noise({ duration: 0.5, volume: 0.3, filter: "bandpass", freq: 300, freqEnd: 3000, attack: 0.15 }),
  // A low, falling tone.
  death: (o) => o.tone({ freq: 300, freqEnd: 60, duration: 0.9, volume: 0.35, wave: "triangle" }),
  uiClick: (o) => o.tone({ freq: 1200, duration: 0.025, volume: 0.15 }),
  thud: (o) => {
    o.tone({ freq: 90, freqEnd: 50, duration: 0.15, volume: 0.5 });
    o.noise({ duration: 0.06, volume: 0.2, filter: "lowpass", freq: 300 });
  },
  // Two low, bubbly swallows.
  gulp: (o) => {
    o.tone({ freq: 260, freqEnd: 140, duration: 0.12, volume: 0.35, wave: "sine" });
    o.tone({ freq: 240, freqEnd: 120, at: 0.16, duration: 0.12, volume: 0.3, wave: "sine" });
  },
  // A bright rising chime.
  chime: (o) => {
    o.tone({ freq: 880, duration: 0.5, volume: 0.25, wave: "sine" });
    o.tone({ freq: 1320, at: 0.12, duration: 0.5, volume: 0.2, wave: "sine" });
    o.tone({ freq: 1760, at: 0.24, duration: 0.5, volume: 0.15, wave: "sine" });
  },
  // A soft high tick.
  chatTick: (o) => o.tone({ freq: 1600, duration: 0.03, volume: 0.1, wave: "triangle" }),
  // A short tick.
  jobStart: (o) => o.tone({ freq: 700, duration: 0.04, volume: 0.2 }),
  // A bright chime.
  success: (o) => {
    o.tone({ freq: 880, duration: 0.25, volume: 0.3 });
    o.tone({ freq: 1320, at: 0.07, duration: 0.35, volume: 0.3 });
  },
  // A dull low tone.
  fail: (o) => o.tone({ freq: 220, freqEnd: 160, duration: 0.3, volume: 0.3, wave: "triangle" }),
  pop: (o) => o.tone({ freq: 400, freqEnd: 900, duration: 0.07, volume: 0.3 }),
  // A jingle of coins.
  coins: (o) => [1800, 2400, 2100].forEach((freq, i) => o.tone({ freq, at: i * 0.06, duration: 0.08, volume: 0.2, wave: "triangle" })),
  // A low buzz.
  buzz: (o) => o.tone({ freq: 110, duration: 0.2, volume: 0.15, wave: "sawtooth" }),
  // A short murmur.
  murmur: (o) => {
    o.tone({ freq: 220, freqEnd: 260, duration: 0.1, volume: 0.2, wave: "triangle" });
    o.tone({ freq: 200, freqEnd: 180, at: 0.1, duration: 0.12, volume: 0.2, wave: "triangle" });
  },
  splash: (o) => o.noise({ duration: 0.35, volume: 0.45, filter: "lowpass", freq: 2500, freqEnd: 500, attack: 0.01 }),
  chop: (o) => {
    o.noise({ duration: 0.06, volume: 0.5, filter: "bandpass", freq: 1200 });
    o.tone({ freq: 300, freqEnd: 150, duration: 0.06, volume: 0.3 });
  },
  // Metal on rock.
  clink: (o) => {
    o.tone({ freq: 2200, duration: 0.12, volume: 0.25, wave: "triangle" });
    o.tone({ freq: 3300, duration: 0.08, volume: 0.12, wave: "triangle" });
    o.noise({ duration: 0.03, volume: 0.2, filter: "highpass", freq: 4000 });
  },
  // A roar of fire.
  roar: (o) => o.noise({ duration: 0.3, volume: 0.25, filter: "lowpass", freq: 600, attack: 0.05 }),
  sizzle: (o) => o.noise({ duration: 0.3, volume: 0.08, filter: "highpass", freq: 5000, attack: 0.05 }),
  ding: (o) => o.tone({ freq: 1760, duration: 0.5, volume: 0.3 }),
  scrape: (o) => o.noise({ duration: 0.25, volume: 0.15, filter: "bandpass", freq: 2500, attack: 0.03 }),
  whistle: (o) => o.tone({ freq: 2000, freqEnd: 2300, duration: 0.5, volume: 0.2, attack: 0.05 }),
  hiss: (o) => o.noise({ duration: 0.3, volume: 0.25, filter: "highpass", freq: 3000 }),
  // A creak and a crash.
  treeFall: (o) => {
    o.tone({ freq: 150, freqEnd: 110, duration: 0.4, volume: 0.15, wave: "triangle", attack: 0.1 });
    o.noise({ at: 0.35, duration: 0.5, volume: 0.5, filter: "lowpass", freq: 800, freqEnd: 200 });
  },
  // A crumble of stones.
  rockCrumble: (o) => [0, 0.07, 0.15].forEach((at) => o.noise({ at, duration: 0.12, volume: 0.35, filter: "lowpass", freq: 1200 })),
};

/** Sounds that would repeat quickly play at most once per this many ms per ball (see Audio in docs/DESIGN.md). */
export const REPEAT_MS: Partial<Record<SoundId, number>> = {
  hit: 500,
  roar: 250,
  sizzle: 250,
  scrape: 250,
};

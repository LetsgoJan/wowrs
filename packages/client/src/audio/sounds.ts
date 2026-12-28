import type { Element } from "@prymoris/shared";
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
  "spellFire",
  "spellLava",
  "spellEarth",
  "spellNature",
  "spellIce",
  "spellWater",
  "spellAir",
  "freeze",
  "spellAvailable",
  "spellUnlock",
  "lockRattle1",
  "lockRattle2",
  "lockRattle3",
  "lockRattle4",
  "recall1",
  "recall2",
  "recall3",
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
  "seaRises",
  "tick",
] as const;
export type SoundId = (typeof SOUND_IDS)[number];

/** Switching to an elemental spell sounds like its element. */
export const SPELL_SOUNDS: Record<Element, SoundId> = {
  fire: "spellFire",
  lava: "spellLava",
  earth: "spellEarth",
  nature: "spellNature",
  ice: "spellIce",
  water: "spellWater",
  air: "spellAir",
};

/** A recall is heard in equal steps, one after the other, each higher: one that is stopped goes no further. */
export const RECALL_SOUNDS: readonly SoundId[] = ["recall1", "recall2", "recall3"];
/** The steps of a spell being unlocked at its altar, one after the other; they stop when the unlock stops. */
export const LOCK_RATTLES: readonly SoundId[] = ["lockRattle1", "lockRattle2", "lockRattle3", "lockRattle4"];

/** One second of a recall: four notes of a music box, evenly, so the steps together are one run upwards. */
function recallStep(freqs: readonly [number, number, number, number], volume: number): SoundRecipe {
  return (o) => freqs.forEach((freq, i) => o.tone({ freq, at: i / 4, duration: 0.7, volume, wave: "triangle" }));
}

/** One step of the lock that grows while a spell is unlocked at its altar: it rattles, harder and higher every step. */
function lockRattle(step: number): SoundRecipe {
  const span = UNLOCK_GROW_MS / 1000 / LOCK_RATTLES.length;
  const rattles = 2;
  return (o) => {
    for (let i = 0; i < rattles; i++) {
      const t = (step + i / rattles) / LOCK_RATTLES.length;
      const at = (i / rattles) * span;
      const pitch = (i % 2 ? 1 : 1.18) * (1 + 0.5 * t);
      o.tone({ freq: 1150 * pitch, at, duration: 0.07, volume: 0.05 + 0.13 * t, wave: "triangle" });
      o.noise({ at, duration: 0.03, volume: 0.06 + 0.14 * t, filter: "highpass", freq: 3500 });
    }
  };
}

export const SOUNDS: Record<SoundId, SoundRecipe> = {
  // The sea comes up: a low, swelling growl with a wave over it.
  seaRises: (o) => {
    o.tone({ freq: 55, freqEnd: 82, duration: 2.6, volume: 0.5, wave: "triangle" });
    o.tone({ freq: 58, freqEnd: 78, duration: 2.6, volume: 0.4, wave: "triangle" });
    o.noise({ duration: 2.8, volume: 0.4, filter: "lowpass", freq: 250, freqEnd: 1400, attack: 1.2 });
  },
  // One tick of a clock that nobody ever saw: deep, with a small click on it.
  tick: (o) => {
    o.tone({ freq: 196, freqEnd: 150, duration: 0.16, volume: 0.3, wave: "triangle" });
    o.tone({ freq: 1700, duration: 0.03, volume: 0.08 });
    o.noise({ duration: 0.03, volume: 0.1, filter: "highpass", freq: 3000 });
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
  // A flame that flares up.
  spellFire: (o) => {
    o.noise({ duration: 0.4, volume: 0.35, filter: "bandpass", freq: 500, freqEnd: 2200, attack: 0.08 });
    o.tone({ freq: 160, freqEnd: 320, duration: 0.25, volume: 0.18, wave: "triangle", attack: 0.04 });
  },
  // A heavy, bubbling glow.
  spellLava: (o) => {
    o.noise({ duration: 0.5, volume: 0.4, filter: "lowpass", freq: 500, freqEnd: 180, attack: 0.06 });
    [110, 140, 125].forEach((freq, i) => o.tone({ freq, freqEnd: freq * 1.8, at: 0.04 + i * 0.12, duration: 0.14, volume: 0.35 }));
  },
  // A thump of rock with some grit.
  spellEarth: (o) => {
    o.tone({ freq: 130, freqEnd: 55, duration: 0.28, volume: 0.36, wave: "triangle" });
    o.noise({ duration: 0.12, volume: 0.28, filter: "lowpass", freq: 900 });
    o.noise({ at: 0.12, duration: 0.2, volume: 0.15, filter: "bandpass", freq: 1400, freqEnd: 600 });
  },
  // Rustling leaves and two wooden notes.
  spellNature: (o) => {
    o.noise({ duration: 0.35, volume: 0.16, filter: "bandpass", freq: 2600, freqEnd: 3800, attack: 0.1 });
    o.tone({ freq: 392, duration: 0.25, volume: 0.25, wave: "triangle" });
    o.tone({ freq: 587, at: 0.09, duration: 0.35, volume: 0.22, wave: "triangle" });
  },
  // Thin ice that tinkles.
  spellIce: (o) => {
    o.noise({ duration: 0.08, volume: 0.14, filter: "highpass", freq: 4500 });
    [2093, 2637, 3136].forEach((freq, i) => o.tone({ freq, at: i * 0.06, duration: 0.35, volume: 0.13 }));
  },
  // Two drops and a ripple.
  spellWater: (o) => {
    o.noise({ duration: 0.35, volume: 0.22, filter: "lowpass", freq: 1600, freqEnd: 450, attack: 0.03 });
    o.tone({ freq: 380, freqEnd: 820, duration: 0.11, volume: 0.28 });
    o.tone({ freq: 480, freqEnd: 1050, at: 0.12, duration: 0.12, volume: 0.22 });
  },
  // A puff of air that blows off.
  spellAir: (o) => {
    o.noise({ duration: 0.5, volume: 0.22, filter: "highpass", freq: 2200, freqEnd: 5000, attack: 0.03 });
    o.noise({ duration: 0.15, volume: 0.2, filter: "bandpass", freq: 700 });
  },
  // D major without its fourth and seventh: these notes sound well over each other.
  recall1: recallStep([294, 330, 370, 440], 0.16),
  recall2: recallStep([494, 587, 659, 740], 0.18),
  recall3: recallStep([880, 988, 1175, 1319], 0.2),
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
  // The lock bursts (after it rattled, see lockRattle), and bright notes rise out of it.
  spellUnlock: (o) => {
    o.noise({ duration: 0.5, volume: 0.6, filter: "lowpass", freq: 3500, freqEnd: 250 });
    o.tone({ freq: 160, freqEnd: 45, duration: 0.35, volume: 0.55 });
    [2600, 3400, 2100].forEach((freq, i) => o.tone({ freq, at: 0.05 + i * 0.07, duration: 0.12, volume: 0.1, wave: "triangle" }));
    [587, 740, 880, 1175].forEach((freq, i) => o.tone({ freq, at: 0.15 + i * 0.09, duration: i === 3 ? 0.9 : 0.4, volume: 0.22, wave: "triangle" }));
  },
  lockRattle1: lockRattle(0),
  lockRattle2: lockRattle(1),
  lockRattle3: lockRattle(2),
  lockRattle4: lockRattle(3),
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

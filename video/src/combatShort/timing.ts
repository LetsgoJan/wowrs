import type { CombatStyle, Element } from "@prymoris/shared";

/** The short about combat styles and elements: when everything happens, in seconds, on the words of the voice-over. */

export const SHORT_SECONDS = 36;
export const VOICE_FILE = "voice/combat-short-voice.wav";

export const AT = {
  /** The triangle and the circle bump into each other ("mix"). */
  bump: 1.32,
  triangle: 1.75,
  circle: 3.3,
  /** They fly into each other, and are one. */
  pull: 4.3,
  fused: 5,
  /** The 21 ways to fight burst out of it, and the fire mage is picked. */
  burst: 5.68,
  count: 6.05,
  pick: 7.75,
  gameplay: 8.3,
  counter: 14.1,
  wrongHit: 17.05,
  rightHit: 19.35,
  stamp: 20.35,
  melting: 24.6,
  boss: 27.9,
  weaknesses: 29.75,
  sameTime: 31,
  end: 32.05,
} as const;

export interface Fighter {
  at: number;
  element?: Element;
  style: CombatStyle;
  label: string;
}

/** What you fight with, from when on. */
export const YOU: readonly Fighter[] = [
  { at: 8.4, style: "magic", label: "MAGE" },
  { at: 10, element: "fire", style: "magic", label: "FIRE MAGE" },
  { at: 16.25, element: "earth", style: "magic", label: "EARTH MAGE" },
  { at: 18.45, element: "fire", style: "melee", label: "FIRE MELEE" },
  { at: 26, element: "nature", style: "ranged", label: "NATURE RANGER" },
];
/** What the rival fights with. */
export const RIVAL: readonly Fighter[] = [
  { at: 12.4, element: "ice", style: "ranged", label: "ICE RANGER" },
  { at: 23.65, element: "water", style: "magic", label: "WATER MAGE" },
  { at: 26.85, element: "lava", style: "melee", label: "LAVA MELEE" },
];
/** What the three bodies of The Living Wire are weak to (see Solo bosses in docs/DESIGN.md). */
export const BOSS_WEAKNESSES: readonly { element: Element; style: CombatStyle }[] = [
  { element: "earth", style: "ranged" },
  { element: "earth", style: "magic" },
  { element: "water", style: "melee" },
];

export interface Clip {
  name: string;
  from: number;
  to: number;
  /** What has to be recorded, shown as long as there is no file. */
  shot: string;
  /** The recording in video/public, and the second of it where the clip begins. */
  file?: string;
  start?: number;
}

/** The recordings of the game. */
export const CLIPS: readonly Clip[] = [
  { name: "G1", from: 8.3, to: 11.1, shot: "You: fire magic, shooting up" },
  { name: "G2", from: 11.1, to: 14.1, shot: "Rival: ice ranged, shooting" },
  { name: "G3", from: 14.1, to: 18.4, shot: "Earth magic on ice ranged: -59" },
  { name: "G4", from: 18.4, to: 21.5, shot: "Fire melee on ice ranged: -115" },
  { name: "G5", from: 21.5, to: 25.5, shot: "Rival becomes water magic: -115 on you" },
  { name: "G6", from: 25.5, to: 26.75, shot: "You become nature ranged" },
  { name: "G7", from: 26.75, to: 27.9, shot: "Rival becomes lava melee" },
  { name: "G8", from: 27.9, to: 32.05, shot: "The Living Wire, last part" },
];

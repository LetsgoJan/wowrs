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
  /** The rival is shown alone, and then the two fight. */
  rival: 11.1,
  counter: 14.1,
  wrongHit: 17.05,
  rightHit: 19.35,
  stamp: 20.35,
  /** The rival gets away and thinks of something. */
  answer: 21.5,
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

import { PROJECTILES, type CombatStyle } from "./combatStyles";
import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { wears, type Equipment } from "./equipment";
import { TIDE_WARDEN } from "./fortyPaces";
import type { ItemType, PlainItem } from "./inventory";
import { SKELETON_NAMES, SOLO_BOSS_NAMES } from "./solo/arenas";

/** The special items that bosses leave (see Boss items in docs/DESIGN.md): what they do while they are worn, and which boss leaves what. */

export const BOSS_ITEMS = [
  "tomeOfFire",
  "wardensShield",
  "heartwoodBow",
  "borrowedShell",
  "stormcallerStaff",
  "timeStopper",
  "ramheadMaul",
  "ragCoat",
  "hollowCrown",
  "crawlerBoots",
  "winterFeather",
] as const satisfies readonly PlainItem[];
export type BossItem = (typeof BOSS_ITEMS)[number];

/** Hits with fire and lava burn: this much of their damage again, over this time. */
export const TOME = { percent: 10, ms: 4000, elements: ["fire", "lava"] } as const;
/** It stops a whole hit, once in this time (ms). */
export const SHIELD_COOLDOWN_MS = 8000;
/** Ranged reaches this many times as far, and a creature follows who wears it this much further. */
export const BOW = { rangeFactor: 1.5, leash: 150 } as const;
/** With less health than this part, all damage is less for a while. */
export const SHELL = { belowPercent: 25, lessPercent: 50, ms: 5000, cooldownMs: 60_000 } as const;
/** A hit of magic goes on to a second enemy within this distance (from edge to edge), with this part of the damage. */
export const STAFF = { range: 80, percent: 40 } as const;
/** What would kill leaves 1 health, and then nothing hurts for a while. */
export const STOPPER = { safeMs: 2000, cooldownMs: 300_000 } as const;
/** The first swing after a rest does more. */
export const MAUL = { restMs: 2000, morePercent: 50 } as const;
/** Burning and poison do less. */
export const COAT_LESS_PERCENT = 50;
/** Every defeated creature gives more damage for a while. */
export const CROWN = { percent: 3, most: 5, ms: 10_000 } as const;
/** Ranged hits make a creature slower for a while. */
export const FEATHER = { slowPercent: 20, ms: 2000 } as const;

/** What each does, in words, for its tooltip and the help. */
export const BOSS_ITEM_EFFECTS: Record<BossItem, string> = {
  tomeOfFire: `your fire and lava attacks burn for ${TOME.percent}% extra damage over ${TOME.ms / 1000} seconds`,
  wardensShield: `blocks a whole hit, once every ${SHIELD_COOLDOWN_MS / 1000} seconds`,
  heartwoodBow: `your ranged attacks reach ${(BOW.rangeFactor - 1) * 100}% further`,
  borrowedShell: `below ${SHELL.belowPercent}% health you take half the damage for ${SHELL.ms / 1000} seconds, once a minute`,
  stormcallerStaff: `your magic jumps to a second enemy close by for ${STAFF.percent}% of the damage`,
  timeStopper: `a deadly hit leaves you with 1 health and nothing hurts you for ${STOPPER.safeMs / 1000} seconds, once every ${STOPPER.cooldownMs / 60_000} minutes`,
  ramheadMaul: `after ${MAUL.restMs / 1000} seconds without attacking your next melee swing does ${MAUL.morePercent}% more damage`,
  ragCoat: "burning and poison do half the damage to you",
  hollowCrown: `every creature you defeat gives you ${CROWN.percent}% more damage for ${CROWN.ms / 1000} seconds, up to ${CROWN.percent * CROWN.most}%`,
  crawlerBoots: "nothing slows, freezes or stuns you",
  winterFeather: `your ranged hits make creatures ${FEATHER.slowPercent}% slower for ${FEATHER.ms / 1000} seconds, but not bosses`,
};

export interface BossDrop {
  item: BossItem;
  chance: number;
}

/** What bosses leave, by name. The skeletons of the Bone Pit cost four bones, so they leave it more often. */
export const BOSS_DROPS: Readonly<Record<string, BossDrop>> = {
  Dragon: { item: "tomeOfFire", chance: 1 / 200 },
  [TIDE_WARDEN]: { item: "wardensShield", chance: 1 / 80 },
  [ELDERGROVE_ANCIENT]: { item: "heartwoodBow", chance: 1 / 5 },
  [SOLO_BOSS_NAMES.hermit]: { item: "borrowedShell", chance: 1 / 25 },
  [SOLO_BOSS_NAMES.wire]: { item: "stormcallerStaff", chance: 1 / 25 },
  [SOLO_BOSS_NAMES.hour]: { item: "timeStopper", chance: 1 / 25 },
  ...Object.fromEntries((["ramheadMaul", "ragCoat", "hollowCrown", "crawlerBoots", "winterFeather"] as const).map((item, i) => [SKELETON_NAMES[i], { item, chance: 1 / 3 }])),
};

export function isBossItem(item: ItemType): item is BossItem {
  return (BOSS_ITEMS as readonly ItemType[]).includes(item);
}

/** How far the projectiles of a player that wears this fly, from its middle. */
export function playerRange(style: Exclude<CombatStyle, "melee">, equipment: Equipment | undefined): number {
  return PROJECTILES[style].range * (style === "ranged" && wears("heartwoodBow", equipment) ? BOW.rangeFactor : 1);
}

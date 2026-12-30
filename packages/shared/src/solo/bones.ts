import type { CombatStyle } from "../combatStyles";
import type { Element } from "../elements";

/**
 * The bones of the Wrong Skeleton (see Solo bosses in docs/DESIGN.md). A bone never lies in the inventory or the bank: it goes
 * to the bone bank at the Bone Pit. Which creatures leave which bone and which bones fit together are secrets for the players to
 * find out: they are only in the server (solo/skeletons.ts), so never put them here or in the client.
 */

/** Every kind of bone: what it is made of and how it fights. */
export const BONES = {
  ram: { name: "Ram skull", element: "earth", style: "melee" },
  jaw: { name: "Long jaw", element: "nature", style: "melee" },
  beak: { name: "Beak", element: "ice", style: "ranged" },
  crown: { name: "Crowned skull", element: "ice", style: "magic" },
  hooves: { name: "Sturdy legs", element: "earth", style: "melee" },
  claws: { name: "Claws", element: "nature", style: "melee" },
  wings: { name: "Bone wings", element: "ice", style: "ranged" },
  arms: { name: "Giant's arms", element: "earth", style: "ranged" },
  spring: { name: "Spring legs", element: "nature", style: "melee" },
  many: { name: "Eight legs", element: "nature", style: "magic" },
  club: { name: "Club", element: "earth", style: "melee" },
  thorn: { name: "Thorns", element: "ice", style: "ranged" },
  worm: { name: "Worm spine", element: "nature", style: "magic" },
} as const satisfies Record<string, { name: string; element: Element; style: CombatStyle }>;
export type BoneKind = keyof typeof BONES;
export const BONE_KINDS = Object.keys(BONES) as BoneKind[];

export function isBoneKind(value: unknown): value is BoneKind {
  return typeof value === "string" && Object.hasOwn(BONES, value);
}

export interface Bone {
  kind: BoneKind;
  level: number;
}

/** A skeleton is built out of this many bones. */
export const SKELETON_BONES = 4;

/** The level of a skeleton: three times the average level of its bones. */
export function skeletonLevel(levels: readonly number[]): number {
  return Math.round((levels.reduce((sum, l) => sum + l, 0) / levels.length) * 3);
}
export function skeletonHealth(level: number): number {
  return 270 * (9 + level);
}

/** What an attack does that would do `damage` to a player of level 50: it grows with the health of a player of the level of the skeleton. */
export function skeletonDamage(damage: number, level: number): number {
  return Math.max(5, Math.round(scaledDamage(damage, level) / 5) * 5);
}
/** The same, not rounded: for small damage. */
export function scaledDamage(damage: number, level: number): number {
  return (damage * (65 + 35 * level)) / 1815;
}

/** The bones of a player: of every kind, how many of which level. There is no limit to it. */
export type BoneBank = Partial<Record<BoneKind, Record<number, number>>>;

export function addBone(bank: BoneBank, { kind, level }: Bone): void {
  const levels = (bank[kind] ??= {});
  levels[level] = (levels[level] ?? 0) + 1;
}

/** The levels of the bones of this kind, the highest first, with how many there are. */
export function bonesOf(bank: BoneBank, kind: BoneKind): { level: number; count: number }[] {
  return Object.entries(bank[kind] ?? {}).map(([level, count]) => ({ level: Number(level), count })).sort((a, b) => b.level - a.level);
}

export function countBones(bank: BoneBank): number {
  return BONE_KINDS.reduce((sum, kind) => sum + bonesOf(bank, kind).reduce((s, b) => s + b.count, 0), 0);
}

/** How many bones of this kind and level are in the bank. */
export function boneCount(bank: BoneBank, { kind, level }: Bone): number {
  return bank[kind]?.[level] ?? 0;
}

/** Whether all these bones are in the bank (a bone that is asked twice has to be there twice). */
export function hasBones(bank: BoneBank, bones: readonly Bone[]): boolean {
  return bones.every((bone) => boneCount(bank, bone) >= bones.filter((b) => b.kind === bone.kind && b.level === bone.level).length);
}

/** Takes these bones out of the bank. False (and nothing changes) when one is not there. */
export function takeBones(bank: BoneBank, bones: readonly Bone[]): boolean {
  if (!hasBones(bank, bones)) return false;
  for (const { kind, level } of bones) {
    const levels = bank[kind]!;
    if (--levels[level] === 0) delete levels[level];
    if (Object.keys(levels).length === 0) delete bank[kind];
  }
  return true;
}

/** Reads a saved bone bank defensively: what is not right is left out. */
export function parseBoneBank(value: unknown): BoneBank {
  const bank: BoneBank = {};
  if (typeof value !== "object" || value === null) return bank;
  for (const kind of BONE_KINDS) {
    const levels = (value as Record<string, unknown>)[kind];
    if (typeof levels !== "object" || levels === null) continue;
    for (const [level, count] of Object.entries(levels)) {
      if (!/^[1-9]\d{0,2}$/.test(level) || !Number.isSafeInteger(count) || count < 1) continue;
      (bank[kind] ??= {})[Number(level)] = count as number;
    }
  }
  return bank;
}

/** It takes this long to fall apart and get up in the wrong way (ms). */
export const APART_MS = 3000;

/** How big a skeleton is, compared to its drawing. */
export const SKELETON_SCALE = 0.8;
/** Where the bones are, from the middle of the skeleton with its front to the right: head, front, hind and tail. */
export const BONE_SPOTS = [[96, 0], [42, 0], [-56, 0], [-118, 0]] as const;
/** The same when it put itself together in the wrong way, for each of the skeletons (in the order of the server). */
export const WRONG_SPOTS = [
  [[-104, 0], [42, 0], [-56, 0], [140, 0]],
  [[-178, 0], [-20, 0], [54, 0], [-118, 0]],
  [[104, 62], [42, 0], [-56, 0], [-118, 0]],
  [[176, 0], [-46, 0], [6, 0], [106, 0]],
  [[62, 26], [-28, 62], [-60, -26], [30, -64]],
] as const;
/** How fast the Winter Bird turns when it is a wheel (radians per second). */
export const WHEEL_TURN = 2.2;

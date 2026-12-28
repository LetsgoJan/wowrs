import type { CombatStyle } from "../combatStyles";
import type { Element } from "../elements";
import { NPC_TYPES } from "../npcs";

/**
 * The bones of the Wrong Skeleton (see Solo bosses in docs/DESIGN.md). Creatures leave them; four of the right ones make
 * one of five skeletons. A bone never lies in the inventory or the bank: it goes to the bone bank at the Bone Pit.
 */

/** Every kind of bone: what it is made of, how it fights, and which creatures leave it. */
export const BONES = {
  ram: { name: "Ram skull", element: "earth", style: "melee", from: ["Baby Goblin", "Goblin", "Mountain Goat", "Dire Boar", "Obsidian Knight", "Mountain King"] },
  jaw: { name: "Long jaw", element: "nature", style: "melee", from: ["Wolf", "Sea Lion", "Shark", "Marsh Crocodile", "Hellhound", "Sea Serpent", "Dragon"] },
  beak: { name: "Beak", element: "ice", style: "ranged", from: ["Baby Crow", "Crow", "Turtle", "Griffin", "Thunderbird", "Kraken"] },
  crown: { name: "Crowned skull", element: "ice", style: "magic", from: ["Frost Wraith", "Water Spirit", "Storm Spirit", "Fire Elemental", "Djinn", "Siren", "Tempest Lord"] },
  hooves: { name: "Sturdy legs", element: "earth", style: "melee", from: ["Baby Snow Fox", "Snow Fox", "Mammoth", "Ice Golem", "Inferno Titan"] },
  claws: { name: "Claws", element: "nature", style: "melee", from: ["Yeti", "Cave Bear", "Salamander", "Burrower"] },
  wings: { name: "Bone wings", element: "ice", style: "ranged", from: ["Fire Imp", "Harpy", "Phoenix", "Wyvern"] },
  arms: { name: "Giant's arms", element: "earth", style: "ranged", from: ["Gollum", "Baby Giant", "Bog Troll", "Mountain Troll", "Frost Archer", "Frost Giant"] },
  spring: { name: "Spring legs", element: "nature", style: "melee", from: ["Frog", "Swamp Toad", "Snow Leopard", "Sabertooth"] },
  many: { name: "Eight legs", element: "nature", style: "magic", from: ["Baby Mosquito", "Mosquito", "Giant Spider"] },
  club: { name: "Club", element: "earth", style: "melee", from: ["Baby Crab", "Crab", "Lava Gollum", "Stone Golem", "Granite Golem", "Magma Golem", "Volcano Colossus"] },
  thorn: { name: "Thorns", element: "ice", style: "ranged", from: ["Ent", "Elder Ent", "Basilisk", "Forest Guardian"] },
  worm: { name: "Worm spine", element: "nature", style: "magic", from: ["Leech", "Lava Serpent", "Hydra", "Ember Wyrm"] },
} as const satisfies Record<string, { name: string; element: Element; style: CombatStyle; from: readonly string[] }>;
export type BoneKind = keyof typeof BONES;
export const BONE_KINDS = Object.keys(BONES) as BoneKind[];

export function isBoneKind(value: unknown): value is BoneKind {
  return typeof value === "string" && Object.hasOwn(BONES, value);
}

/** A creature leaves its bone one in this many times. */
export const BONE_CHANCE = 1 / 50;

const BONE_OF = new Map<string, BoneKind>(BONE_KINDS.flatMap((kind) => BONES[kind].from.map((name) => [name, kind] as const)));
/** The kind of bone this creature can leave, or null. */
export function boneOf(npcName: string): BoneKind | null {
  return BONE_OF.get(npcName) ?? null;
}

export interface Bone {
  kind: BoneKind;
  level: number;
}

/** The places of a skeleton, in the order of its bones. */
export const SOCKETS = ["head", "front", "hind", "tail"] as const;
export const SOCKET_NAMES = { head: "Head", front: "Front", hind: "Back", tail: "Tail" } as const;

/** The skeletons that can be built, with the bones they need, and how hard they are. */
export const SKELETONS = [
  { name: "The Battering Ram", bones: ["ram", "hooves", "hooves", "club"], hard: "Easy", about: "It charges over the whole pit and stomps. Few attacks, but each one hurts." },
  { name: "The Rag Dragon", bones: ["jaw", "wings", "spring", "thorn"], hard: "Normal", about: "It bites close by, hops away to shoot, and jumps back on top of you." },
  { name: "The Old King", bones: ["crown", "arms", "hooves", "club"], hard: "Hard", about: "Slow and huge. Its rocks give cover against its own skulls." },
  { name: "The Crawler", bones: ["jaw", "claws", "many", "worm"], hard: "Hard", about: "It never stands still, and its tail strikes at the same time as its claws." },
  { name: "The Winter Bird", bones: ["beak", "wings", "spring", "thorn"], hard: "Very hard", about: "It shoots from everywhere, and leaves thorns behind." },
] as const satisfies readonly { name: string; bones: readonly [BoneKind, BoneKind, BoneKind, BoneKind]; hard: string; about: string }[];

/** The level of a skeleton: three times the average level of its bones. */
export function skeletonLevel(levels: readonly number[]): number {
  return Math.round((levels.reduce((sum, l) => sum + l, 0) / levels.length) * 3);
}
export function skeletonHealth(level: number): number {
  return 270 * (9 + level);
}

/** What an attack does that would do `damage` to a player of level 50: it grows with the health of a player of the level of the skeleton. */
export function skeletonDamage(damage: number, level: number): number {
  return Math.max(5, Math.round((damage * (65 + 35 * level)) / 1815 / 5) * 5);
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

/** Takes the bones for a skeleton out of the bank: one of every level in `levels`, in the order of its sockets. False (and nothing changes) when one is not there. */
export function takeBones(bank: BoneBank, skeleton: number, levels: readonly number[]): boolean {
  const kinds = SKELETONS[skeleton]?.bones;
  if (!kinds || levels.length !== kinds.length) return false;
  const next = structuredClone(bank);
  for (const [i, kind] of kinds.entries()) {
    const have = next[kind]?.[levels[i]] ?? 0;
    if (have < 1) return false;
    if (have === 1) delete next[kind]![levels[i]];
    else next[kind]![levels[i]] = have - 1;
  }
  for (const kind of new Set(kinds)) {
    if (Object.keys(next[kind]!).length > 0) bank[kind] = next[kind];
    else delete bank[kind];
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

/** Whether a creature with this name comes back after it was defeated: only those leave bones. */
export function leavesBones(name: string): boolean {
  return boneOf(name) !== null && NPC_TYPES.some((t) => t.name === name);
}

/** It takes this long to fall apart and get up in the wrong way (ms). */
export const APART_MS = 3000;

/** How big a skeleton is, compared to its drawing. */
export const SKELETON_SCALE = 0.8;
/** Where the bones are, from the middle of the skeleton with its front to the right: head, front, hind and tail. */
export const BONE_SPOTS = [[96, 0], [42, 0], [-56, 0], [-118, 0]] as const;
/** The same when it put itself together in the wrong way, for each of the skeletons. */
export const WRONG_SPOTS = [
  [[-104, 0], [42, 0], [-56, 0], [140, 0]],
  [[-178, 0], [-20, 0], [54, 0], [-118, 0]],
  [[104, 62], [42, 0], [-56, 0], [-118, 0]],
  [[176, 0], [-46, 0], [6, 0], [106, 0]],
  [[62, 26], [-28, 62], [-60, -26], [30, -64]],
] as const;
/** How fast the Winter Bird turns when it is a wheel (radians per second). */
export const WHEEL_TURN = 2.2;

import { BONE_KINDS, type Bone, type BoneKind } from "@prymoris/shared";

/**
 * The secrets of the Bone Pit (see Solo bosses in docs/DESIGN.md): which creatures leave which bone, and which bones fit
 * together. Players find these out themselves, so they are only here and never sent to the client.
 */

/** Which creatures leave each kind of bone. */
export const BONE_FROM: Readonly<Record<BoneKind, readonly string[]>> = {
  ram: ["Baby Goblin", "Goblin", "Mountain Goat", "Dire Boar", "Obsidian Knight", "Mountain King"],
  jaw: ["Wolf", "Sea Lion", "Shark", "Marsh Crocodile", "Hellhound", "Sea Serpent", "Dragon"],
  beak: ["Baby Crow", "Crow", "Turtle", "Griffin", "Thunderbird", "Kraken"],
  crown: ["Frost Wraith", "Water Spirit", "Storm Spirit", "Fire Elemental", "Djinn", "Siren", "Tempest Lord"],
  hooves: ["Baby Snow Fox", "Snow Fox", "Mammoth", "Ice Golem", "Inferno Titan"],
  claws: ["Yeti", "Cave Bear", "Salamander", "Burrower"],
  wings: ["Fire Imp", "Harpy", "Phoenix", "Wyvern"],
  arms: ["Gollum", "Baby Giant", "Bog Troll", "Mountain Troll", "Frost Archer", "Frost Giant"],
  spring: ["Frog", "Swamp Toad", "Snow Leopard", "Sabertooth"],
  many: ["Baby Mosquito", "Mosquito", "Giant Spider"],
  club: ["Baby Crab", "Crab", "Lava Gollum", "Stone Golem", "Granite Golem", "Magma Golem", "Volcano Colossus"],
  thorn: ["Ent", "Elder Ent", "Basilisk", "Forest Guardian"],
  worm: ["Leech", "Lava Serpent", "Hydra", "Ember Wyrm"],
};

/** A creature leaves its bone one in this many times. */
export const BONE_CHANCE = 1 / 50;

const BONE_OF = new Map<string, BoneKind>(BONE_KINDS.flatMap((kind) => BONE_FROM[kind].map((name) => [name, kind] as const)));
/** The kind of bone this creature can leave, or null. */
export function boneOf(npcName: string): BoneKind | null {
  return BONE_OF.get(npcName) ?? null;
}

export interface Skeleton {
  name: string;
  /** Its head, front, back and tail. */
  bones: readonly [BoneKind, BoneKind, BoneKind, BoneKind];
}

/** The skeletons that can be built. */
export const SKELETONS: readonly Skeleton[] = [
  { name: "The Battering Ram", bones: ["ram", "hooves", "hooves", "club"] },
  { name: "The Rag Dragon", bones: ["jaw", "wings", "spring", "thorn"] },
  { name: "The Old King", bones: ["crown", "arms", "hooves", "club"] },
  { name: "The Crawler", bones: ["jaw", "claws", "many", "worm"] },
  { name: "The Winter Bird", bones: ["beak", "wings", "spring", "thorn"] },
];

/** The skeleton that these bones make, in any order, with the levels of its bones from head to tail. Null: they do not fit together. */
export function skeletonOf(bones: readonly Bone[]): { skeleton: number; levels: number[] } | null {
  for (const [skeleton, { bones: kinds }] of SKELETONS.entries()) {
    const left = [...bones];
    const levels = kinds.flatMap((kind) => {
      const i = left.findIndex((b) => b.kind === kind);
      return i < 0 ? [] : [left.splice(i, 1)[0].level];
    });
    if (levels.length === kinds.length && left.length === 0) return { skeleton, levels };
  }
  return null;
}

import type { LandmarkType, SceneryType, WorkObjectType } from "@prymoris/shared";

/**
 * How high everything that stands on a map comes. Objects may hang over each other, but always the higher one over the lower one: a tree
 * over a hut and a pile of logs, never the other way around. Within a layer, what comes later in the list of its place is on top.
 */
export const LAYERS = [
  /** A part of the ground, or flat on it. */
  "floor",
  /** What lies around on the ground, or grows just above it. */
  "litter",
  /** Up to the knees or the waist. */
  "low",
  /** About as high as a person, or a bit higher. */
  "standing",
  /** What has a roof, and what is as high. */
  "roof",
  /** Trees. */
  "crown",
  /** Higher than the trees. */
  "tower",
] as const;
export type Layer = (typeof LAYERS)[number];

export const SCENERY_LAYER: Record<SceneryType, Layer> = {
  // What people built.
  windmill: "tower", hut: "roof", stiltHut: "roof", treehouse: "roof", witchHut: "roof", goblinHut: "roof", yurt: "roof", tent: "roof", watchPlatform: "roof",
  tower: "tower", crypt: "roof", mineMouth: "roof", crane: "tower", gateDoors: "standing", gibbet: "standing", scarecrow: "standing", hayBale: "standing",
  fence: "low", ropeBridge: "roof", altarFloor: "floor", spikes: "low", cart: "standing", wagon: "standing", crate: "low", barrel: "low", barrels: "low",
  chest: "low", logPile: "standing", log: "low", stump: "low", sawhorse: "low", table: "low", bench: "low", lantern: "standing", brazier: "standing",
  campfire: "low", bonfire: "low", signpost: "standing", oldPlaque: "low", banner: "standing", rug: "floor", target: "standing", weaponRack: "standing",
  dummy: "standing", flowerBed: "litter", garden: "floor", cauldron: "standing", totem: "standing", skullPole: "standing", hideRack: "standing", net: "litter",
  fishRack: "standing", well: "standing", rails: "floor", minecart: "standing", orePile: "low", cutBlocks: "low", ladder: "litter", clothesline: "standing",
  trough: "low", horse: "standing", stairs: "floor", brokenPlanks: "litter", smoke: "floor",
  // On the water and what it washed ashore.
  pirateShip: "roof", sunkenShip: "roof", wreckBow: "standing", wreckStern: "standing", fallenMast: "low", ribs: "low", bonePit: "low", ironRod: "standing",
  timeRing: "floor", rowboat: "low", canoe: "low", raft: "low", cannon: "low", bollard: "low", seaLife: "litter", shells: "litter", harp: "standing",
  seaRock: "standing", tentacle: "standing", abyss: "floor", help: "floor", digSite: "floor",
  // Of stone.
  menhir: "standing", trilithon: "standing", slab: "low", column: "standing", fallenColumn: "low", statue: "standing", fallenStatue: "low", rubble: "litter",
  gravestone: "low", openGrave: "floor", cairn: "standing", moonBasin: "low", runestone: "standing", stoneFace: "standing", stoneHand: "standing",
  lavaFace: "standing", throne: "low", dais: "floor", rosette: "floor", sigil: "floor", gold: "litter", giantAnvil: "standing", chain: "litter", darkCrystal: "standing",
  // What grows, and what the land made.
  tree: "crown", oak: "crown", deadTree: "crown", palm: "crown", bush: "standing", flowers: "litter", mushroom: "standing", mushrooms: "litter",
  mushroomRing: "litter", giantTrunk: "roof", web: "standing", cocoons: "standing", eggSacs: "standing", boulder: "standing", pebbles: "litter",
  crystals: "standing", crystalShards: "litter", pool: "floor", spring: "floor", geyser: "low", nest: "floor", eggs: "low", feathers: "litter", scorch: "floor",
  lavaCracks: "floor", crevasse: "floor", frozenMammoth: "standing", iceCave: "roof", reeds: "standing", lilies: "litter",
  // What is left of the dead: bones lie among the ribs of the big ones.
  whale: "low", dragon: "low", mammoth: "low", body: "litter", bones: "litter", bigSkull: "low", tusk: "litter",
};

export const LANDMARK_LAYER: Record<LandmarkType, Layer> = {
  fountain: "standing", well: "standing", marketStall: "roof", lighthouse: "tower", campfire: "low", signpost: "standing",
};

/** A felled tree is a stump: see STUMP_LAYER. */
export const WORK_LAYER: Record<WorkObjectType, Layer> = {
  choppableTree: "crown", oreRock: "standing", iceSpot: "litter", furnace: "standing", fireplace: "standing", brewingKettle: "standing",
};
export const STUMP_LAYER: Layer = SCENERY_LAYER.stump;

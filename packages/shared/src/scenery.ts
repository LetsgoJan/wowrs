import { TILE_SIZE } from "./constants";
import { BATTLE_MAP } from "./fortyPaces";
import { STARTING_ZONE_MAP } from "./startingZone";
import type { GameMap } from "./map";
import { FRELYORD_MAP, TOWN_MAP } from "./maps";
import type { Circle } from "./movement";
import { FRELYORD_SCENERY, TOWN_SCENERY, type Spot } from "./sceneryPlaces";

/**
 * What stands on the places of the maps to look at (see Zones in docs/DESIGN.md): huts, boats, statues, skeletons, and so on. Where
 * everything stands is in sceneryPlaces.ts, how it looks in the client. Nothing moves through what is solid (SOLID); everything walks
 * over or under the rest.
 */

type Solid = readonly (readonly [x: number, y: number, radius: number])[];
/** Circles in a row from one point to another, so close to each other that a ball slides along them. */
const row = (x1: number, y1: number, x2: number, y2: number, radius: number): Solid => {
  const count = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / Math.max(7, radius)));
  return Array.from({ length: count + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / count, y1 + ((y2 - y1) * i) / count, radius] as const);
};
const round = (radius: number): Solid => [[0, 0, radius]];

/** Every type, with its shape for the rules: circles around its middle, before it is turned and scaled. None: nothing stops there. */
export const SOLID = {
  // What people built.
  windmill: round(59),
  hut: round(41),
  stiltHut: [[0, 0, 40], [-22, -18, 23], [22, -18, 23], [-22, 18, 23], [22, 18, 23]],
  treehouse: round(50),
  witchHut: [...row(-26, 0, 26, 0, 38), [56, 1, 13]],
  goblinHut: round(39),
  yurt: round(48),
  tent: row(-16, 0, 14, 0, 23),
  watchPlatform: round(29),
  tower: [[0, 0, 60], [50, 42, 13]],
  crypt: [...row(-24, -6, 24, -6, 36), [-26, 26, 11], [26, 26, 11]],
  mineMouth: [...row(-24, -30, 22, -30, 9), ...row(-24, 30, 22, 30, 9), [-20, 0, 28], [4, 0, 22]],
  crane: [[0, 0, 24], [66, 0, 12]],
  gateDoors: [],
  gibbet: round(13),
  scarecrow: round(8),
  hayBale: row(-7, 0, 7, 0, 12),
  fence: row(-28, 0, 28, 0, 4),
  ropeBridge: [],
  altarFloor: [],
  spikes: row(-26, 0, 26, 0, 9),
  cart: row(-14, 0, 8, 0, 15),
  wagon: row(-22, 0, 20, 0, 21),
  crate: round(12),
  barrel: round(9),
  barrels: [[-11, -7, 9], [9, -10, 9], [2, 12, 11]],
  chest: row(-6, 0, 6, 0, 9),
  logPile: row(-20, 0, 20, 0, 20),
  log: row(-32, 0, 32, 0, 7),
  stump: round(12),
  sawhorse: row(-22, 0, 22, 0, 10),
  table: row(-14, 0, 14, 0, 15),
  bench: row(-13, 0, 13, 0, 6),
  lantern: round(6),
  brazier: round(11),
  campfire: round(17),
  bonfire: round(34),
  signpost: round(5),
  banner: round(5),
  rug: [],
  target: row(0, -11, 0, 11, 6),
  weaponRack: row(-24, 0, 24, 0, 6),
  dummy: round(9),
  flowerBed: row(-12, 0, 12, 0, 14),
  garden: [],
  cauldron: round(21),
  totem: round(14),
  skullPole: round(6),
  hideRack: row(-24, 0, 24, 0, 8),
  net: [],
  fishRack: row(-28, 0, 28, 0, 10),
  well: round(21),
  rails: [],
  minecart: row(-9, 0, 9, 0, 13),
  orePile: round(27),
  cutBlocks: row(-10, 0, 10, 0, 19),
  ladder: [],
  clothesline: [[-36, 0, 4], [36, 0, 4]],
  trough: row(-15, 0, 15, 0, 9),
  horse: [...row(-14, 0, 8, 0, 11), [26, 0, 6]],
  stairs: [],
  brokenPlanks: [],
  smoke: [],
  // On the water and what it washed ashore.
  pirateShip: [...row(-96, 0, 84, 0, 36), [106, 0, 20]],
  sunkenShip: [...row(-88, 0, 76, 0, 34), [98, 0, 18]],
  wreckBow: [...row(-14, 0, 16, 0, 36), [-40, -28, 11], [-40, 28, 11], [42, 0, 22], [66, 0, 12]],
  wreckStern: [...row(-32, 0, 8, 0, 36), [34, -24, 12], [30, 24, 13]],
  fallenMast: [],
  ribs: row(-50, 0, 50, 0, 5),
  rowboat: [...row(-22, 0, 12, 0, 13), [26, 0, 8]],
  canoe: row(-30, 0, 30, 0, 8),
  raft: row(-20, 0, 20, 0, 28),
  cannon: round(9),
  bollard: round(7),
  tidePool: [],
  shells: [],
  harp: round(19),
  seaRock: round(25),
  tentacle: [],
  abyss: [],
  help: [],
  redCross: [],
  digSite: [],
  // Of stone.
  menhir: round(17),
  trilithon: [[-26, 0, 15], [26, 0, 15]],
  slab: row(-20, 0, 20, 0, 22),
  column: round(15),
  fallenColumn: [[-44, 0, 15], ...row(-14, 0, 46, 3, 13)],
  statue: round(20),
  fallenStatue: [[-38, 0, 18], ...row(-12, 0, 44, 2, 12)],
  rubble: [],
  gravestone: [[0, -12, 10]],
  openGrave: [],
  cairn: round(21),
  moonBasin: round(66),
  runestone: round(12),
  stoneFace: round(60),
  stoneHand: [[-6, 2, 24], [26, 0, 20]],
  lavaFace: round(64),
  throne: [[0, 0, 38], [-24, -8, 28], [24, -8, 28]],
  dais: [],
  rosette: [],
  sigil: [],
  gold: [],
  giantAnvil: row(-36, 0, 36, 0, 30),
  chain: [],
  darkCrystal: round(13),
  // What grows, and what the land made.
  tree: round(27),
  oak: round(84),
  deadTree: round(15),
  palm: round(9),
  bush: round(15),
  flowers: [],
  mushroom: [[0, 0, 37], [33, 25, 11]],
  mushrooms: [],
  mushroomRing: [],
  giantTrunk: [...row(-132, -33, 134, -31, 14), ...row(-132, 33, 134, 31, 14)],
  web: [],
  cocoons: [],
  eggSacs: [],
  boulder: [[-2, -2, 29], [25, 18, 10]],
  pebbles: [],
  crystals: round(28),
  crystalShards: [],
  pool: [],
  spring: [],
  geyser: round(15),
  nest: [],
  eggs: [],
  feathers: [],
  scorch: [],
  lavaCracks: [],
  crevasse: [],
  frozenMammoth: row(-34, 0, 34, 0, 48),
  iceCave: [[-43, 0, 38], ...row(-20, -48, 36, -40, 18), ...row(-20, 48, 36, 40, 18), [0, 0, 24]],
  reeds: [],
  lilies: [],
  // What is left of the dead.
  whale: [...row(-160, 0, 70, 0, 7), ...row(84, 0, 128, 0, 23), [150, 0, 13]],
  dragon: [...row(-118, 0, 120, 0, 9), ...row(140, 0, 184, 0, 24), ...row(206, 0, 244, 0, 14)],
  mammoth: [...row(-68, 0, 26, 0, 9), [50, 0, 25]],
  body: [],
  bones: [],
  bigSkull: [[0, 0, 24], [26, 0, 13]],
  tusk: [],
} as const satisfies Record<string, Solid>;
export type SceneryType = keyof typeof SOLID;
export const SCENERY_TYPES = Object.keys(SOLID) as SceneryType[];

export interface Scenery {
  type: SceneryType;
  /** Its middle (units). */
  x: number;
  y: number;
  /** How it is turned (radians). */
  angle: number;
  /** How big it is, 1 is as it is drawn. */
  scale: number;
  /** Which of its looks it has. */
  look: number;
}

/** The scenery of one place, whose middle is this tile. */
export const placed = ([tileX, tileY]: readonly [number, number], spots: readonly Spot[]): Scenery[] =>
  spots.map(([type, x, y, look = 0, degrees = 0, scale = 1]) => ({
    type,
    x: (tileX + x + 0.5) * TILE_SIZE,
    y: (tileY + y + 0.5) * TILE_SIZE,
    angle: (degrees * Math.PI) / 180,
    scale,
    look,
  }));

/** The circles of one object that nothing can move through. */
export function sceneryShape(o: Scenery): Circle[] {
  const [cos, sin] = [Math.cos(o.angle) * o.scale, Math.sin(o.angle) * o.scale];
  return SOLID[o.type].map(([x, y, radius]) => ({ x: o.x + x * cos - y * sin, y: o.y + x * sin + y * cos, radius: radius * o.scale }));
}

const TOWN = TOWN_SCENERY.flatMap(([, middle, spots]) => placed(middle, spots));
const FRELYORD = FRELYORD_SCENERY.flatMap(([, middle, spots]) => placed(middle, spots));

/** The fight with the sea is in a copy of the fishing village. */
const BATTLE = TOWN_SCENERY.filter(([name]) => name === "Fishing village").flatMap(([, middle, spots]) => placed(middle, spots));

export function mapScenery(map: GameMap): readonly Scenery[] {
  return map === TOWN_MAP || map === STARTING_ZONE_MAP ? TOWN : map === BATTLE_MAP ? BATTLE : map === FRELYORD_MAP ? FRELYORD : [];
}

const obstacles = new Map<readonly Scenery[], Circle[]>();
/** Everything of the scenery that nothing can move through. */
export function sceneryObstacles(map: GameMap): readonly Circle[] {
  const scenery = mapScenery(map);
  let found = obstacles.get(scenery);
  if (!found) obstacles.set(scenery, (found = scenery.flatMap(sceneryShape)));
  return found;
}

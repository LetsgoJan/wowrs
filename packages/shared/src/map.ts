import { TILE_SIZE } from "./constants";

/**
 * A map is a grid of tiles. Every map is drawn as an image (docs/frelyord.png for Frelyord,
 * docs/town.png for the starter town; one pixel per tile) and converted to tile codes by
 * scripts/generateMap.ts.
 */

export const TERRAINS = [
  "water",
  "ground",
  "stone",
  "rock",
  "darkGrass",
  "lightGrass",
  "grass",
  "forest",
  "hotFloor",
  "superHotFloor",
  "inactiveVolcano",
  "activeVolcano",
  "lava",
  "snowyMountain",
  "snow",
  "snowyGround",
  "sand",
  "dune",
  "shingle",
  "chalkCliff",
  "heath",
  "bog",
  "mudflat",
  "saltMarsh",
  "grainField",
  "birchWood",
  "pineWood",
  "ancientWood",
  "charredWood",
  "moss",
  "fernField",
  "ashGround",
  "swampWood",
  "reedBed",
  "duckweed",
  "thornScrub",
  "tallGrass",
  "drySteppe",
  "flowerMeadow",
  "basaltColumns",
  "cinderField",
  "sulfurGround",
  "lavaCrust",
  "obsidianField",
  "tundra",
  "snowyPineWood",
  "icefall",
  "screeSlope",
  "mountainMeadow",
  "layeredRock",
  "masonry",
  "flagstones",
  "ploughedField",
  "shallowWater",
  "house",
  "woodenWall",
  "gate",
  "pier",
  "ship",
  "door",
  "frozenLake",
  "floorboards",
  "innerWall",
  "innerDoor",
  "furniture",
] as const;
export type Terrain = (typeof TERRAINS)[number];

/** Special points on the map. A marker tile looks like (and is) the terrain around it. */
export const MARKERS = [
  "natureAltar",
  "airAltar",
  "lavaAltar",
  "fireAltar",
  "iceAltar",
  "waterAltar",
  "earthAltar",
  "goblinSpawn",
  "frogSpawn",
  "entSpawn",
  "crowSpawn",
  "wolfSpawn",
  "gollumSpawn",
  "lavaGollumSpawn",
  "babyGiantSpawn",
  "giantSpawn",
  "snowFoxSpawn",
  "frostWraithSpawn",
  "yetiSpawn",
  "mammothSpawn",
  "crabSpawn",
  "turtleSpawn",
  "waterSpiritSpawn",
  "seaLionSpawn",
  "sharkSpawn",
  "mosquitoSpawn",
  "leechSpawn",
  "swampToadSpawn",
  "bogTrollSpawn",
  "wizardSpawn",
  "hydraSpawn",
  "fireSpitter",
  "playerSpawn",
  "newcomerSpawn",
  "newcomerWizardSpawn",
  "choppableTree",
  "oreRock",
  "iceSpot",
  "furnace",
  "fireplace",
  "brewingKettle",
  "fishBasket",
  "woodpile",
  "oreCart",
  "oreCrate",
  "barRack",
  "meatBarrel",
  "servingTable",
  "iceSled",
  "maltSacks",
  "aleCart",
  "fisherSpawn",
  "woodcutterSpawn",
  "minerSpawn",
  "smithSpawn",
  "cookSpawn",
  "iceSawyerSpawn",
  "brewerSpawn",
  "babyGoblinSpawn",
  "babyCrowSpawn",
  "babySnowFoxSpawn",
  "babyCrabSpawn",
  "babyMosquitoSpawn",
  "mountainGoatSpawn",
  "harpySpawn",
  "snowLeopardSpawn",
  "stormSpiritSpawn",
  "mountainTrollSpawn",
  "stoneGolemSpawn",
  "dragonSpawn",
  "ancientTree",
  "fireImpSpawn",
  "fireElementalSpawn",
  "magmaGolemSpawn",
  "elderEntSpawn",
  "graniteGolemSpawn",
  "highLamp",
  "lowLamp",
  "salamanderSpawn",
  "lavaSerpentSpawn",
  "caveBearSpawn",
  "direBoarSpawn",
  "frostArcherSpawn",
  "marshCrocodileSpawn",
  "griffinSpawn",
  "hellhoundSpawn",
  "obsidianKnightSpawn",
  "basiliskSpawn",
  "giantSpiderSpawn",
  "iceGolemSpawn",
  "sirenSpawn",
  "djinnSpawn",
  "phoenixSpawn",
  "emberWyrmSpawn",
  "burrowerSpawn",
  "forestGuardianSpawn",
  "sabertoothSpawn",
  "seaSerpentSpawn",
  "thunderbirdSpawn",
  "infernoTitanSpawn",
  "volcanoColossusSpawn",
  "mountainKingSpawn",
  "wyvernSpawn",
  "frostGiantSpawn",
  "krakenSpawn",
  "tempestLordSpawn",
] as const;
export type Marker = (typeof MARKERS)[number];

export type MapItem = Terrain | Marker;

/** Balls cannot move through these terrains. */
export const BLOCKING_TERRAINS: ReadonlySet<Terrain> = new Set<Terrain>([
  "water",
  "rock",
  "chalkCliff",
  "forest",
  "swampWood",
  "thornScrub",
  "basaltColumns",
  "layeredRock",
  "masonry",
  "snowyPineWood",
  "icefall",
  "birchWood",
  "pineWood",
  "ancientWood",
  "charredWood",
  "inactiveVolcano",
  "activeVolcano",
  "lava",
  "snowyMountain",
  "house",
  "woodenWall",
  "ship",
  "door",
  "innerWall",
  "innerDoor",
  "furniture",
]);

/**
 * Whether a character can be a tile code in the map data: one character that is a single UTF-16
 * unit (so string indexes and lengths count tiles), not a digit (digits are the counts of the
 * run-length encoding), and not a quote, backslash, control or whitespace character (they would
 * need escaping in the generated source). Any other Unicode character works, e.g. "α" or "Ä".
 */
export function isValidMapCode(code: string): boolean {
  if (code.length !== 1) return false;
  const unit = code.charCodeAt(0);
  if (unit >= 0xd800 && unit <= 0xdfff) return false; // half of a surrogate pair
  return !/[\d"'`\\\s\p{C}]/u.test(code);
}

/** Legend of the map image: pixel color -> item, and the one-character code used in the map data (see isValidMapCode). */
export const MAP_LEGEND: readonly { item: MapItem; color: string; code: string }[] = [
  { item: "water", color: "#0072ff", code: "w" },
  { item: "ground", color: "#745e24", code: "g" },
  { item: "stone", color: "#484746", code: "s" },
  { item: "rock", color: "#000000", code: "r" },
  { item: "darkGrass", color: "#093916", code: "d" },
  { item: "lightGrass", color: "#14e70f", code: "l" },
  { item: "grass", color: "#21a81e", code: "a" },
  { item: "forest", color: "#4e4a07", code: "f" },
  { item: "hotFloor", color: "#3b0511", code: "h" },
  { item: "superHotFloor", color: "#840823", code: "H" },
  { item: "inactiveVolcano", color: "#1f090e", code: "v" },
  { item: "activeVolcano", color: "#843c26", code: "V" },
  { item: "lava", color: "#f17611", code: "L" },
  { item: "snowyMountain", color: "#818181", code: "m" },
  { item: "snow", color: "#ffffff", code: "n" },
  { item: "snowyGround", color: "#e0e0e0", code: "o" },
  { item: "sand", color: "#fffb00", code: "b" },
  { item: "dune", color: "#d9b85c", code: "Ж" },
  { item: "shingle", color: "#a39c92", code: "Ш" },
  { item: "chalkCliff", color: "#f4f0e4", code: "Щ" },
  { item: "heath", color: "#96628f", code: "Ю" },
  { item: "bog", color: "#3a2d22", code: "Я" },
  { item: "mudflat", color: "#85745e", code: "Б" },
  { item: "saltMarsh", color: "#8b8f5a", code: "Д" },
  { item: "grainField", color: "#e2ba50", code: "З" },
  { item: "birchWood", color: "#7d7a3a", code: "И" },
  { item: "pineWood", color: "#1c4a3f", code: "Л" },
  { item: "ancientWood", color: "#2d3b12", code: "Ц" },
  { item: "charredWood", color: "#1a1614", code: "Ф" },
  { item: "moss", color: "#6b7430", code: "У" },
  { item: "fernField", color: "#2f7d52", code: "Э" },
  { item: "ashGround", color: "#8e8882", code: "Ъ" },
  { item: "swampWood", color: "#35483f", code: "Ы" },
  { item: "reedBed", color: "#a3a03c", code: "Ь" },
  { item: "duckweed", color: "#7ea24a", code: "Є" },
  { item: "thornScrub", color: "#5e6a2a", code: "Џ" },
  { item: "tallGrass", color: "#b3a14e", code: "Ґ" },
  { item: "drySteppe", color: "#c9ac74", code: "Ї" },
  { item: "flowerMeadow", color: "#8fb04a", code: "Ў" },
  { item: "basaltColumns", color: "#6f6d75", code: "Ђ" },
  { item: "cinderField", color: "#574b47", code: "Ѓ" },
  { item: "sulfurGround", color: "#c4b13c", code: "Ћ" },
  { item: "lavaCrust", color: "#2b2b36", code: "Ќ" },
  { item: "obsidianField", color: "#4b3f78", code: "Љ" },
  { item: "tundra", color: "#9c8466", code: "Њ" },
  { item: "snowyPineWood", color: "#5b8a80", code: "Қ" },
  { item: "icefall", color: "#5a9fc4", code: "Җ" },
  { item: "screeSlope", color: "#b8a68e", code: "Ұ" },
  { item: "mountainMeadow", color: "#86a860", code: "Ғ" },
  { item: "layeredRock", color: "#7a5c48", code: "Ң" },
  { item: "masonry", color: "#5f5d62", code: "Ҳ" },
  { item: "flagstones", color: "#8a867c", code: "Ҷ" },
  { item: "ploughedField", color: "#5c4028", code: "Ӯ" },
  { item: "shallowWater", color: "#4cc8b5", code: "c" },
  { item: "house", color: "#a0522d", code: "#" },
  { item: "woodenWall", color: "#5d3a1a", code: "|" },
  { item: "gate", color: "#8a5a2b", code: "Π" },
  { item: "pier", color: "#c19a6b", code: "=" },
  { item: "ship", color: "#6b4226", code: "^" },
  { item: "door", color: "#7b3f00", code: "+" },
  { item: "frozenLake", color: "#a5f2f3", code: "~" },
  // Only inside houses (see interiors.ts), not in the map images.
  { item: "floorboards", color: "#a47448", code: "{" },
  { item: "innerWall", color: "#4a4744", code: "}" },
  { item: "innerDoor", color: "#6b3a12", code: "[" },
  { item: "furniture", color: "#6a4a2e", code: "]" },
  { item: "natureAltar", color: "#d900ff", code: "A" },
  { item: "airAltar", color: "#991fb1", code: "M" },
  { item: "lavaAltar", color: "#bb2cb6", code: "N" },
  { item: "fireAltar", color: "#bd5dbe", code: "O" },
  { item: "iceAltar", color: "#d063d4", code: "Y" },
  { item: "waterAltar", color: "#bc18e5", code: "q" },
  { item: "earthAltar", color: "#9513d9", code: "y" },
  { item: "goblinSpawn", color: "#564714", code: "B" },
  { item: "frogSpawn", color: "#bff4b3", code: "F" },
  { item: "entSpawn", color: "#acd4a2", code: "E" },
  { item: "crowSpawn", color: "#bca3c1", code: "C" },
  { item: "wolfSpawn", color: "#982d92", code: "W" },
  { item: "gollumSpawn", color: "#5f2f69", code: "G" },
  { item: "lavaGollumSpawn", color: "#921893", code: "K" },
  { item: "babyGiantSpawn", color: "#b880ce", code: "J" },
  { item: "giantSpawn", color: "#4c0c63", code: "I" },
  { item: "snowFoxSpawn", color: "#c8e6f0", code: "S" },
  { item: "frostWraithSpawn", color: "#9ec9ff", code: "T" },
  { item: "yetiSpawn", color: "#6a8fa8", code: "U" },
  { item: "mammothSpawn", color: "#5c4a3d", code: "Z" },
  { item: "crabSpawn", color: "#ac2bb8", code: "R" },
  { item: "turtleSpawn", color: "#a318b0", code: "D" },
  { item: "waterSpiritSpawn", color: "#af38cc", code: "i" },
  { item: "seaLionSpawn", color: "#a91ecc", code: "j" },
  { item: "sharkSpawn", color: "#b012d7", code: "k" },
  { item: "mosquitoSpawn", color: "#8a1dc2", code: "e" },
  { item: "leechSpawn", color: "#9e43cc", code: "p" },
  { item: "swampToadSpawn", color: "#a325e4", code: "t" },
  { item: "bogTrollSpawn", color: "#b348eb", code: "u" },
  { item: "hydraSpawn", color: "#7e14b4", code: "z" },
  { item: "fireSpitter", color: "#f1e311", code: "X" },
  { item: "playerSpawn", color: "#e879d6", code: "P" },
  { item: "wizardSpawn", color: "#6a1b9a", code: "x" },
  { item: "newcomerSpawn", color: "#d65fc4", code: "Φ" },
  { item: "newcomerWizardSpawn", color: "#7b2fb0", code: "Ω" },
  { item: "choppableTree", color: "#2e7d32", code: "%" },
  { item: "oreRock", color: "#8c6239", code: "*" },
  { item: "iceSpot", color: "#66d9ff", code: "@" },
  { item: "furnace", color: "#ff5a00", code: "&" },
  { item: "fireplace", color: "#ff9a3c", code: "!" },
  { item: "brewingKettle", color: "#b87333", code: "$" },
  { item: "fishBasket", color: "#c8a165", code: "(" },
  { item: "woodpile", color: "#8b5a2b", code: ")" },
  { item: "oreCart", color: "#707070", code: "," },
  { item: "oreCrate", color: "#9c7a54", code: "-" },
  { item: "barRack", color: "#556b7d", code: "." },
  { item: "meatBarrel", color: "#a0413c", code: "/" },
  { item: "servingTable", color: "#d2b48c", code: ":" },
  { item: "iceSled", color: "#b0e0ff", code: ";" },
  { item: "maltSacks", color: "#e6c98a", code: "<" },
  { item: "aleCart", color: "#7a4b2a", code: ">" },
  { item: "fisherSpawn", color: "#f5a3c7", code: "α" },
  { item: "woodcutterSpawn", color: "#f7b2d0", code: "β" },
  { item: "minerSpawn", color: "#e89ac0", code: "γ" },
  { item: "smithSpawn", color: "#f0a0b8", code: "δ" },
  { item: "cookSpawn", color: "#fbc0d8", code: "ε" },
  { item: "iceSawyerSpawn", color: "#e6a8d8", code: "ζ" },
  { item: "brewerSpawn", color: "#f2b8c8", code: "η" },
  { item: "babyGoblinSpawn", color: "#66561a", code: "θ" },
  { item: "babyCrowSpawn", color: "#c9b3cd", code: "ι" },
  { item: "babySnowFoxSpawn", color: "#d6eef6", code: "κ" },
  { item: "babyCrabSpawn", color: "#b83fc4", code: "λ" },
  { item: "babyMosquitoSpawn", color: "#9a32cf", code: "μ" },
  { item: "ancientTree", color: "#1e5b2a", code: "ν" },
  { item: "mountainGoatSpawn", color: "#cdb89a", code: "ξ" },
  { item: "harpySpawn", color: "#a04a7d", code: "ο" },
  { item: "snowLeopardSpawn", color: "#8fa3c4", code: "π" },
  { item: "stormSpiritSpawn", color: "#5a4fd0", code: "ρ" },
  { item: "mountainTrollSpawn", color: "#3f7052", code: "σ" },
  { item: "stoneGolemSpawn", color: "#93877a", code: "τ" },
  { item: "dragonSpawn", color: "#c1121f", code: "υ" },
  { item: "fireImpSpawn", color: "#ff7043", code: "ψ" },
  { item: "fireElementalSpawn", color: "#ff3d00", code: "ω" },
  { item: "magmaGolemSpawn", color: "#bf360c", code: "Γ" },
  { item: "elderEntSpawn", color: "#33691e", code: "Δ" },
  { item: "graniteGolemSpawn", color: "#9e9e9e", code: "Θ" },
  { item: "highLamp", color: "#8f6910", code: "Λ" },
  { item: "lowLamp", color: "#c49832", code: "Ξ" },
  { item: "salamanderSpawn", color: "#104081", code: "Ā" },
  { item: "lavaSerpentSpawn", color: "#3587b6", code: "Ă" },
  { item: "caveBearSpawn", color: "#5aceeb", code: "Ą" },
  { item: "direBoarSpawn", color: "#7f61a8", code: "Ć" },
  { item: "frostArcherSpawn", color: "#a4a8dd", code: "Ĉ" },
  { item: "marshCrocodileSpawn", color: "#c9ef9a", code: "Ċ" },
  { item: "griffinSpawn", color: "#2682cf", code: "Č" },
  { item: "hellhoundSpawn", color: "#4bc98c", code: "Ď" },
  { item: "obsidianKnightSpawn", color: "#705cc1", code: "Đ" },
  { item: "basiliskSpawn", color: "#95a3f6", code: "Ē" },
  { item: "giantSpiderSpawn", color: "#baeab3", code: "Ĕ" },
  { item: "iceGolemSpawn", color: "#177de8", code: "Ė" },
  { item: "sirenSpawn", color: "#3cc4a5", code: "Ę" },
  { item: "djinnSpawn", color: "#6157da", code: "Ě" },
  { item: "phoenixSpawn", color: "#869e97", code: "Ĝ" },
  { item: "emberWyrmSpawn", color: "#abe5cc", code: "Ğ" },
  { item: "burrowerSpawn", color: "#d07889", code: "Ġ" },
  { item: "forestGuardianSpawn", color: "#2dbfbe", code: "Ģ" },
  { item: "sabertoothSpawn", color: "#5252f3", code: "Ĥ" },
  { item: "seaSerpentSpawn", color: "#7799b0", code: "Ħ" },
  { item: "thunderbirdSpawn", color: "#9ce0e5", code: "Ĩ" },
  { item: "infernoTitanSpawn", color: "#c173a2", code: "Ī" },
  { item: "volcanoColossusSpawn", color: "#1ebad7", code: "Ĭ" },
  { item: "mountainKingSpawn", color: "#434d94", code: "Į" },
  { item: "wyvernSpawn", color: "#6894c9", code: "İ" },
  { item: "frostGiantSpawn", color: "#8ddb86", code: "Ĳ" },
  { item: "krakenSpawn", color: "#b26ebb", code: "Ĵ" },
  { item: "tempestLordSpawn", color: "#d7b5f0", code: "Ķ" },
];

/** Colors to draw the terrain with (the colors of the legend). */
export const TERRAIN_COLORS = Object.fromEntries(
  TERRAINS.map((t) => [t, MAP_LEGEND.find((l) => l.item === t)!.color]),
) as Record<Terrain, string>;

const ITEM_BY_CODE = new Map(MAP_LEGEND.map((l) => [l.code, l.item]));

function isTerrain(item: MapItem): item is Terrain {
  return (TERRAINS as readonly string[]).includes(item);
}

export interface MapMarker {
  type: Marker;
  tileX: number;
  tileY: number;
}

export interface GameMap {
  /** Size in tiles. */
  width: number;
  height: number;
  /** Terrain per tile, row by row. */
  terrain: Terrain[];
  markers: MapMarker[];
  /** Nothing can move out of this part of the map (world units); without it, the whole map. */
  bounds?: Bounds;
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Run-length encoding of tile codes: every code is followed by its count (omitted when 1). */
export function encodeRle(codes: string): string {
  let out = "";
  for (let i = 0; i < codes.length; ) {
    let j = i;
    while (j < codes.length && codes[j] === codes[i]) j++;
    out += codes[i] + (j - i > 1 ? String(j - i) : "");
    i = j;
  }
  return out;
}

export function decodeRle(rle: string): string {
  let out = "";
  for (const [, code, count] of rle.matchAll(/(\D)(\d*)/g)) out += code.repeat(count ? Number(count) : 1);
  return out;
}

/**
 * Builds a map from one code per tile (row by row). A marker tile gets the most
 * common terrain among its 8 neighbours (ties: the first in TERRAINS; none: ground).
 * There must be exactly one player spawn.
 */
export function parseMap(width: number, height: number, codes: string): GameMap {
  if (codes.length !== width * height) {
    throw new Error(`map data has ${codes.length} tiles, expected ${width} x ${height}`);
  }
  const items = [...codes].map((code, i) => {
    const item = ITEM_BY_CODE.get(code);
    if (!item) throw new Error(`unknown map code "${code}" at tile (${i % width}, ${Math.floor(i / width)})`);
    return item;
  });

  const markers: MapMarker[] = [];
  const terrain = items.map((item, i) => {
    if (isTerrain(item)) return item;
    const tileX = i % width;
    const tileY = Math.floor(i / width);
    markers.push({ type: item, tileX, tileY });
    return surroundingTerrain(items, width, height, tileX, tileY);
  });

  const playerSpawns = markers.filter((m) => m.type === "playerSpawn").length;
  if (playerSpawns !== 1) throw new Error(`the map needs exactly one player spawn, found ${playerSpawns}`);
  return { width, height, terrain, markers };
}

function surroundingTerrain(items: MapItem[], width: number, height: number, tileX: number, tileY: number): Terrain {
  const counts = new Map<Terrain, number>();
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = tileX + dx;
      const y = tileY + dy;
      if ((dx === 0 && dy === 0) || x < 0 || y < 0 || x >= width || y >= height) continue;
      const item = items[y * width + x];
      if (isTerrain(item)) counts.set(item, (counts.get(item) ?? 0) + 1);
    }
  }
  let best: Terrain = "ground";
  let bestCount = 0;
  for (const t of TERRAINS) {
    const count = counts.get(t) ?? 0;
    if (count > bestCount) {
      best = t;
      bestCount = count;
    }
  }
  return best;
}

/** Terrain of a tile, or null outside the map. */
export function terrainAt(map: GameMap, tileX: number, tileY: number): Terrain | null {
  if (tileX < 0 || tileY < 0 || tileX >= map.width || tileY >= map.height) return null;
  return map.terrain[tileY * map.width + tileX];
}

/** Can balls not move through this tile? Outside the map is not blocked (the world edge stops balls). */
export function isBlocked(map: GameMap, tileX: number, tileY: number): boolean {
  const t = terrainAt(map, tileX, tileY);
  return t !== null && BLOCKING_TERRAINS.has(t);
}

/** World coordinate of the center of a tile (works for x and y). */
export function tileCenter(tile: number): number {
  return (tile + 0.5) * TILE_SIZE;
}

/** Size of the world in units. */
export function worldSize(map: GameMap): { width: number; height: number } {
  return { width: map.width * TILE_SIZE, height: map.height * TILE_SIZE };
}

/** Where balls can be on a map: its `bounds`, or all of it. */
export function mapBounds(map: GameMap): Bounds {
  const { width, height } = worldSize(map);
  return map.bounds ?? { left: 0, top: 0, right: width, bottom: height };
}

/**
 * The town within its wall (see Starter town in docs/DESIGN.md): per tile 1 when it lies inside the wooden wall around the
 * player spawn, or is a gate in it; null when the player spawn is not inside a closed wall (a map without a town).
 */
export function walledTiles(map: GameMap): Uint8Array | null {
  let walled = knownWalled.get(map);
  if (walled === undefined) knownWalled.set(map, (walled = findWalledTiles(map)));
  return walled;
}

/** Worked out once per map. */
const knownWalled = new WeakMap<GameMap, Uint8Array | null>();

function findWalledTiles(map: GameMap): Uint8Array | null {
  const spawn = map.markers.find((m) => m.type === "playerSpawn");
  if (!spawn) return null;
  const inside = new Uint8Array(map.width * map.height);
  const stack = [spawn.tileY * map.width + spawn.tileX];
  inside[stack[0]] = 1;
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % map.width;
    const y = (i - x) / map.width;
    if (x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1) return null; // it is not closed
    for (const n of [i - 1, i + 1, i - map.width, i + map.width]) {
      const t = map.terrain[n];
      if (inside[n] || t === "woodenWall" || t === "gate") continue;
      inside[n] = 1;
      stack.push(n);
    }
  }
  map.terrain.forEach((t, i) => {
    if (t === "gate") inside[i] = 1;
  });
  return inside;
}

/** Where players appear: the center of the player spawn tile. */
export function playerSpawnPoint(map: GameMap): { x: number; y: number } {
  const spawn = map.markers.find((m) => m.type === "playerSpawn")!;
  return { x: tileCenter(spawn.tileX), y: tileCenter(spawn.tileY) };
}

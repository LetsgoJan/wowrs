import { CREW_INFO, CREW_JOBS, EXPLORE_CELL, FRELYORD_MAP, INTERIORS, QUEST_IDS, QUEST_STARTS, TILE_SIZE, isExplored, isInterior, TOWN_MAP, ZONES, mapPlaceLabels, placeNameAt, type Explored, type GameMap, type MapId, type MapPlayersReply, type QuestId, type Terrain, type ZoneName } from "@prymoris/shared";

/**
 * What is on the map in the menu (see World map in docs/DESIGN.md): a rough version of the map of the
 * town, made from its tiles, with trees, mountains and names on it; and on a second tab the same of Frelyord, but only
 * what the player explored. worldMapDrawing.ts draws it.
 */

/** The map of the first tab. */
export const WORLD_MAP_ID: MapId = "town";

/** The tabs of the window: the town and the lands around it, and Frelyord. */
export const MAP_TABS = ["town", "frelyord"] as const;
export type MapTab = (typeof MAP_TABS)[number];

/** The map of a tab. */
export function tabMap(tab: MapTab): GameMap {
  return tab === "town" ? TOWN_MAP : FRELYORD_MAP;
}

/** The tab that opens first: the one of the map the player is on (the town for who is not in the game). */
export function tabFor(player: Whereabouts | null): MapTab {
  return player?.mapId === "frelyord" ? "frelyord" : "town";
}

/** The kinds of land on the rough map. Fire is only drawn west of FIRE_WEST on the map of the town. */
export const LANDS = ["sea", "shallow", "sand", "dune", "shingle", "chalk", "grass", "meadow", "moor", "heath", "bog", "mud", "marsh", "field", "forest", "birch", "pines", "oldWood", "burntWood", "moss", "ferns", "swamp", "reeds", "straw", "steppe", "flowers", "scrub", "rock", "stone", "snow", "ice", "road", "house", "pier", "ash", "lava", "cinder", "sulfur", "basalt", "glass", "tundra", "whitePines", "scree", "alp", "crag"] as const;
export type Land = (typeof LANDS)[number];

const LAND_OF: Record<Terrain, Land> = {
  water: "sea",
  shallowWater: "shallow",
  sand: "sand",
  dune: "dune",
  shingle: "shingle",
  chalkCliff: "chalk",
  grass: "grass",
  lightGrass: "meadow",
  darkGrass: "moor",
  heath: "heath",
  bog: "bog",
  mudflat: "mud",
  saltMarsh: "marsh",
  grainField: "field",
  forest: "forest",
  birchWood: "birch",
  pineWood: "pines",
  ancientWood: "oldWood",
  charredWood: "burntWood",
  moss: "moss",
  fernField: "ferns",
  ashGround: "ash",
  swampWood: "swamp",
  reedBed: "reeds",
  duckweed: "reeds",
  thornScrub: "scrub",
  tallGrass: "straw",
  drySteppe: "steppe",
  flowerMeadow: "flowers",
  basaltColumns: "basalt",
  cinderField: "cinder",
  sulfurGround: "sulfur",
  lavaCrust: "ash",
  obsidianField: "glass",
  tundra: "tundra",
  snowyPineWood: "whitePines",
  icefall: "ice",
  screeSlope: "scree",
  mountainMeadow: "alp",
  layeredRock: "crag",
  masonry: "house",
  flagstones: "stone",
  ploughedField: "field",
  rock: "rock",
  stone: "stone",
  snowyMountain: "snow",
  snow: "snow",
  snowyGround: "snow",
  frozenLake: "ice",
  ground: "road",
  house: "house",
  door: "house",
  floorboards: "house",
  innerWall: "house",
  innerDoor: "house",
  furniture: "house",
  woodenWall: "house",
  gate: "road",
  pier: "pier",
  ship: "pier",
  hotFloor: "rock",
  superHotFloor: "rock",
  lava: "rock",
  inactiveVolcano: "rock",
  activeVolcano: "rock",
};

/** In Frelyord, and in the Fire Lands and the Lava Lands, the land of fire has colors of its own. */
const FRELYORD_LAND_OF: Record<Terrain, Land> = {
  ...LAND_OF,
  hotFloor: "ash",
  inactiveVolcano: "ash",
  activeVolcano: "ash",
  superHotFloor: "lava",
  lava: "lava",
};

/** The Fire Lands and the Lava Lands are west of this column (tile) of the map of the town. */
const FIRE_WEST = 900;

/** Narrow things (roads, the river, houses) count for more, or the land around them would swallow them. */
const WEIGHT: Partial<Record<Land, number>> = { road: 2.4, sea: 1.5, stone: 1.5, house: 1.6, pier: 1.6, chalk: 1.6 };

/** Places of the quest, and the nest of the dragon, that the map does not give away (tiles): everything in `hide` within `radius` of the line becomes the land around it. */
const SECRETS: readonly { from: readonly [number, number]; to: readonly [number, number]; radius: number; hide: readonly Land[]; as: Land }[] = [
  // The pirate outpost, with its pier and ship.
  { from: [1802, 1165], to: [1875, 1190], radius: 32, hide: ["road", "stone", "meadow", "house"], as: "grass" },
  { from: [1860, 1190], to: [1925, 1195], radius: 14, hide: ["pier"], as: "sea" },
  // The nest of the dragon, with its pools of lava.
  { from: [360, 486], to: [361, 486], radius: 34, hide: ["lava"], as: "ash" },
  // The wreck on the beach.
  { from: [1555, 1070], to: [1590, 1070], radius: 22, hide: ["pier", "house"], as: "sand" },
];

/** A map of land in cells of CELL x CELL tiles, row by row (indexes of LANDS). */
export interface RoughMap {
  width: number;
  height: number;
  cells: Uint8Array;
}

/** Tiles per cell of the rough map. */
export const CELL = 2;
/** How often a cell is mixed with its neighbours: this makes the borders round. */
const BLURS = 2;

function distanceToLine(x: number, y: number, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number]): number {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
}

/** The land of every tile as the map shows it (indexes of LANDS). */
function shownLand(map: GameMap): Uint8Array {
  const index = Object.fromEntries(LANDS.map((land, i) => [land, i])) as Record<Land, number>;
  const [cold, fire] = [LAND_OF, FRELYORD_LAND_OF].map((of) => Object.fromEntries(Object.entries(of).map(([t, land]) => [t, index[land]])));
  const fireWest = map === TOWN_MAP ? FIRE_WEST : map.width;
  const tiles = new Uint8Array(map.terrain.length);
  for (let i = 0; i < tiles.length; i++) tiles[i] = (i % map.width < fireWest ? fire : cold)[map.terrain[i]];
  if (map !== TOWN_MAP) return tiles;
  for (const { from, to, radius, hide, as } of SECRETS) {
    for (let y = Math.min(from[1], to[1]) - radius; y <= Math.max(from[1], to[1]) + radius; y++) {
      for (let x = Math.min(from[0], to[0]) - radius; x <= Math.max(from[0], to[0]) + radius; x++) {
        if (x < 0 || y < 0 || x >= map.width || y >= map.height || distanceToLine(x, y, from, to) > radius) continue;
        const i = y * map.width + x;
        if (hide.includes(LANDS[tiles[i]])) tiles[i] = index[as];
      }
    }
  }
  return tiles;
}

/** Adds to every cell its neighbours, left and right and then above and below (3 x 3 cells; past the edge the edge itself). */
function blur(values: Float32Array, between: Float32Array, width: number, height: number): void {
  for (let row = 0; row < values.length; row += width) {
    const last = row + width - 1;
    between[row] = 2 * values[row] + values[row + 1];
    for (let i = row + 1; i < last; i++) between[i] = values[i - 1] + values[i] + values[i + 1];
    between[last] = values[last - 1] + 2 * values[last];
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const above = y > 0 ? -width : 0;
    const below = y < height - 1 ? width : 0;
    for (let i = row; i < row + width; i++) values[i] = between[i + above] + between[i] + between[i + below];
  }
}

/** The rough version of a map: every cell gets the land there is most of, in and around it. */
export function roughMap(map: GameMap): RoughMap {
  const width = Math.ceil(map.width / CELL);
  const height = Math.ceil(map.height / CELL);
  const counts = LANDS.map(() => new Float32Array(width * height));
  const weights = LANDS.map((land) => WEIGHT[land] ?? 1);
  const tiles = shownLand(map);
  for (let y = 0, i = 0; y < map.height; y++) {
    const row = Math.floor(y / CELL) * width;
    for (let x = 0; x < map.width; x++, i++) counts[tiles[i]][row + Math.floor(x / CELL)] += weights[tiles[i]];
  }
  const cells = new Uint8Array(width * height);
  const best = new Float32Array(width * height);
  const between = new Float32Array(width * height);
  counts.forEach((count, land) => {
    for (let pass = 0; pass < BLURS; pass++) blur(count, between, width, height);
    for (let i = 0; i < cells.length; i++) {
      if (count[i] <= best[i]) continue;
      best[i] = count[i];
      cells[i] = land;
    }
  });
  return { width, height, cells };
}

/** The land at a place (in tiles) on a rough map, or null outside it. */
export function landAt(rough: RoughMap, tileX: number, tileY: number): Land | null {
  const x = Math.floor(tileX / CELL);
  const y = Math.floor(tileY / CELL);
  if (x < 0 || y < 0 || x >= rough.width || y >= rough.height) return null;
  return LANDS[rough.cells[y * rough.width + x]];
}

/** A place on the map as a part (0 to 1) of its width and height. */
export interface MapPoint {
  x: number;
  y: number;
}

/** Where a place in the world (units) is on the map; a place outside the world is on its edge. */
export function mapPoint(map: GameMap, x: number, y: number): MapPoint {
  const part = (value: number, tiles: number) => Math.max(0, Math.min(1, value / (tiles * TILE_SIZE)));
  return { x: part(x, map.width), y: part(y, map.height) };
}

/** Where a player is: on which map, and where on it (units). */
export interface Whereabouts {
  mapId: MapId;
  x: number;
  y: number;
}

/** The pin for a player (null: not in the game) on a tab, or null when they are not on its map. */
export function pinPoint(player: Whereabouts | null, tab: MapTab = "town"): MapPoint | null {
  const at = onTownMap(player);
  return at?.mapId === tab ? mapPoint(tabMap(tab), at.x, at.y) : null;
}

/** Where a player is on the big maps: inside a house it is at its door in the town. */
export function onTownMap(player: Whereabouts | null): Whereabouts | null {
  if (!player || !isInterior(player.mapId)) return player;
  const { outside } = INTERIORS[player.mapId];
  return { mapId: "town", x: outside.x, y: outside.y };
}

/** The quests that the player can still begin, and where on the map of a tab; `begun`: those it has already. */
export function questMarks(begun: readonly { id: QuestId }[], tab: MapTab = "town"): { id: QuestId; at: MapPoint }[] {
  return QUEST_IDS.filter((id) => QUEST_STARTS[id].mapId === tab && !begun.some((q) => q.id === id)).map((id) => {
    const { x, y } = QUEST_STARTS[id].place;
    return { id, at: mapPoint(tabMap(tab), x, y) };
  });
}

/** The line below the map of a tab. */
export function whereText(inside: Whereabouts | null, tab: MapTab = "town"): string {
  const player = onTownMap(inside);
  if (tab === "frelyord") {
    if (!player) return "Join the game to see what you have explored.";
    if (player.mapId !== "frelyord") return "You are not in Frelyord now. Only what you have explored is on this map.";
    const place = placeNameAt(player.mapId, player.x, player.y);
    return place ? `You are here: ${place}` : "You are here: Frelyord";
  }
  if (!player) return "Join the game to see where you are.";
  if (player.mapId !== WORLD_MAP_ID) return "You are in Frelyord: see its tab.";
  return `You are here: ${placeNameAt(player.mapId, player.x, player.y)}`;
}

/** Is a place (in tiles) on Frelyord explored? */
export function exploredAt(explored: Explored, tileX: number, tileY: number): boolean {
  return isExplored(explored, Math.floor(tileX / EXPLORE_CELL), Math.floor(tileY / EXPLORE_CELL));
}

/** A name on the map, around a place in tiles. */
export interface MapName {
  text: string;
  x: number;
  y: number;
  /** A land is written big, a place in it small. */
  size: "land" | "place";
}

/** Where the name of every zone stands (tiles). */
const ZONE_NAMES: Partial<Record<ZoneName, readonly [x: number, y: number]>> = {
  Frostpeak: [1560, 235],
  Stonecrown: [1090, 390],
  Eldergrove: [665, 955],
  "Driftmoor Coast": [1790, 620],
  "Rocky Shore": [1530, 1035],
  "Delta Marsh": [1035, 1155],
  "The Great Plain": [185, 700],
  "Fire Lands": [470, 345],
  "Lava Lands": [500, 110],
};
/** The places of the jobs outside the town. The rest of the town is too small to name. */
const PLACE_NAMES: readonly string[] = ["Woodcutter", "Quarry", "Frozen lake", ...CREW_JOBS.map((job) => CREW_INFO[job].name)];

export function mapNames(): MapName[] {
  // A zone can have more than one part, but its name stands on the map once.
  const zones = [...new Set(ZONES.filter((z) => z.mapId === WORLD_MAP_ID).map((z) => z.name))].flatMap((name): MapName[] => {
    const at = ZONE_NAMES[name];
    return at ? [{ text: name, x: at[0], y: at[1], size: "land" }] : [];
  });
  const places = mapPlaceLabels(TOWN_MAP)
    .filter((l) => PLACE_NAMES.includes(l.text))
    .map(({ text, x, y }): MapName => ({ text, x: x / TILE_SIZE, y: y / TILE_SIZE - (text === "Frozen lake" ? 42 : 0), size: "place" })); // above the lake: the name would cover it
  return [...zones, { text: "Driftmoor", x: 1449, y: 482, size: "land" }, ...places];
}

/** A small drawing on the map, standing on a place in tiles. */
export interface MapSymbol {
  kind: "tree" | "mountain" | "snowyMountain" | "wave";
  x: number;
  y: number;
  /** Around 1. */
  scale: number;
}

const SYMBOL_ON: Partial<Record<Land, MapSymbol["kind"]>> = { forest: "tree", birch: "tree", pines: "tree", oldWood: "tree", swamp: "tree", scrub: "tree", whitePines: "tree", crag: "mountain", rock: "mountain", snow: "snowyMountain", sea: "wave" };
/** Tiles between the symbols of a kind, and the room (half the width, and the height) each needs. */
const SYMBOL_ROOM: Record<MapSymbol["kind"], { every: number; half: number; height: number }> = {
  tree: { every: 24, half: 7, height: 13 },
  mountain: { every: 34, half: 12, height: 18 },
  snowyMountain: { every: 38, half: 12, height: 18 },
  wave: { every: 62, half: 12, height: 8 },
};
/** Tiles around the middle of a name that stay free of symbols. */
const NAME_ROOM = { land: { half: 95, height: 24 }, place: { half: 48, height: 15 } };

/** A number from 0 to 1 that is always the same for the same place. */
function noise(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Trees in the forests, mountains on the rock and waves on the sea, where there is room for them; from back to front. */
export function mapSymbols(rough: RoughMap, names: readonly MapName[]): MapSymbol[] {
  const symbols: MapSymbol[] = [];
  for (const [land, kind] of Object.entries(SYMBOL_ON) as [Land, MapSymbol["kind"]][]) {
    const { every, half, height } = SYMBOL_ROOM[kind];
    for (let row = 0; row * every * 0.8 < rough.height * CELL; row++) {
      for (let column = 0; column * every < rough.width * CELL; column++) {
        const x = (column + (row % 2) / 2 + (noise(column, row, 1) - 0.5) * 0.5) * every;
        const y = (row + (noise(column, row, 2) - 0.5) * 0.5) * every * 0.8;
        const free = [-half, 0, half].every((dx) => [-height, -height / 2, 0].every((dy) => landAt(rough, x + dx, y + dy) === land));
        const onName = names.some((n) => Math.abs(n.x - x) < NAME_ROOM[n.size].half + half && Math.abs(n.y - (y - height / 2)) < NAME_ROOM[n.size].height + height / 2);
        if (free && !onName) symbols.push({ kind, x, y, scale: 0.85 + noise(column, row, 3) * 0.3 });
      }
    }
  }
  return symbols.sort((a, b) => a.y - b.y);
}

/** The other players on the map of a tab (see World map in docs/DESIGN.md): friends, and for a developer everybody. */
export function playerDots(reply: MapPlayersReply | null, tab: MapTab = "town"): { name: string; at: MapPoint; friend: boolean }[] {
  const players = (tab === "town" ? reply?.players : reply?.frelyord) ?? [];
  return players.map((p) => ({ name: p.name, at: mapPoint(tabMap(tab), p.x, p.y), friend: p.friend }));
}

/** Where the Ancient Ents are on the map of the town: the server only tells developers. */
export function entDots(reply: MapPlayersReply | null, tab: MapTab = "town"): MapPoint[] {
  return tab === "town" ? (reply?.ents ?? []).map((e) => mapPoint(TOWN_MAP, e.x, e.y)) : [];
}

/** The line below the map of a tab with who is in Frelyord; empty when nobody is, and on the tab of Frelyord. */
export function frelyordText(reply: MapPlayersReply | null, tab: MapTab = "town"): string {
  if (tab === "frelyord") return "";
  const names = (reply?.frelyord ?? []).map((p) => p.name);
  return names.length > 0 ? `In Frelyord: ${names.join(", ")}` : "";
}

import { TILE_SIZE } from "./constants";
import { type GameMap, type MapMarker, type Marker, type Terrain } from "./map";

/**
 * The inside of a house (see Insides of houses in docs/DESIGN.md): a small map of its own, made from the house tiles
 * of the map of the town, so it always has the shape of the house. The edge of the house is a wall, the rest floor.
 * A map made here is placed like the house: its tile (0, 0) is the top left tile of the house on the town map.
 */

/** Where something stands inside, on the tiles of the town map (the house there). */
export interface InteriorPlace {
  type: Marker;
  tileX: number;
  tileY: number;
}

export interface InteriorPlan {
  /** Its name on the town map, above its door (null: none there). */
  label: string | null;
  /** A tile of the house on the town map. */
  houseTileX: number;
  houseTileY: number;
  /** What stands inside, on the tiles of the town map; the player spawn is added next to the door. */
  places: readonly InteriorPlace[];
}

/** One side of a door: its middle (units) on its map, and where a player that comes through it stands. */
export interface DoorSide {
  x: number;
  y: number;
  arrive: { x: number; y: number };
}

export interface Interior {
  map: GameMap;
  /** See InteriorPlan. */
  label: string | null;
  /** The door on the town map, and inside. */
  outside: DoorSide;
  inside: DoorSide;
}

/** A door is round for E (like a job object): its tiles are 3 high or wide. */
export const DOOR_RADIUS = 15;
/** A player that goes through a door comes out this far (tiles) from it, on the other side. */
const ARRIVE_TILES = 2;

/** Builds the inside of the house that has tile (houseTileX, houseTileY) on the town map. */
export function buildInterior(town: GameMap, plan: InteriorPlan): Interior {
  const at = (x: number, y: number): Terrain | null =>
    x < 0 || y < 0 || x >= town.width || y >= town.height ? null : town.terrain[y * town.width + x];
  // The house: the house tiles connected to the given one.
  const house = new Set<number>();
  const todo = [plan.houseTileY * town.width + plan.houseTileX];
  if (at(plan.houseTileX, plan.houseTileY) !== "house") throw new Error("buildInterior: that tile is not a house");
  while (todo.length > 0) {
    const i = todo.pop()!;
    if (house.has(i)) continue;
    house.add(i);
    const x = i % town.width;
    const y = Math.floor(i / town.width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + dx, y + dy) === "house") todo.push((y + dy) * town.width + x + dx);
  }
  const tiles = [...house].map((i) => ({ x: i % town.width, y: Math.floor(i / town.width) }));
  const left = Math.min(...tiles.map((t) => t.x));
  const top = Math.min(...tiles.map((t) => t.y));
  const width = Math.max(...tiles.map((t) => t.x)) - left + 1;
  const height = Math.max(...tiles.map((t) => t.y)) - top + 1;
  const inHouse = (x: number, y: number) => house.has(y * town.width + x);

  // The door: the door tiles of the town map next to the house, and the house tiles behind them.
  const doorTiles: { x: number; y: number; dx: number; dy: number }[] = [];
  for (const t of tiles) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(t.x + dx, t.y + dy) === "door") doorTiles.push({ ...t, dx, dy });
  }
  if (doorTiles.length === 0) throw new Error("buildInterior: the house has no door");
  const { dx, dy } = doorTiles[0];
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values) + 1) / 2;
  const insideX = middle(doorTiles.map((t) => t.x));
  const insideY = middle(doorTiles.map((t) => t.y));
  const isDoor = (x: number, y: number) => doorTiles.some((t) => t.x === x && t.y === y);

  // Inside: the edge of the house is a wall (the door where the door is), the rest floor; beyond the house wall.
  const terrain: Terrain[] = [];
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      const edge = !inHouse(x, y) || [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([ex, ey]) => !inHouse(x + ex, y + ey));
      terrain.push(isDoor(x, y) ? "innerDoor" : edge ? "innerWall" : "floorboards");
    }
  }
  const units = (tile: number, origin: number) => (tile - origin) * TILE_SIZE;
  // The middle of the door (units) on the town map, and inside (where the map starts at the house).
  const outside: DoorSide = {
    x: (insideX + dx) * TILE_SIZE,
    y: (insideY + dy) * TILE_SIZE,
    arrive: { x: (insideX + dx * (1 + ARRIVE_TILES)) * TILE_SIZE, y: (insideY + dy * (1 + ARRIVE_TILES)) * TILE_SIZE },
  };
  const inside: DoorSide = {
    x: units(insideX, left),
    y: units(insideY, top),
    arrive: { x: units(insideX - dx * ARRIVE_TILES, left), y: units(insideY - dy * ARRIVE_TILES, top) },
  };
  const markers: MapMarker[] = [
    ...plan.places.map((p) => ({ type: p.type, tileX: p.tileX - left, tileY: p.tileY - top })),
    { type: "playerSpawn", tileX: Math.floor(inside.arrive.x / TILE_SIZE), tileY: Math.floor(inside.arrive.y / TILE_SIZE) },
  ];
  for (const m of markers) {
    const t = terrain[m.tileY * width + m.tileX];
    if (t !== "floorboards") throw new Error(`buildInterior: ${m.type} is not on the floor`);
  }
  // A door is never in a corner: inside, the player arrives with floor all around it.
  const ax = Math.floor(inside.arrive.x / TILE_SIZE);
  const ay = Math.floor(inside.arrive.y / TILE_SIZE);
  for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (terrain[(ay + ey) * width + ax + ex] !== "floorboards") throw new Error("buildInterior: the door is too close to a corner");
  }
  return { map: { width, height, terrain, markers }, label: plan.label, outside, inside };
}

/** The smithy (see Insides of houses in docs/DESIGN.md), on the tiles of the town map. */
export const SMITHY_PLAN: InteriorPlan = {
  label: "Smithy",
  houseTileX: 812,
  houseTileY: 666,
  places: [
    // Against the west wall, next to the door, and the ore crate north of it.
    { type: "furnace", tileX: 803, tileY: 666 },
    { type: "oreCrate", tileX: 803, tileY: 662 },
    // The smith and his bar rack in the east wing, north and south of the hall.
    { type: "smithSpawn", tileX: 821, tileY: 663 },
    { type: "barRack", tileX: 821, tileY: 671 },
  ],
};

/** The kitchen, on the tiles of the town map; its door is in the middle of its east side. */
export const KITCHEN_PLAN: InteriorPlan = {
  label: "Kitchen",
  houseTileX: 722,
  houseTileY: 706,
  places: [
    // Against the east wall: the fireplace south of the door, the meat barrel north of it.
    { type: "fireplace", tileX: 728, tileY: 710 },
    { type: "meatBarrel", tileX: 728, tileY: 702 },
    // The cook and the serving table in the west part.
    { type: "cookSpawn", tileX: 718, tileY: 704 },
    { type: "servingTable", tileX: 718, tileY: 708 },
  ],
};

/** The bank, on the tiles of the town map. The Banker is no marker (see BANKER_PLACE); "Bank" is on its roof. */
export const BANK_PLAN: InteriorPlan = {
  label: null,
  houseTileX: 806,
  houseTileY: 712,
  places: [],
};

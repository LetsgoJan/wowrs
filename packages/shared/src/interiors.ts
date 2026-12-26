import { TILE_SIZE } from "./constants";
import { type GameMap, type MapMarker, type Marker, type Terrain } from "./map";
import { FURNITURE, type Furniture } from "./furniture";

/**
 * The inside of a house (see Insides of houses in docs/DESIGN.md): a small map of its own, made from the house tiles
 * of the map of the town, so it always has the shape of the house. The edge of the house is a wall, the rest floor.
 * A map made here is placed like the house: its tile (0, 0) is the top left tile of the house on the town map.
 */

/** Where something stands inside, on the tiles of the inside ((0, 0) is its top left, the corner wall tile). */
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
  /** The side (outward) of its second door, when it has one: the back door. The house has one door on every other side it has a door. */
  backDoor?: { dx: number; dy: number };
  /** What stands inside (markers), on the tiles of the inside; the player spawn is added next to the door. */
  places: readonly InteriorPlace[];
  /** The furniture and decoration, on the tiles of the inside. */
  furniture: readonly Furniture[];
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
  furniture: readonly Furniture[];
  /** The door on the town map, and inside. */
  outside: DoorSide;
  inside: DoorSide;
  /** Its back door, when it has one. */
  back?: { outside: DoorSide; inside: DoorSide };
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
  const isBack = (t: { dx: number; dy: number }) => t.dx === plan.backDoor?.dx && t.dy === plan.backDoor?.dy;
  const frontTiles = doorTiles.filter((t) => !isBack(t));
  const backTiles = doorTiles.filter(isBack);
  if (frontTiles.length === 0) throw new Error("buildInterior: the house has no door");
  if (plan.backDoor && backTiles.length === 0) throw new Error("buildInterior: the house has no back door");
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values) + 1) / 2;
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
  const sides = (door: typeof doorTiles): { outside: DoorSide; inside: DoorSide } => {
    const { dx, dy } = door[0];
    const insideX = middle(door.map((t) => t.x));
    const insideY = middle(door.map((t) => t.y));
    return {
      outside: {
        x: (insideX + dx) * TILE_SIZE,
        y: (insideY + dy) * TILE_SIZE,
        arrive: { x: (insideX + dx * (1 + ARRIVE_TILES)) * TILE_SIZE, y: (insideY + dy * (1 + ARRIVE_TILES)) * TILE_SIZE },
      },
      inside: {
        x: units(insideX, left),
        y: units(insideY, top),
        arrive: { x: units(insideX - dx * ARRIVE_TILES, left), y: units(insideY - dy * ARRIVE_TILES, top) },
      },
    };
  };
  const { outside, inside } = sides(frontTiles);
  const back = plan.backDoor ? sides(backTiles) : undefined;
  const markers: MapMarker[] = [
    ...plan.places.map((p) => ({ type: p.type, tileX: p.tileX, tileY: p.tileY })),
    { type: "playerSpawn", tileX: Math.floor(inside.arrive.x / TILE_SIZE), tileY: Math.floor(inside.arrive.y / TILE_SIZE) },
  ];
  // Furniture stands on the floor; under blocking furniture the floor blocks.
  for (const f of plan.furniture) {
    for (let y = f.tileY; y < f.tileY + f.height; y++) {
      for (let x = f.tileX; x < f.tileX + f.width; x++) {
        if (terrain[y * width + x] !== "floorboards") throw new Error(`buildInterior: ${f.type} at ${x}, ${y} is not on the floor`);
        if (FURNITURE[f.type].blocking) terrain[y * width + x] = "furniture";
      }
    }
  }
  for (const m of markers) {
    const t = terrain[m.tileY * width + m.tileX];
    if (t !== "floorboards") throw new Error(`buildInterior: ${m.type} is not on the floor`);
  }
  // A door is never in a corner: inside, the player arrives with floor all around it.
  for (const { arrive } of back ? [inside, back.inside] : [inside]) {
    const ax = Math.floor(arrive.x / TILE_SIZE);
    const ay = Math.floor(arrive.y / TILE_SIZE);
    for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (terrain[(ay + ey) * width + ax + ex] !== "floorboards") throw new Error("buildInterior: the door is too close to a corner");
    }
  }
  return { map: { width, height, terrain, markers }, label: plan.label, furniture: plan.furniture, outside, inside, ...(back ? { back } : {}) };
}

/** Furniture `type` from tile (tileX, tileY), `width` x `height` tiles. */
const piece = (type: Furniture["type"], tileX: number, tileY: number, width = 1, height = 1): Furniture => ({ type, tileX, tileY, width, height });

/** The smithy (see Insides of houses in docs/DESIGN.md): the west wing is the forge, the east wing the shop. */
export const SMITHY_PLAN: InteriorPlan = {
  label: "Smithy",
  houseTileX: 1494,
  houseTileY: 592,
  places: [
    { type: "furnace", tileX: 2, tileY: 6 },
    { type: "oreCrate", tileX: 2, tileY: 2 },
    { type: "smithSpawn", tileX: 20, tileY: 3 },
    { type: "barRack", tileX: 20, tileY: 11 },
  ],
  furniture: [
    piece("bellows", 1, 8),
    piece("coalHeap", 4, 1, 2, 1),
    piece("anvil", 7, 5),
    piece("quenchTrough", 5, 10, 1, 2),
    piece("toolRack", 9, 5, 6, 1),
    piece("workbench", 22, 5, 1, 4),
    piece("grindstone", 22, 1),
    piece("swordBarrel", 22, 12),
  ],
};

/** The kitchen; its door is in the middle of its east side. */
export const KITCHEN_PLAN: InteriorPlan = {
  label: "Kitchen",
  houseTileX: 1404,
  houseTileY: 632,
  places: [
    // The hearth in the middle of the west wall, facing the door, with the cook beside it.
    { type: "fireplace", tileX: 1, tileY: 6 },
    { type: "cookSpawn", tileX: 3, tileY: 3 },
    // The pantry corner, and the serving table by the door.
    { type: "meatBarrel", tileX: 13, tileY: 2 },
    { type: "servingTable", tileX: 12, tileY: 10 },
  ],
  furniture: [
    piece("workTable", 6, 5, 4, 3),
    piece("hangingHerbs", 7, 4, 2, 1),
    piece("flourSacks", 11, 1, 2, 1),
    piece("waterBarrel", 1, 10, 2, 2),
    piece("potShelf", 3, 11, 6, 1),
  ],
};

/** The bank. The Banker is no marker (see BANKER_PLACE). */
export const BANK_PLAN: InteriorPlan = {
  label: "Bank",
  houseTileX: 1488,
  houseTileY: 638,
  places: [],
  furniture: [
    // The counter from wall to wall, the Banker behind it; in front of it the carpet, a bench and plants.
    piece("counter", 1, 8, 15, 2),
    piece("carpet", 1, 2, 7, 3),
    piece("bench", 9, 1, 5, 2),
    piece("pottedPlant", 14, 1, 2, 2),
    piece("pottedPlant", 1, 6, 2, 2),
    // Behind the counter.
    piece("desk", 2, 12, 3, 2),
    piece("strongbox", 13, 13, 2, 2),
    // The vault in the east wing, behind bars.
    piece("vaultBars", 16, 6, 1, 8),
    piece("chest", 18, 7, 2, 2),
    piece("chest", 18, 11, 2, 2),
    piece("goldBars", 22, 7, 3, 2),
    piece("goldBars", 22, 11, 3, 2),
  ],
};

/**
 * The General Store, an L: the shop floor in the north wing, the counter across the south wing. The Shopkeeper is no
 * marker (see SHOPKEEPER_PLACE).
 */
export const STORE_PLAN: InteriorPlan = {
  label: "General Store",
  houseTileX: 1372,
  houseTileY: 631,
  places: [],
  furniture: [
    // From the door a carpet to the counter; armour on stands and a table, goods on a shelf.
    piece("carpet", 6, 1, 3, 12),
    piece("armourStand", 1, 2, 2, 2),
    piece("armourStand", 1, 6, 2, 2),
    piece("armourStand", 1, 10, 2, 2),
    piece("goodsShelf", 10, 1, 6, 1),
    piece("displayTable", 11, 5, 4, 3),
    piece("crates", 15, 10, 2, 2),
    // The south wing: a plant, barrels and sacks in the west, the counter from the east wall to the south wall.
    piece("pottedPlant", 1, 13, 2, 2),
    piece("crates", 1, 21, 2, 2),
    piece("flourSacks", 4, 22, 2, 1),
    piece("storeCounter", 13, 16, 16, 2),
    piece("storeCounter", 13, 18, 1, 5),
    // Behind the counter.
    piece("crates", 15, 19, 2, 2),
    piece("strongbox", 26, 19, 2, 2),
    piece("goodsShelf", 15, 22, 13, 1),
  ],
};

/**
 * The barracks, an L: the guardroom in the south wing with the front door, the Captain (no marker, see CAPTAIN_PLACE)
 * and the dormitory in the north wing, with the back door to the arena between them.
 */
export const BARRACKS_PLAN: InteriorPlan = {
  label: "Barracks",
  houseTileX: 1378,
  houseTileY: 549,
  // To the arena (see arena.ts).
  backDoor: { dx: 0, dy: -1 },
  places: [],
  furniture: [
    // The guardroom.
    piece("weaponRack", 1, 16, 1, 6),
    piece("messTable", 6, 18, 4, 4),
    piece("crates", 10, 15, 2, 2),
    piece("shields", 5, 26, 6, 1),
    // The Captain's corner.
    piece("wallMap", 3, 1, 6, 1),
    piece("desk", 4, 4, 4, 2),
    // The board with the settings of the arena, next to the back door (see ARENA_BOARD_PLACE).
    piece("arenaBoard", 9, 1, 3, 1),
    // The dormitory: beds along both walls, straw dummies between them.
    ...[16, 19, 22].map((x) => piece("bed", x, 1, 2, 3)),
    ...[13, 16, 19, 22].map((x) => piece("bed", x, 12, 2, 3)),
    piece("strawDummy", 16, 7, 2, 2),
    piece("strawDummy", 20, 7, 2, 2),
  ],
};

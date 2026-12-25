import { GROVE, TILE_SIZE, blockedForPlayers, terrainAt, tileCenter, zoneAt, type GameMap } from "@prymoris/shared";

/** The Ancient Ents stand this far from the grove, and from each other (units). */
const FROM_GROVE = 1200;
const APART = 1000;
/** This many tiles around them are free, so they have room to walk. */
const ROOM = 2;
/** At least this many steps (tiles) from the main path: who walks there is outside their aggro range (200 units), as with the other NPCs. */
const FROM_PATH = 32;

type Place = { x: number; y: number };

const known = new WeakMap<GameMap, Place[]>();

/** Every place in Eldergrove where an Ancient Ent can stand: reachable from the grove, with room around it. Worked out once per map. */
export function entPlaces(map: GameMap): readonly Place[] {
  const before = known.get(map);
  if (before) return before;
  const { width, height } = map;
  const start = Math.floor(GROVE.y / TILE_SIZE) * width + Math.floor(GROVE.x / TILE_SIZE);
  const free = new Uint8Array(width * height);
  const paths: number[] = [];
  for (let i = 0; i < free.length; i++) {
    const terrain = terrainAt(map, i % width, Math.floor(i / width))!;
    free[i] = blockedForPlayers(terrain) || terrain === "gate" ? 0 : 1;
    if (terrain === "ground") paths.push(i);
  }
  const reached = steps(width, height, [start], (i) => free[i] === 1);
  const toPath = steps(width, height, paths, () => true, FROM_PATH);
  const places: Place[] = [];
  for (let y = ROOM; y < height - ROOM; y++) {
    for (let x = ROOM; x < width - ROOM; x++) {
      const i = y * width + x;
      if (reached[i] < 0 || toPath[i] >= 0) continue;
      const at = { x: tileCenter(x), y: tileCenter(y) };
      if (apart(at, GROVE) < FROM_GROVE || !hasRoom(free, width, x, y) || zoneAt("town", at.x, at.y)?.name !== "Eldergrove") continue;
      places.push(at);
    }
  }
  known.set(map, places);
  return places;
}

/** `count` random places for the Ancient Ents, far from each other. */
export function chooseEntPlaces(map: GameMap, count: number, random: () => number): Place[] {
  const chosen: Place[] = [];
  let left = entPlaces(map);
  while (chosen.length < count && left.length > 0) {
    const place = left[Math.min(left.length - 1, Math.floor(random() * left.length))];
    chosen.push(place);
    left = left.filter((p) => apart(p, place) >= APART);
  }
  return chosen;
}

function apart(a: Place, b: Place): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function hasRoom(free: Uint8Array, width: number, x: number, y: number): boolean {
  for (let dy = -ROOM; dy <= ROOM; dy++) for (let dx = -ROOM; dx <= ROOM; dx++) if (free[(y + dy) * width + x + dx] === 0) return false;
  return true;
}

/** Per tile how many steps (left, right, up, down) it is from the nearest of `from`, at most `most`; -1: further, or not reachable. */
function steps(width: number, height: number, from: readonly number[], passes: (i: number) => boolean, most = Infinity): Int32Array {
  const found = new Int32Array(width * height).fill(-1);
  const queue = [...from];
  for (const i of from) found[i] = 0;
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    if (found[i] >= most) continue;
    const x = i % width;
    for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (next < 0 || next >= found.length || found[next] >= 0 || !passes(next)) continue;
      found[next] = found[i] + 1;
      queue.push(next);
    }
  }
  return found;
}

import {
  BALL_RADIUS,
  FISHING,
  JOB_START_RANGE,
  TILE_SIZE,
  TOWN_MAP,
  isBlocked,
  landmarkObstacles,
  mapScenery,
  sceneryObstacles,
  sceneryShape,
  tileCenter,
  zoneAt,
  type FishingView,
  type GameMap,
  type Scenery,
} from "@prymoris/shared";
import type { JobFactory, JobGame, JobOutcome, WorkSpot } from "./jobs";
import type { Random } from "./world";

/** Fishing: bubble spots in the water along the pier, and the minigame (see Jobs in docs/DESIGN.md). */

/** The work spot radius of a bubble: casting is possible within FISHING.castRange, center to center. */
export const BUBBLE_SPOT_RADIUS = FISHING.castRange - BALL_RADIUS - JOB_START_RANGE;
/** Bubble spots keep at least this distance (units) from each other. */
const BUBBLE_SPACING = 30;
/** Bubbles stay this far (units) from what stands or floats there: room for the bubbles themselves, and at a rowboat for its oars. */
export const bubbleClearance = ({ type }: Scenery): number => (type === "rowboat" ? 24 : 13);

/**
 * The pier tiles where people fish: on the map of the town only the pier of the town itself, not the piers of the
 * Driftmoor Coast, Stonecrown, ... That pier begins outside the zones, and its far end lies in Eldergrove.
 */
function fishingPier(map: GameMap): Set<number> {
  const pier = new Set<number>();
  map.terrain.forEach((t, i) => {
    if (t === "pier" && (map !== TOWN_MAP || zoneAt("town", tileCenter(i % map.width), tileCenter(Math.floor(i / map.width))) === null)) pier.add(i);
  });
  // A set also visits what is added on the way: the rest of the planks.
  for (const i of pier) for (const j of [i - 1, i + 1, i - map.width, i + map.width]) if (map.terrain[j] === "pier") pier.add(j);
  return pier;
}

const knownWaters = new WeakMap<GameMap, { x: number; y: number }[]>();

/** The fishing waters of a map. Worked out once per map: a private battle has a world of its own on the map of the town. */
export function fishingWaters(map: GameMap): { x: number; y: number }[] {
  let waters = knownWaters.get(map);
  if (!waters) knownWaters.set(map, (waters = findFishingWaters(map)));
  return waters;
}

/**
 * Centers of the water tiles where bubble spots can appear: within FISHING.pierReach of a fishing pier tile, and
 * within FISHING.castRange of the center of a fishing pier tile where a ball can stand (not in the lighthouse),
 * and not on or against a boat, a bollard, ...
 */
function findFishingWaters(map: GameMap): { x: number; y: number }[] {
  const obstacles = [...landmarkObstacles(map), ...sceneryObstacles(map)];
  const piers = fishingPier(map);
  const isPier = (x: number, y: number) => x >= 0 && x < map.width && piers.has(y * map.width + x);
  // A ball on the center of a tile reaches into the 8 tiles around it (BALL_RADIUS is one tile).
  const fitsBetweenTiles = (x: number, y: number) => [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => !isBlocked(map, x + dx, y + dy)));
  const canStand = (x: number, y: number) =>
    isPier(x, y) &&
    fitsBetweenTiles(x, y) &&
    obstacles.every((o) => Math.hypot(tileCenter(x) - o.x, tileCenter(y) - o.y) >= o.radius + BALL_RADIUS);
  const things = mapScenery(map).flatMap((o) => sceneryShape(o).map((c) => ({ ...c, radius: c.radius + bubbleClearance(o) })));
  const isClear = (x: number, y: number) => things.every((o) => Math.hypot(x - o.x, y - o.y) >= o.radius);
  const castTiles = Math.ceil(FISHING.castRange / TILE_SIZE);
  const inCastRange = (tx: number, ty: number) => {
    for (let dy = -castTiles; dy <= castTiles; dy++) {
      for (let dx = -castTiles; dx <= castTiles; dx++) {
        if (Math.hypot(dx, dy) * TILE_SIZE <= FISHING.castRange && canStand(tx + dx, ty + dy)) return true;
      }
    }
    return false;
  };
  const reachTiles = Math.ceil(FISHING.pierReach / TILE_SIZE) + 1;
  // Only the tiles around the piers can be fishing waters: the map is big.
  const near = new Set<number>();
  for (const i of piers) {
    for (let dy = -reachTiles; dy <= reachTiles; dy++) for (let dx = -reachTiles; dx <= reachTiles; dx++) near.add(i + dy * map.width + dx);
  }
  const out: { x: number; y: number }[] = [];
  [...near].sort((a, b) => a - b).forEach((i) => {
    const t = map.terrain[i];
    if (t !== "water" && t !== "shallowWater") return;
    const tx = i % map.width;
    const ty = Math.floor(i / map.width);
    const cx = tileCenter(tx);
    const cy = tileCenter(ty);
    for (let dy = -reachTiles; dy <= reachTiles; dy++) {
      for (let dx = -reachTiles; dx <= reachTiles; dx++) {
        if (!isPier(tx + dx, ty + dy)) continue;
        // Distance from the center of the water tile to the nearest point of the pier tile.
        const px = (tx + dx) * TILE_SIZE;
        const py = (ty + dy) * TILE_SIZE;
        const ex = Math.max(px - cx, 0, cx - (px + TILE_SIZE));
        const ey = Math.max(py - cy, 0, cy - (py + TILE_SIZE));
        if (Math.hypot(ex, ey) <= FISHING.pierReach) {
          if (isClear(cx, cy) && inCastRange(tx, ty)) out.push({ x: cx, y: cy });
          return;
        }
      }
    }
  });
  return out;
}

interface Bubble {
  id: number;
  x: number;
  y: number;
  msLeft: number;
  /** Someone is fishing here: it stays until that attempt is over. */
  busy: boolean;
}

/** One cast: the bobber dips after a random time; E during the dip catches the fish. */
export class FishingGame implements JobGame {
  private elapsed = 0;

  constructor(
    private bubble: { x: number; y: number },
    /** When the bobber dips (ms after casting). */
    private biteAt: number,
    private onEnd: (outcome: "success" | "fail" | "stopped") => void,
  ) {}

  private get dipping(): boolean {
    return this.elapsed >= this.biteAt && this.elapsed < this.biteAt + FISHING.dipMs;
  }

  tick(dtMs: number): JobOutcome {
    this.elapsed += dtMs;
    return this.elapsed > this.biteAt + FISHING.dipMs + FISHING.graceMs ? "fail" : null;
  }

  key(pressed: boolean): JobOutcome {
    if (!pressed) return null;
    return this.elapsed >= this.biteAt && this.elapsed <= this.biteAt + FISHING.dipMs + FISHING.graceMs ? "success" : "fail";
  }

  view(): FishingView {
    return { job: "fishing", x: this.bubble.x, y: this.bubble.y, dipping: this.dipping };
  }

  end(outcome: "success" | "fail" | "stopped"): void {
    this.onEnd(outcome);
  }
}

/** The bubble spots of a map: they appear, last a while and are gone after a cast. */
export class FishingWaters {
  private bubbles: Bubble[] = [];
  private nextId = 1;
  private waters: { x: number; y: number }[];

  constructor(
    map: GameMap,
    private random: Random,
  ) {
    this.waters = fishingWaters(map);
  }

  tick(dtMs: number): void {
    for (const b of this.bubbles) if (!b.busy) b.msLeft -= dtMs;
    this.bubbles = this.bubbles.filter((b) => b.busy || b.msLeft > 0);
    // Top up to FISHING.freeBubbles free spots: random water spots, not too close to another bubble (a few tries
    // each; a crowded pier gets the missing ones in a later tick).
    let free = this.bubbles.filter((b) => !b.busy).length;
    for (let tries = 0; free < FISHING.freeBubbles && this.waters.length > 0 && tries < 10 * FISHING.freeBubbles; tries++) {
      const w = this.waters[Math.floor(this.random() * this.waters.length)];
      if (this.bubbles.some((b) => Math.hypot(b.x - w.x, b.y - w.y) < BUBBLE_SPACING)) continue;
      this.bubbles.push({ id: this.nextId++, x: w.x, y: w.y, msLeft: FISHING.bubbleMs, busy: false });
      free++;
    }
  }

  /** The bubble spots as work spots. */
  spots(): WorkSpot[] {
    return this.bubbles.map((b) => ({ job: "fishing", x: b.x, y: b.y, radius: BUBBLE_SPOT_RADIUS }));
  }

  /** What everybody sees: the bubble spots. */
  state(): { id: number; x: number; y: number }[] {
    return this.bubbles.map(({ id, x, y }) => ({ id, x, y }));
  }

  /** Can a player cast on the bubble spot of a work spot (nobody is fishing there)? */
  isFree(spot: WorkSpot): boolean {
    return this.bubbles.some((b) => b.x === spot.x && b.y === spot.y && !b.busy);
  }

  /** Casts on the bubble spot of a work spot, if it is free; it is gone after the attempt. */
  readonly factory: JobFactory = (spot) => {
    const bubble = this.bubbles.find((b) => b.x === spot.x && b.y === spot.y);
    if (!bubble || bubble.busy) return null;
    bubble.busy = true;
    const biteAt = FISHING.biteMinMs + this.random() * (FISHING.biteMaxMs - FISHING.biteMinMs);
    return new FishingGame(bubble, biteAt, (outcome) => {
      if (outcome === "stopped") bubble.busy = false;
      else this.bubbles = this.bubbles.filter((b) => b !== bubble);
    });
  };
}

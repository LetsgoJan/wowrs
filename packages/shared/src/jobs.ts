import { capitalize } from "./text";
import { BALL_RADIUS } from "./constants";
import { type Element } from "./elements";
import { type GameMap } from "./map";
import { isBlockedAt } from "./terrainShape";
import { SPELL_LOCKED_NOTICE } from "./spells";
import type { PlainItem } from "./inventory";

/** The jobs: one per element, in and around the starter town (see Jobs in docs/DESIGN.md). */

export const JOB_IDS = ["fishing", "woodcutting", "mining", "smelting", "cooking", "iceSawing", "brewing"] as const;
export type JobId = (typeof JOB_IDS)[number];

export interface JobInfo {
  element: Element;
  /** Name of the job, e.g. "Fishing". */
  name: string;
  /** What you do, for messages: "You need Water to fish." */
  verb: string;
  /** XP per successful attempt (to the job's element). */
  xp: number;
  /** Coins per item of the job handed in. */
  coins: number;
}

/** The XP and coins are set by hand, see Jobs in docs/DESIGN.md. */
export const JOBS: Record<JobId, JobInfo> = {
  fishing: { element: "water", name: "Fishing", verb: "fish", xp: 179, coins: 23 },
  woodcutting: { element: "nature", name: "Woodcutting", verb: "chop trees", xp: 172, coins: 21 },
  mining: { element: "earth", name: "Mining", verb: "mine", xp: 192, coins: 24 },
  smelting: { element: "lava", name: "Smelting", verb: "smelt", xp: 154, coins: 19 },
  cooking: { element: "fire", name: "Cooking", verb: "cook", xp: 163, coins: 21 },
  iceSawing: { element: "ice", name: "Ice sawing", verb: "saw ice", xp: 230, coins: 29 },
  brewing: { element: "air", name: "Brewing", verb: "brew", xp: 365, coins: 46 },
};

/**
 * The item every successful attempt gives, and for processing jobs the raw item it is made of
 * (taken from the job's own supply object, see Jobs in docs/DESIGN.md). A failed attempt loses the
 * raw item, or turns it into `failed` (cooking: burnt meat).
 */
export const JOB_ITEMS: Record<JobId, { item: PlainItem; raw: PlainItem | null; failed?: PlainItem }> = {
  fishing: { item: "fish", raw: null },
  woodcutting: { item: "log", raw: null },
  mining: { item: "copperOre", raw: null },
  smelting: { item: "ironBar", raw: "ironOre" },
  cooking: { item: "cookedMeat", raw: "rawMeat", failed: "burntMeat" },
  iceSawing: { item: "iceBlock", raw: null },
  brewing: { item: "barrelOfAle", raw: "malt" },
};

/** The job whose item this is (raw items belong to no job). */
export function jobOfItem(item: PlainItem): JobId | null {
  return JOB_IDS.find((job) => JOB_ITEMS[job].item === item) ?? null;
}

/** Coins for handing in one of this item: its job's coins; raw items are worth nothing. */
export function itemValue(item: PlainItem): number {
  const job = jobOfItem(item);
  return job ? JOBS[job].coins : 0;
}

export const INVENTORY_FULL = "Your inventory is full.";

/** A job is started within this distance (units) of the edge of its work spot. */
export const JOB_START_RANGE = 30;
/** A job stops when the player is farther than this (units) from the edge of its work spot. */
export const JOB_LEAVE_RANGE = 60;
/** How long a message about a job shows (ms). */
export const JOB_NOTICE_MS = 3000;
/** How long the "+45 coins" text after a success rises and fades (ms). */
export const COIN_POPUP_MS = 1500;

/**
 * Why a player cannot do a job, or null when it can: it needs the job's element active, at any level. It tells which
 * element, and where to change it (SPELL_LOCKED_NOTICE).
 */
export function jobBlocker(job: JobId, activeElement: Element): string | null {
  const { element, verb } = JOBS[job];
  return activeElement === element ? null : `You need ${capitalize(element)} to ${verb}. ${SPELL_LOCKED_NOTICE}`;
}

/** Fishing: the line is cast on the bubble spot at (x, y); `dipping` while the bobber is under. */
export interface FishingView {
  job: "fishing";
  x: number;
  y: number;
  dipping: boolean;
}

/**
 * Cooking: the meat on the fire at (x, y). `stage` is raw (turning from red to golden brown,
 * `progress` 0 to 1), golden (cooked: press E now) or burnt.
 */
export interface CookingView {
  job: "cooking";
  x: number;
  y: number;
  stage: "raw" | "golden";
  progress: number;
}

/**
 * Woodcutting: chopping the tree at (x, y) with trunk radius `radius`; `chops` good chops so far,
 * `ring` counts the rings so far: a new one comes after every press of E, and after a ring that shrank to nothing. It
 * starts to shrink after `waitMs`. Its radius is not sent: the client runs it from the moment the ring came (see woodRingRadius).
 */
export interface WoodcuttingView {
  job: "woodcutting";
  x: number;
  y: number;
  radius: number;
  chops: number;
  ring: number;
  waitMs: number;
}

/** Mining: the ore rock at (x, y) being mined, with `hits` hits so far (its crack is in WorkState.rocks). */
export interface MiningView {
  job: "mining";
  x: number;
  y: number;
  radius: number;
  hits: number;
}

/** Smelting: the temperature (0 to 100) and how far the bar is (0 to 1: time in the green zone). */
export interface SmeltingView {
  job: "smelting";
  x: number;
  y: number;
  temperature: number;
  progress: number;
}

/** Ice sawing: the dotted line to follow (its corner points), how much is sawn (units along it) and the time left. */
export interface IceSawingView {
  job: "iceSawing";
  x: number;
  y: number;
  points: { x: number; y: number }[];
  sawn: number;
  msLeft: number;
}

/** Brewing: the valves around the kettle, which one whistles, the pressure (0 to 1: full) and the releases so far. */
export interface BrewingView {
  job: "brewing";
  x: number;
  y: number;
  valves: { x: number; y: number }[];
  whistling: number;
  pressure: number;
  releases: number;
}

/** What the player doing a job sees of its minigame. */
export type JobView = FishingView | CookingView | WoodcuttingView | MiningView | SmeltingView | IceSawingView | BrewingView;

/** What everybody on a map sees of the jobs: the bubble spots in the water, ... */
export interface WorkState {
  bubbles: { id: number; x: number; y: number }[];
  /** Choppable trees that were felled and are a stump for now. */
  stumps: { x: number; y: number }[];
  /** The ore rocks: the side of their glowing crack, or null while they are empty. */
  rocks: { x: number; y: number; crack: CrackSide | null }[];
}

export const NO_WORK: WorkState = { bubbles: [], stumps: [], rocks: [] };

/**
 * What changed of the work objects near a player (see stateDelta.ts): the objects that came near or
 * changed, whole, and the keys (workKey) of those that went (out of reach, or gone from the map).
 */
export interface WorkChange {
  bubbles?: WorkState["bubbles"];
  stumps?: WorkState["stumps"];
  rocks?: WorkState["rocks"];
  gone?: string[];
}

/** The kinds of work objects, as named in WorkState. */
export type WorkKind = keyof WorkState;

/** What identifies a work object: a bubble by its id, a stump and a rock by their place. */
export function workKey(kind: WorkKind, o: { id?: number; x: number; y: number }): string {
  return kind === "bubbles" ? `b${o.id}` : `${kind === "stumps" ? "s" : "r"}${o.x},${o.y}`;
}

/** A side of an ore rock: 0 north, 1 east, 2 south, 3 west. */
export type CrackSide = 0 | 1 | 2 | 3;

/** The direction (radians, y down) from the center of a rock to the middle of a side. */
export function crackAngle(side: CrackSide): number {
  return ((side - 1) * Math.PI) / 2;
}

/** Mining (see Jobs in docs/DESIGN.md). */
export const MINING = {
  /** A hit counts when the point of contact is within this angle of the middle of the crack. */
  hitAngle: Math.PI / 4,
  /** Hits to mine the ore. */
  hits: 3,
  /** A mined rock is empty this long. */
  emptyMs: 20000,
  /** A ball is touching a rock up to this far (units) from its edge, against rounding. */
  touchSlack: 1,
} as const;

/** Smelting (see Jobs in docs/DESIGN.md). */
export const SMELTING = {
  /** Holding E raises the temperature this much per second; otherwise it falls. */
  heatPerSecond: 40,
  coolPerSecond: 25,
  /** The green zone, and how long (in total) the temperature must be in it. */
  greenMin: 60,
  greenMax: 80,
  greenMs: 3000,
  /** Above this the ore turns to slag. */
  slag: 95,
} as const;

/** Ice sawing (see Jobs in docs/DESIGN.md). */
export const ICE_SAWING = {
  /** The line: this many straight pieces, this long in total. */
  pieces: 3,
  length: 240,
  /** Each piece turns this much (degrees, left or right) from the one before. */
  turnMin: 30,
  turnMax: 90,
  /** Getting farther than this (units) from the line fails. */
  maxDistance: 20,
  /** The end must be reached within this time. */
  timeMs: 12000,
  /** The end is reached when this little (units) of the line is left. */
  endSlack: 5,
} as const;

/** Brewing (see Jobs in docs/DESIGN.md). */
export const BREWING = {
  valves: 3,
  /** The pressure gauge is full this long after a valve starts whistling. */
  fillMs: 2500,
  /** Releases to fill a barrel. */
  releases: 5,
  /** A ball touches a valve when its center is within BALL_RADIUS + this of the valve. */
  touchSlack: 8,
  /** The server still accepts E this long after the gauge looks full, for the ping. */
  graceMs: 200,
} as const;

/**
 * Where the valves of a brewing kettle sit: on its rim, on sides where a ball can stand (not in a
 * wall), as far apart as possible.
 */
export function brewingValves(map: GameMap, kettle: { x: number; y: number; radius: number }): { x: number; y: number }[] {
  const candidates = 12;
  const angle = (i: number) => (i / candidates) * Math.PI * 2 - Math.PI / 2;
  const free = Array.from({ length: candidates }, (_, i) => i).filter((i) => {
    const d = kettle.radius + BALL_RADIUS + 1;
    const x = kettle.x + Math.cos(angle(i)) * d;
    const y = kettle.y + Math.sin(angle(i)) * d;
    return [[0, 0], [BALL_RADIUS - 1, 0], [1 - BALL_RADIUS, 0], [0, BALL_RADIUS - 1], [0, 1 - BALL_RADIUS]].every(
      ([dx, dy]) => !isBlockedAt(map, x + dx, y + dy),
    );
  });
  const pool = free.length >= BREWING.valves ? free : [0, 4, 8];
  // The three free sides with the largest smallest gap between them.
  const gap = (a: number, b: number) => Math.min(Math.abs(a - b), candidates - Math.abs(a - b));
  let best = [pool[0], pool[1], pool[2]];
  let bestGap = -1;
  for (let a = 0; a < pool.length; a++)
    for (let b = a + 1; b < pool.length; b++)
      for (let c = b + 1; c < pool.length; c++) {
        const g = Math.min(gap(pool[a], pool[b]), gap(pool[b], pool[c]), gap(pool[a], pool[c]));
        if (g > bestGap) {
          bestGap = g;
          best = [pool[a], pool[b], pool[c]];
        }
      }
  return best.map((i) => ({ x: kettle.x + Math.cos(angle(i)) * (kettle.radius + 4), y: kettle.y + Math.sin(angle(i)) * (kettle.radius + 4) }));
}

/** Woodcutting (see Jobs in docs/DESIGN.md). */
export const WOODCUTTING = {
  /** The ring around the trunk shrinks from this radius to 0 ... */
  ringStart: 50,
  /** ... in this time. After that, and after every press of E, a new ring comes ... */
  cycleMs: 900,
  /** ... that waits up to this long (random) before it is there, so that pressing E at a fixed interval mostly misses. */
  maxWaitMs: 1200,
  /** E is a good chop when the ring is within this distance of the trunk's edge. */
  window: 6,
  /** Good chops in a row to fell the tree: a miss loses them. */
  chops: 3,
  /** A felled tree is a stump this long. */
  stumpMs: 30000,
  /** The server also accepts E when the ring was in the window up to this long ago, for the ping. */
  graceMs: 200,
} as const;

/** The radius of the ring of woodcutting, this long after it started to shrink; null before that and when it is gone. */
export function woodRingRadius(shrinkingMs: number): number | null {
  if (shrinkingMs < 0 || shrinkingMs > WOODCUTTING.cycleMs) return null;
  return WOODCUTTING.ringStart * (1 - shrinkingMs / WOODCUTTING.cycleMs);
}

/** Cooking (see Jobs in docs/DESIGN.md). */
export const COOKING = {
  /**
   * The meat turns golden brown 2.5 to 6.5 seconds (random) after it went on the fire, for 1.5 seconds. The spread is
   * much wider than that, so that pressing E at a fixed interval fails more often than not.
   */
  goldenMinMs: 2500,
  goldenMaxMs: 6500,
  goldenMs: 1500,
  /** The server still accepts E this long after it looks burnt, for the ping. */
  graceMs: 200,
} as const;

/** Fishing (see Jobs in docs/DESIGN.md). */
export const FISHING = {
  /** Bubble spots appear in the water within this distance (units) of the pier. */
  pierReach: 40,
  /**
   * There are always 4 free bubble spots (nobody fishing on them): when one is taken or runs out, a new one
   * appears right away. Each lasts 15 seconds.
   */
  freeBubbles: 4,
  bubbleMs: 15000,
  /** E casts the line within 50 units (center to center) of a bubble spot: its work spot radius makes the edge distance JOB_START_RANGE. */
  castRange: 50,
  /** The bobber dips 2 to 5 seconds after casting, for 0.8 seconds. */
  biteMinMs: 2000,
  biteMaxMs: 5000,
  dipMs: 800,
  /** The server still accepts E this long after the dip looks over, for the ping. */
  graceMs: 200,
} as const;

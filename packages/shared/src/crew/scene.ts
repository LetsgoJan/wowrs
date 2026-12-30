import type { CrewJobId } from "./jobs";

/**
 * What a crew sees of its job besides the balls (see Crew jobs in docs/DESIGN.md). The server sends the whole scene when it
 * changed. All times are server times (ms). Things that move have an id: the client lets them glide to where they are next.
 */

export interface CrewPoint {
  x: number;
  y: number;
}

interface CrewSceneBase {
  job: CrewJobId;
  /** The players, in the order of the job. */
  crew: readonly string[];
  tempo: number;
  /** The XP that every player got since the job began. */
  xp: number;
  /** When the work begins; before that there is time to read the rules. Null: not everybody is there yet. */
  startsAt: number | null;
  /** The last thing that happened; another id: something new. */
  news: { id: number; text: string; good: boolean } | null;
}

export const FISH_KINDS = ["silver", "gold", "eel"] as const;
export type FishKind = (typeof FISH_KINDS)[number];
export interface NetScene extends CrewSceneBase {
  job: "net";
  /** The net as x, y, x, y, ...: one piece between every two players that follow each other. */
  nets: readonly (readonly number[])[];
  /** Is that piece tight? */
  tight: readonly boolean[];
  fish: readonly { id: number; x: number; y: number; a: number; kind: FishKind }[];
  order: { kind: FishKind; count: number; without: FishKind | null };
  tide: number;
}

export interface TuskerScene extends CrewSceneBase {
  job: "tusker";
  boar: { x: number; y: number; a: number; state: "calm" | "charge" | "mud" | "dazed" };
  prey: string | null;
  /** Who can shout now. */
  ready: readonly string[];
  mud: readonly { x: number; y: number; r: number }[];
  /** The trees that fell in this charge, and the direction they fell in. */
  fallen: readonly { x: number; y: number; a: number }[];
  /** What the charge is worth when it ends in the mud (points), and how many trees fell. */
  pot: number;
  trees: number;
  shouts: readonly { id: number; x: number; y: number; at: number }[];
}

/** A band of rock: where `x * cos(a) + y * sin(a)` is at least `from`, waves are this many times slower. */
export interface RockLayer {
  a: number;
  from: number;
  slow: number;
}
export interface WavesScene extends CrewSceneBase {
  job: "waves";
  holes: readonly CrewPoint[];
  layers: readonly RockLayer[];
  ore: readonly CrewPoint[];
  /** By player: the hole it loaded, its fuse (x, y, x, y, ...), its length in seconds, and whether it is cut. */
  fuses: readonly { player: string; hole: number; line: readonly number[]; seconds: number; cut: boolean }[];
  /** When the fuses go by themselves; and when they were lit, or null. */
  until: number;
  lit: number | null;
  /** The part of the ore that split (0 to 1), after the blasts, and whether each piece did. */
  result: { part: number; split: readonly boolean[] } | null;
}

export interface HammerNote {
  id: number;
  /** The place in the row of smiths of who has to play it. */
  smith: number;
  lane: number;
  /** When it is on the line; for a later smith as early or late as the one before struck it. */
  at: number;
  /** When it has to be struck: the true beat. */
  beat: number;
  /** Struck in the wrong lane before: it breaks the row, whatever happens. */
  spoiled?: true;
  /** Hit or missed. */
  done?: "hit" | "miss";
}
export interface HammersScene extends CrewSceneBase {
  job: "hammers";
  notes: readonly HammerNote[];
  /** The bars: when they begin and how long they are. */
  bars: readonly { at: number; ms: number }[];
  row: number;
  best: number;
  /** How far the blade is, 0 to 1. */
  blade: number;
}

/** What a piece of the field is, as one letter: young, dry or ripe grass, burning, burnt, bare. */
export const GRASS = ["y", "d", "r"] as const;
export const FIELD_CELL = 20;
export interface BackburnScene extends CrewSceneBase {
  job: "backburn";
  /** One letter per piece of FIELD_CELL units, row by row. */
  field: string;
  huts: readonly { x: number; y: number; heat: number; burnt: boolean }[];
  torch: string | null;
  wind: number;
  /** The next wind, when it is known, and when it comes. */
  nextWind: { a: number; at: number } | null;
  since: number;
  /** The field is done: when, and the part of the full pay. */
  done: { at: number; pay: number } | null;
  /** Who blows with the fan now, and where to. */
  fans: readonly { player: string; a: number; at: number }[];
}

/** A line on the ice: a part of a circle, in pieces that are cut one by one. */
export interface IceLine {
  id: number;
  x: number;
  y: number;
  r: number;
  from: number;
  to: number;
  /** Per piece: is it cut? As 0 and 1. */
  cut: string;
}
export interface WhipScene extends CrewSceneBase {
  job: "whip";
  lines: readonly IceLine[];
  /** By player: its speed, whether its spikes are in the ice, and whether it lies down. */
  skaters: readonly { player: string; x: number; y: number; v: number; a: number; spikes: boolean; down: boolean }[];
  ropes: readonly number[];
}

export interface LanternsScene extends CrewSceneBase {
  job: "lanterns";
  lanterns: readonly { id: number; x: number; y: number; z: number; look: number }[];
  /** The lanterns that burn on the ground. */
  burnt: readonly { id: number; x: number; y: number; at: number }[];
  wind: { a: number; v: number };
  /** By player: since when it holds the action key. */
  holds: readonly { player: string; from: number }[];
  gusts: readonly { id: number; x: number; y: number; a: number; at: number }[];
}

export type CrewScene = NetScene | TuskerScene | WavesScene | HammersScene | BackburnScene | WhipScene | LanternsScene;
export type SceneOf<J extends CrewJobId> = Extract<CrewScene, { job: J }>;

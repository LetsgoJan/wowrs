import type { CombatStyle } from "../combatStyles";
import type { Element } from "../elements";
import type { SoloBoss } from "./arenas";
import type { BoneKind } from "./bones";
import type { HermitHouse, Tide } from "./hermit";
import type { Wire } from "./wire";

/**
 * What a player sees of a fight with a solo boss besides the balls (see Solo bosses in docs/DESIGN.md). The server sends
 * the whole scene when it changed. All times are server times (ms), so that the client can show what moves in between.
 */

/** A place on the ground that is about to be hit: it shows from `from`, and hits at `at`. */
export type MarkShape =
  /** A lane from (x, y), `l` long and `w` to both sides, in direction `a`. */
  | { shape: "lane"; x: number; y: number; a: number; l: number; w: number }
  /** A part of a disc with radius `r`, `half` to both sides of direction `a`. */
  | { shape: "fan"; x: number; y: number; r: number; a: number; half: number }
  | { shape: "disc"; x: number; y: number; r: number };
export type Mark = MarkShape & { id: number; from: number; at: number; look?: string };

/** Something that flies in a straight line, `v` units per second, until it is `reach` away. */
export interface Bolt {
  id: number;
  x: number;
  y: number;
  a: number;
  v: number;
  from: number;
  reach: number;
  r: number;
  look: string;
}

/** A ring that grows from (x, y), `v` units per second, up to `reach`. The gaps are safe: `half` to both sides of each direction. */
export interface Ring {
  id: number;
  x: number;
  y: number;
  v: number;
  from: number;
  reach: number;
  gaps: readonly number[];
  half: number;
  look: string;
}

/** Something small that flies after the player until it stings. */
export interface Sting {
  id: number;
  x: number;
  y: number;
  a: number;
}

/** The bar at the top of the screen. */
export interface BossBar {
  name: string;
  level: number;
  /** The health that is left in all, 0 to 1, and where the parts of the fight end. */
  left: number;
  parts: readonly number[];
  /** What it is now: every body with its element and style. */
  now: readonly { element: Element; style: CombatStyle }[];
}

export interface HermitScene {
  tide: Tide;
  /** The house it wears; null: it is naked. */
  wears: HermitHouse | null;
  /** The houses that nobody wears, by the id of their ball. */
  empty: Readonly<Record<string, HermitHouse>>;
  /** It is under the sand. */
  under?: boolean;
  /** It holds its claws before it: from the front it takes half the damage. */
  guards?: boolean;
  stuck?: boolean;
  /** Waves that run up the beach: from when, and where their low part is. */
  waves: readonly { id: number; from: number; low: number }[];
}

export interface WireScene {
  /** The wires with power, and those that are being laid. */
  wires: readonly Wire[];
  laid: readonly Wire[];
  /** The player lays wires: until when (nothing: as long as it wants), how many are left, and the post where the next one begins. */
  building?: { until?: number; left: number; from: number | null };
  /** It still sleeps: this many hits wake it, once the first wires are laid. */
  asleep?: number;
  /** How far the gaps had come at this time, how fast they run and how wide they are (units). */
  gaps: { far: number; at: number; speed: number; width: number };
  /** The extra damage of the web (%), and its largest open circle. */
  bonus: number;
  open?: { x: number; y: number; r: number };
  orbs: readonly { id: number; x: number; y: number }[];
  /** The bodies that are there, by the id of their ball. */
  bodies: Readonly<Record<string, WireBody>>;
  /** The bodies that nobody hit for long. */
  angry: readonly string[];
  /** The direction the spear points, and whether it is stuck in the rock. */
  spear?: { a: number; stuck: boolean };
  /** The lines of a short circuit burn from `at` to `until`. */
  short?: { at: number; until: number };
}
export type WireBody = "ball" | "spear" | "plasma";

export interface BonesScene {
  skeleton: number;
  /** The kinds of its bones: head, front, back and tail. */
  kinds: readonly BoneKind[];
  /** 0: as it was built, 1: falling apart, 2: the wrong way, 3: the last skull. */
  stage: 0 | 1 | 2 | 3;
  since: number;
  /** The middle of the skeleton. */
  x: number;
  y: number;
  /** The balls of its bones, in the order of the sockets; null: that one is broken. */
  bones: readonly (string | null)[];
  /** What else a ball is: a skull that follows the player, or a bone of the ring around the last skull. */
  loose: Readonly<Record<string, BoneKind>>;
  poison: readonly Point[];
  thorns: readonly Point[];
  rocks: readonly Point[];
  /** Nothing of it shows but its shadow. */
  white?: boolean;
  dazed?: boolean;
  /** It jumps. */
  leaps?: boolean;
  /** The head is not where it belongs: it lies here, or flies. */
  head?: Point;
}
interface Point {
  x: number;
  y: number;
}

/** A shot in the air of the Stopped Hour, where the time itself can stop or turn back. */
export interface HourShot {
  id: number;
  x: number;
  y: number;
  a: number;
  mine: boolean;
  element: Element;
  /** Nothing: a splinter. */
  style?: "ranged" | "magic";
  /** How fast it moves now (units per second; less than 0: back). */
  v: number;
}
export interface HourScene {
  /** 0: the hour, 1: the hour before, 2: midnight, 3: the thirteenth stroke. */
  part: number;
  form: "pendulum" | "splinters";
  shots: readonly HourShot[];
  /** Does the time stand still, until when, and where does he stand then. */
  stop?: { from: number; until: number; x: number; y: number; element: Element; last?: boolean };
  back?: { until: number };
  echo?: { x: number; y: number; faces: number };
  /** The direction of the edge of the dark half: it is on the left of it. */
  midnight?: { angle: number };
  /** The strokes of the bell that were heard, and how many there will be. */
  bell?: { strokes: number; of: number; at: number };
  /** The water around him. */
  thaw?: { x: number; y: number; r: number };
  volley?: { hits: number; at: number };
}

export interface BossScene {
  boss: SoloBoss;
  bar: BossBar;
  marks: readonly Mark[];
  bolts: readonly Bolt[];
  rings: readonly Ring[];
  stings: readonly Sting[];
  /** The direction the boss looks. */
  faces?: number;
  /** The balls without a name and a health bar of their own now. */
  quiet?: readonly string[];
  hermit?: HermitScene;
  wire?: WireScene;
  bones?: BonesScene;
  hour?: HourScene;
}

import type { ProgressionBranch, ProgressionKind, ProgressionNode } from "@prymoris/shared";

/**
 * Where everything is on the progression board (see Progression in docs/DESIGN.md): the player in the middle, the four
 * branches around it, and every sub-branch a small tree of its own that grows away from the middle. No line crosses another.
 */

/** A point on the board, from its middle. */
export type Point = readonly [number, number];
type Direction = "up" | "down" | "left" | "right";

export interface PlacedNode {
  node: ProgressionNode;
  x: number;
  y: number;
  /** How wide its medallion is. */
  size: number;
  /** The branch it is in (the player in the middle: none), and its sub-branch. */
  branch: ProgressionBranch | null;
  sub: string | null;
  parent: PlacedNode | null;
  /** How wide the name below it may be. */
  nameWidth: number;
}

/** A line of the board: a curve from one node to the next with two points that bend it. */
export interface PlacedLine {
  from: PlacedNode;
  to: PlacedNode;
  bend: readonly [Point, Point];
}

export interface PlacedBoard {
  nodes: PlacedNode[];
  lines: PlacedLine[];
  /** What the board takes up, with some room around it. */
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const SIZES: Record<ProgressionKind, number> = { root: 172, main: 150, sub: 92, goal: 58, group: 58, step: 50, special: 88 };
/** A group without a name is only a small picture before its steps. */
const SMALL = 32;
const ROOM_AROUND = 170;

export const sizeOf = (n: ProgressionNode): number => (n.kind === "group" && n.name === "" ? SMALL : SIZES[n.kind]);

const BRANCH_AT: Record<ProgressionBranch, { at: Point; dir: Direction }> = {
  Disciple: { at: [0, -540], dir: "up" },
  Collector: { at: [560, 0], dir: "right" },
  Gladiator: { at: [0, 420], dir: "down" },
  Explorer: { at: [-560, 0], dir: "left" },
};

interface SubPlace {
  at: Point;
  dir: Direction;
  /** The points that bend the line from its branch. */
  via?: readonly [Point, Point];
  /** From the sub-branch to its first nodes. */
  first: number;
  /** The room for a node next to the others. */
  row?: number;
  /** How much the outer nodes hang back. */
  arc?: number;
}

/** Where the sub-branches are, by hand, so that nothing is in the way of something else. */
const SUB_AT: Record<string, SubPlace> = {
  Elements: { at: [0, -980], dir: "up", arc: 0.00016, first: 190 },
  "Total Level": { at: [-920, -930], dir: "up", first: 130, via: [[-60, -840], [-560, -910]] },
  "Highest Level": { at: [920, -930], dir: "up", first: 130, via: [[60, -840], [560, -910]] },
  Labour: { at: [-1330, -890], dir: "up", first: 150, via: [[-110, -760], [-880, -690]] },
  "Base Level": { at: [1310, -890], dir: "up", first: 150, via: [[110, -760], [880, -690]] },
  Slayer: { at: [2030, -1000], dir: "up", row: 122, first: 150, via: [[160, -680], [1250, -640]] },
  "Crew Tempo": { at: [3080, -1000], dir: "up", row: 122, first: 150, via: [[260, -590], [2100, -640]] },
  Bosses: { at: [-2110, -760], dir: "up", row: 134, first: 150, via: [[-590, -720], [-1300, -620]] },
  "The Hunt": { at: [-3140, -590], dir: "up", row: 114, first: 150, via: [[-650, -660], [-1500, -520]] },
  Frelyord: { at: [-1480, -310], dir: "up", row: 108, first: 150, via: [[-740, -80], [-1100, -300]] },
  Bestiary: { at: [-1480, 130], dir: "left", row: 106, first: 250, via: [[-760, 40], [-1100, 120]] },
  Quests: { at: [-1060, 470], dir: "left", first: 200, via: [[-650, 260], [-800, 465]] },
  "Crew Jobs": { at: [-2200, 570], dir: "left", first: 230, row: 106, via: [[-680, 600], [-900, 680]] },
  Lands: { at: [-1480, 1130], dir: "left", arc: 0.00014, first: 230, row: 106, via: [[-590, 660], [-1450, 780]] },
  "Town Life": { at: [-930, 1040], dir: "down", first: 170, row: 121, via: [[-555, 560], [-920, 700]] },
  "High Scores": { at: [1250, 240], dir: "right", first: 270, via: [[900, 30], [960, 230]] },
  Armoury: { at: [2200, -450], dir: "up", row: 108, first: 150, via: [[760, -480], [1700, -470]] },
  Relics: { at: [1520, 1250], dir: "down", first: 170, row: 122, via: [[720, 300], [1500, 700]] },
  "Boss Items": { at: [2850, 1250], dir: "down", first: 170, row: 122, via: [[1050, 150], [1200, 1250]] },
  Fortune: { at: [800, 860], dir: "down", first: 170, row: 130, via: [[590, 320], [790, 480]] },
  "Free for All": { at: [-385, 830], dir: "down", first: 160, row: 122 },
  Duels: { at: [-130, 960], dir: "down", first: 160, row: 122 },
  Ranked: { at: [120, 830], dir: "down", first: 160, row: 122 },
  Feats: { at: [425, 960], dir: "down", first: 160, row: 118 },
};

const VECTORS: Record<Direction, Point> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const isFlat = (dir: Direction) => dir === "left" || dir === "right";
const isSmall = (n: ProgressionNode) => n.kind === "step" || (n.kind === "group" && n.name === "");

/** From a node to the next one after it. */
function stepLength(from: ProgressionNode, to: ProgressionNode, flat: boolean): number {
  if (to.kind === "group" && to.name === "") return 92;
  if (to.kind !== "step") return flat ? 220 : 135;
  if (from.kind === "step") return flat ? 86 : 70;
  if (isSmall(from)) return 64;
  if (flat) return from.kids.length > 1 ? 180 : 100;
  return from.goal > 1 ? 112 : 96; // the number below its name takes room
}

/** A line that leaves one node and reaches the other in a direction, bent by `strength`. */
function lineBetween(from: PlacedNode, to: PlacedNode, leave: Point, arrive: Point, strength: number): PlacedLine {
  return { from, to, bend: [[from.x + leave[0] * strength, from.y + leave[1] * strength], [to.x - arrive[0] * strength, to.y - arrive[1] * strength]] };
}

export function progressionLayout(root: ProgressionNode): PlacedBoard {
  const nodes: PlacedNode[] = [];
  const lines: PlacedLine[] = [];
  const put = (node: ProgressionNode, [x, y]: Point, branch: PlacedNode["branch"], sub: string | null, parent: PlacedNode | null, nameWidth = 118): PlacedNode => {
    const placed = { node, x, y, size: sizeOf(node), branch, sub, parent, nameWidth };
    nodes.push(placed);
    return placed;
  };

  const middle = put(root, [0, 0], null, null, null);
  for (const main of root.kids) {
    const branch = main.name as ProgressionBranch;
    const { at, dir } = BRANCH_AT[branch];
    const placedMain = put(main, at, branch, null, middle);
    lines.push(lineBetween(middle, placedMain, VECTORS[dir], VECTORS[dir], Math.hypot(...at) * 0.45));
    for (const sub of main.kids) placeSub(sub, placedMain, branch, dir);
  }

  function placeSub(sub: ProgressionNode, main: PlacedNode, branch: ProgressionBranch, mainDir: Direction): void {
    const spec = SUB_AT[sub.name];
    const d = VECTORS[spec.dir];
    const flat = isFlat(spec.dir);
    // First how far along and across each node is; the nodes at the ends take the room, the others are in the middle of theirs.
    const along = new Map<ProgressionNode, number>();
    const across = new Map<ProgressionNode, number>();
    const roomFor = (n: ProgressionNode) => (isSmall(n) ? 66 : (spec.row ?? (flat ? 92 : 120)));
    let cursor = 0;
    const measure = (n: ProgressionNode, far: number, widest: number): number => {
      along.set(n, far);
      let place: number;
      if (n.kids.length === 0) {
        const room = Math.max(widest, roomFor(n));
        place = cursor + room / 2;
        cursor += room;
      } else {
        // The whole of a chain gets the room of its widest node.
        const room = n !== sub && n.kids.length === 1 ? Math.max(widest, roomFor(n)) : 0;
        const kids = n.kids.map((kid) => measure(kid, far + (n === sub ? spec.first : stepLength(n, kid, flat)), room));
        place = (kids[0] + kids.at(-1)!) / 2;
        if (n !== sub && n.kids.length > 1) cursor += 24;
      }
      across.set(n, place);
      return place;
    };
    const center = measure(sub, 0, 0);

    const settle = (n: ProgressionNode, parent: PlacedNode): PlacedNode => {
      const side = across.get(n)! - center;
      const far = n === sub ? 0 : along.get(n)! - (spec.arc ?? 0) * side * side;
      const at: Point = flat ? [spec.at[0] + d[0] * far, spec.at[1] + side] : [spec.at[0] + side, spec.at[1] + d[1] * far];
      const placed = put(n, at, branch, sub.name, parent, flat ? 176 : 118);
      for (const kid of n.kids) {
        const next = settle(kid, placed);
        lines.push(lineBetween(placed, next, d, d, Math.abs((next.x - placed.x) * d[0] + (next.y - placed.y) * d[1]) * 0.6));
      }
      return placed;
    };
    const placed = settle(sub, main);
    lines.push(spec.via ? { from: main, to: placed, bend: spec.via } : lineBetween(main, placed, VECTORS[mainDir], d, Math.hypot(placed.x - main.x, placed.y - main.y) * 0.45));
  }

  return {
    nodes,
    lines,
    left: Math.min(...nodes.map((n) => n.x)) - ROOM_AROUND,
    top: Math.min(...nodes.map((n) => n.y)) - ROOM_AROUND,
    right: Math.max(...nodes.map((n) => n.x)) + ROOM_AROUND,
    bottom: Math.max(...nodes.map((n) => n.y)) + ROOM_AROUND,
  };
}

/** The point at `t` (0 to 1) of a line. */
export function pointOnLine({ from, to, bend: [a, b] }: PlacedLine, t: number): Point {
  const u = 1 - t;
  const at = (p: number, q: number, r: number, s: number) => u ** 3 * p + 3 * u * u * t * q + 3 * u * t * t * r + t ** 3 * s;
  return [at(from.x, a[0], b[0], to.x), at(from.y, a[1], b[1], to.y)];
}

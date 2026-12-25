import { describe, expect, it } from "vitest";
import { NO_MATCHES, emptyStyleXp, progressionTree } from "@prymoris/shared";
import { pointOnLine, progressionLayout, type PlacedLine, type PlacedNode, type Point } from "./progressionLayout";

const tree = progressionTree({ styleXp: emptyStyleXp(), counts: {}, feats: {}, tutorial: {}, quest: "none", spells: [], teleport: false, bankSlots: 0, arena: null, matches: NO_MATCHES });
const { nodes, lines, ...board } = progressionLayout(tree);
const name = (n: PlacedNode) => `${n.node.id} ${n.node.name}`;
const PARTS = 40;
const points = lines.map((line) => Array.from({ length: PARTS + 1 }, (_, i) => pointOnLine(line, i / PARTS)));
const boxes = points.map((p) => ({ left: Math.min(...p.map(([x]) => x)), right: Math.max(...p.map(([x]) => x)), top: Math.min(...p.map(([, y]) => y)), bottom: Math.max(...p.map(([, y]) => y)) }));

/** On which side of the line through a and b is c? */
const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cross = (a: Point, b: Point, c: Point, d: Point) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

function crossing(i: number, j: number): boolean {
  if (boxes[i].left > boxes[j].right || boxes[j].left > boxes[i].right || boxes[i].top > boxes[j].bottom || boxes[j].top > boxes[i].bottom) return false;
  const ends = (l: PlacedLine) => [l.from, l.to];
  const shared = ends(lines[i]).find((n) => ends(lines[j]).includes(n));
  for (let p = 0; p < PARTS; p++) {
    // Below the medallion they share, two lines may touch.
    if (shared && Math.hypot(points[i][p][0] - shared.x, points[i][p][1] - shared.y) < shared.size / 2) continue;
    for (let q = 0; q < PARTS; q++) if (cross(points[i][p], points[i][p + 1], points[j][q], points[j][q + 1])) return true;
  }
  return false;
}

/** Half the width of the name of a node, and how far it goes below its middle (0: no name). */
function label({ node, size }: PlacedNode): { half: number; below: number } {
  if (node.kind === "main") return { half: node.name.length * 14 + 35, below: 130 };
  if (node.kind === "sub") return { half: node.name.length * 7 + 18, below: 78 };
  return { half: 0, below: size / 2 };
}

describe("the progression board", () => {
  it("has a place for every node", () => {
    expect(nodes.length).toBeGreaterThan(300);
    expect(lines).toHaveLength(nodes.length - 1);
    for (const n of nodes) expect(n.x > board.left && n.x < board.right && n.y > board.top && n.y < board.bottom, name(n)).toBe(true);
  });

  it("has no lines that cross each other", () => {
    const wrong = lines.flatMap((a, i) => lines.slice(i + 1).flatMap((b, k) => (crossing(i, i + 1 + k) ? [`${name(a.to)} x ${name(b.to)}`] : [])));
    expect(wrong).toEqual([]);
  });

  it("has no line that goes through a node or a large name that is not its own, or close to it", () => {
    const wrong = lines.flatMap((line, i) =>
      nodes.flatMap((n) => {
        if (n === line.from || n === line.to) return [];
        const { half, below } = label(n);
        const hit = points[i].some(([x, y]) => Math.hypot(x - n.x, y - n.y) < n.size / 2 + 6 || (Math.abs(x - n.x) < half && y > n.y && y < n.y + below));
        return hit ? [`${name(line.to)} through ${name(n)}`] : [];
      }),
    );
    expect(wrong).toEqual([]);
  });

  it("keeps the medallions apart", () => {
    const wrong = nodes.flatMap((a, i) => nodes.slice(i + 1).flatMap((b) => (Math.hypot(a.x - b.x, a.y - b.y) < (a.size + b.size) / 2 + 6 ? [`${name(a)} on ${name(b)}`] : [])));
    expect(wrong).toEqual([]);
  });
});

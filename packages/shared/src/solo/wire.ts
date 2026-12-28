import { ARENA_MIDDLE } from "./arenas";

/** The web of the Living Wire (see Solo bosses in docs/DESIGN.md): ten posts, and the wires the player lays between them. */

export type Wire = readonly [from: number, to: number];
interface Point {
  x: number;
  y: number;
}

export const WIRE_POSTS: readonly Point[] = [[120, 90], [360, 62], [600, 90], [660, 235], [600, 385], [360, 405], [120, 385], [60, 235], [262, 190], [458, 280]].map(([x, y]) => ({ x: ARENA_MIDDLE.x - 360 + x, y: ARENA_MIDDLE.y - 230 + y }));
export const POST_RADIUS = 20;
/** So many wires are laid each time, and so long the player has for the second and third time (ms). */
export const WIRES_EACH = 3;
export const BUILD_MS = 10_000;
/** How fast the gaps run along the wires (units per second); twice as fast at the end. */
export const GAP_SPEED = 85;
/** Every wire that a shot crosses while the power is on makes it this much stronger, up to so many wires (%). */
export const CROSS_BONUS = 15;
export const CROSS_MOST = 3;

/** How wide the gap in every wire is. */
export const gapWidth = (wires: number) => (wires <= 3 ? 90 : wires <= 6 ? 80 : 70);
/** The most extra damage a web can give (%). */
export const mostBonus = (wires: number) => (wires <= 3 ? 40 : wires <= 6 ? 70 : 100);

export function wireLength([from, to]: Wire): number {
  return Math.hypot(WIRE_POSTS[to].x - WIRE_POSTS[from].x, WIRE_POSTS[to].y - WIRE_POSTS[from].y);
}

/** Where the middle of the gap of a wire is (0 at its first post, 1 at the other), when the gaps have come `far` (units). */
export function gapAt(wire: Wire, index: number, far: number): number {
  return (far / wireLength(wire) + index * 0.37) % 1;
}

/** The point of a wire closest to this one: how far along the wire (0 to 1), and how far away. */
export function nearOnWire([from, to]: Wire, at: Point): { u: number; away: number } {
  const [a, b] = [WIRE_POSTS[from], WIRE_POSTS[to]];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const u = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.y - a.y) * dy) / (dx * dx + dy * dy)));
  return { u, away: Math.hypot(a.x + dx * u - at.x, a.y + dy * u - at.y) };
}

/** Is this point on a part of the wire with power, with this much room? */
export function onWire(wire: Wire, index: number, far: number, width: number, at: Point, room: number): boolean {
  const { u, away } = nearOnWire(wire, at);
  return away <= room && Math.abs(u - gapAt(wire, index, far)) * wireLength(wire) > width / 2;
}

const side = (a: Point, b: Point, p: Point) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
export function crosses([from, to]: Wire, p: Point, q: Point): boolean {
  const [a, b] = [WIRE_POSTS[from], WIRE_POSTS[to]];
  return side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0;
}

/** How much stronger a shot from here to there gets by the wires it crosses (%). */
export function crossBonus(wires: readonly Wire[], from: Point, to: Point): number {
  return CROSS_BONUS * Math.min(CROSS_MOST, wires.filter((wire) => crosses(wire, from, to)).length);
}

/** The largest open circle that fits between the wires: the smaller it is, the more the web is worth. */
export function openCircle(wires: readonly Wire[]): { x: number; y: number; r: number } {
  const [left, top] = [ARENA_MIDDLE.x - 335, ARENA_MIDDLE.y - 205];
  let best = { ...ARENA_MIDDLE, r: 0 };
  for (let y = 15; y <= 395; y += 6) {
    for (let x = 15; x <= 655; x += 6) {
      const at = { x: left + x, y: top + y };
      let r = Math.min(x, 670 - x, y, 410 - y);
      for (const wire of wires) if (r > best.r) r = Math.min(r, nearOnWire(wire, at).away);
      if (r > best.r) best = { ...at, r };
    }
  }
  return best;
}

/** The extra damage of a web whose largest open circle is this big (%). */
export function webBonus(r: number, wires: number): number {
  return Math.min(mostBonus(wires), Math.round(Math.max(0, Math.min(1, (190 - r) / 115)) * 20) * 5);
}

export const sameWire = (a: Wire, b: Wire) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

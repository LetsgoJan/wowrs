/**
 * The ancient tree of Eldergrove (see docs/DESIGN.md), seen from above: thick roots around a huge
 * crown of round tufts of leaves, lighter towards the top. Asleep or awake (see ancientBoss.ts) it is a ball of the server.
 */

export interface Tuft {
  /** Place relative to the middle of the tree. */
  x: number;
  y: number;
  radius: number;
  color: string;
  /** Which ring it is in: 0 is the outside. */
  ring: number;
}

/** The crown reaches at most this far from the middle. */
export const ANCIENT_TREE_RADIUS = 96;
const ROOT_REACH = 122;
const OUTLINE = "#16301a";

/** Rings of tufts from the outside (bottom) to the middle (top). */
const RINGS = [
  { count: 17, distance: 68, radius: 25, colors: ["#24502a", "#2a5a2f"] },
  { count: 13, distance: 48, radius: 24, colors: ["#316a35", "#38753a"] },
  { count: 9, distance: 28, radius: 21, colors: ["#438443", "#4b8f48"] },
  { count: 5, distance: 11, radius: 16, colors: ["#5da053", "#68ab5a"] },
];

export const ANCIENT_TREE_TUFTS: readonly Tuft[] = RINGS.flatMap((ring, r) =>
  Array.from({ length: ring.count }, (_, i) => {
    const angle = ((i + r * 0.37) / ring.count) * Math.PI * 2;
    const wobble = Math.sin(i * 2.4 + r * 1.7); // not a perfect circle
    const distance = ring.distance + wobble * 3;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, radius: ring.radius - wobble * 2, color: ring.colors[i % 2], ring: r };
  }),
);

/** The leaves when the tree is on fire, by ring. */
const BURNT = ["#3a1d12", "#5b2613", "#8a3413", "#b5471a"];

/** Draws the tree with its middle at (x, y), in world coordinates: its crown a little wider than its ball (`radius`). */
export function drawAncientTree(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, burning = false): void {
  const scale = (radius * 1.1) / ANCIENT_TREE_RADIUS;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // The roots: tapered arms that come out from under the crown.
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + Math.sin(i * 1.9) * 0.15;
    const reach = ROOT_REACH - 12 + Math.sin(i * 3.1) * 12;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(40, -13);
    ctx.quadraticCurveTo(reach * 0.8, -7, reach, 3);
    ctx.quadraticCurveTo(reach * 0.8, 6, 40, 13);
    ctx.closePath();
    ctx.fillStyle = "#5a4026";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#33230f";
    ctx.stroke();
    ctx.restore();
  }
  // The shadow of the crown.
  ctx.beginPath();
  ctx.arc(6, 8, ANCIENT_TREE_RADIUS - 2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(10, 25, 10, 0.35)";
  ctx.fill();
  for (const t of ANCIENT_TREE_TUFTS) {
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
    ctx.fillStyle = burning ? BURNT[t.ring] : t.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
    // Light on the top left of every tuft.
    ctx.beginPath();
    ctx.arc(t.x - t.radius * 0.25, t.y - t.radius * 0.3, t.radius * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(190, 230, 130, 0.14)";
    ctx.fill();
  }
  ctx.restore();
}

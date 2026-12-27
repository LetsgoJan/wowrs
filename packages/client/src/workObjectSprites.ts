import { crackAngle, mapPlaceLabels, type CrackSide, type GameMap, type PlaceLabel, type WorkObject, type WorkState } from "@prymoris/shared";
import { hash2 } from "./grassTexture";

/**
 * The work objects of the jobs, seen from above with simple shapes, as big as the circle the
 * server uses for them: a choppable tree, an ore rock, an ice spot (a small saw on the ice), a
 * furnace, a fireplace and a brewing kettle. Also the names of the places of the jobs.
 */

const OUTLINE = "#2b2118";
const SHADOW = "rgba(0, 0, 0, 0.3)";

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string, width = 1.5): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

/** A broad oak: a crown of round lobes, lit from the upper left, with a shadow to the lower right. */
function drawTree(ctx: CanvasRenderingContext2D, o: WorkObject): void {
  const r = o.radius + 6;
  circle(ctx, o.x + 4, o.y + 4, r, SHADOW);
  const lobes = 7;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    circle(ctx, o.x + Math.cos(a) * r * 0.55, o.y + Math.sin(a) * r * 0.55, r * 0.5, "#356b25", "#1f4216");
  }
  circle(ctx, o.x, o.y, r * 0.62, "#3f7d2a");
  // Highlights on the upper left of the crown.
  circle(ctx, o.x - r * 0.25, o.y - r * 0.28, r * 0.32, "#5a9e3c");
  circle(ctx, o.x - r * 0.38, o.y - r * 0.05, r * 0.18, "#6db347");
  circle(ctx, o.x + r * 0.05, o.y - r * 0.45, r * 0.15, "#6db347");
}

/** How a work object looks now: a felled tree, an ore rock with its crack (null: empty). */
export interface WorkObjectLook {
  felled?: boolean;
  crack?: CrackSide | null;
}

/** The look of a work object from what everybody sees of the jobs. */
export function workObjectLook(o: WorkObject, work: WorkState | null): WorkObjectLook {
  if (!work) return {};
  if (o.type === "choppableTree") return { felled: work.stumps.some((s) => s.x === o.x && s.y === o.y) };
  if (o.type === "oreRock") {
    const rock = work.rocks.find((r) => r.x === o.x && r.y === o.y);
    return rock ? { crack: rock.crack } : {};
  }
  return {};
}

/** A grey boulder with copper-orange ore in it; empty: plain grey. A glowing crack on one side. */
function drawOreRock(ctx: CanvasRenderingContext2D, o: WorkObject, look: WorkObjectLook = {}): void {
  const empty = look.crack === null;
  const r = o.radius;
  const corners = 9;
  const points = Array.from({ length: corners }, (_, i) => {
    const a = (i / corners) * Math.PI * 2;
    const k = 0.85 + hash2(Math.round(o.x), i, 61) * 0.25;
    return [o.x + Math.cos(a) * r * k, o.y + Math.sin(a) * r * k] as const;
  });
  const path = (dx: number, dy: number) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + dx, y + dy) : ctx.lineTo(x + dx, y + dy)));
    ctx.closePath();
  };
  path(4, 4);
  ctx.fillStyle = SHADOW;
  ctx.fill();
  path(0, 0);
  ctx.fillStyle = empty ? "#9a958f" : "#7d746a";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#3d3832";
  ctx.stroke();
  // The lit top.
  circle(ctx, o.x - r * 0.25, o.y - r * 0.25, r * 0.45, empty ? "#b0aba5" : "#958b80");
  if (empty) return;
  // Ore: a few copper specks.
  for (let i = 0; i < 6; i++) {
    const a = hash2(Math.round(o.y), i, 62) * Math.PI * 2;
    const d = (0.2 + hash2(Math.round(o.x), i, 63) * 0.5) * r;
    circle(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, 2.2, "#c87533", "#7a4012", 1);
  }
}

/** A small saw lying on the ice, over a darker round mark. */
function drawIceSpot(ctx: CanvasRenderingContext2D, o: WorkObject): void {
  circle(ctx, o.x, o.y, o.radius + 3, "rgba(70, 120, 150, 0.35)");
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(-Math.PI / 6);
  ctx.scale(1.5, 1.5);
  // The blade with teeth along its lower edge.
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(6, -2);
  for (let x = 6; x > -9; x -= 3) {
    ctx.lineTo(x, 2);
    ctx.lineTo(x - 1.5, 3.5);
  }
  ctx.lineTo(-9, 2);
  ctx.closePath();
  ctx.fillStyle = "#c9d1d8";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#4b555e";
  ctx.stroke();
  // The wooden handle.
  ctx.fillStyle = "#8b5a2b";
  ctx.fillRect(6, -3.5, 6, 6);
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(6, -3.5, 6, 6);
  ctx.restore();
}

/** A square stone furnace; its top is open and glows with the fire inside. */
function drawFurnace(ctx: CanvasRenderingContext2D, o: WorkObject): void {
  const half = o.radius + 1;
  ctx.fillStyle = SHADOW;
  ctx.fillRect(o.x - half + 4, o.y - half + 4, half * 2, half * 2);
  ctx.fillStyle = "#6e6861";
  ctx.fillRect(o.x - half, o.y - half, half * 2, half * 2);
  // Stone blocks.
  ctx.strokeStyle = "#4a4540";
  ctx.lineWidth = 1;
  for (let row = 0; row < 3; row++) {
    const y = o.y - half + (row * half * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(o.x - half, y);
    ctx.lineTo(o.x + half, y);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = OUTLINE;
  ctx.strokeRect(o.x - half, o.y - half, half * 2, half * 2);
  // The glowing opening.
  circle(ctx, o.x, o.y, half * 0.6, "#3a1a0a");
  circle(ctx, o.x, o.y, half * 0.45, "#ff6d00");
  circle(ctx, o.x, o.y, half * 0.25, "#ffd54f");
}

/** A ring of stones around a fire, with an iron grate over it. */
function drawFireplace(ctx: CanvasRenderingContext2D, o: WorkObject): void {
  const r = o.radius;
  circle(ctx, o.x + 3, o.y + 3, r + 2, SHADOW);
  circle(ctx, o.x, o.y, r - 2, "#2b1a10");
  // Flames.
  circle(ctx, o.x, o.y, r * 0.55, "#ff6d00");
  circle(ctx, o.x - 1, o.y - 1, r * 0.3, "#ffd54f");
  const stones = 9;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    circle(ctx, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, 3.5, "#8e8a84", "#4a4540", 1);
  }
  // The grate.
  ctx.strokeStyle = "#2f2f2f";
  ctx.lineWidth = 1.5;
  for (const dx of [-4, 0, 4]) {
    ctx.beginPath();
    ctx.moveTo(o.x + dx, o.y - r * 0.6);
    ctx.lineTo(o.x + dx, o.y + r * 0.6);
    ctx.stroke();
  }
}

/** A big copper kettle with brown brew and foam inside, and a wooden paddle. */
function drawKettle(ctx: CanvasRenderingContext2D, o: WorkObject): void {
  const r = o.radius;
  circle(ctx, o.x + 5, o.y + 6, r + 2, SHADOW);
  // Stones and embers under it.
  for (let i = 0; i < 16; i++) circle(ctx, o.x + Math.cos((i / 16) * Math.PI * 2) * (r + 2), o.y + Math.sin((i / 16) * Math.PI * 2) * (r + 2), r * 0.16, i % 3 ? "#8a857d" : "#e8722a", OUTLINE, 1);
  // The rim of copper with rivets and a lit side, and the brew with foam.
  circle(ctx, o.x, o.y, r, "#a8622a", "#4a2810", 2);
  circle(ctx, o.x - r * 0.03, o.y - r * 0.03, r * 0.94, "#d08a4a");
  circle(ctx, o.x, o.y, r * 0.84, "#4a2810");
  circle(ctx, o.x, o.y, r * 0.8, "#8f5a22");
  circle(ctx, o.x - r * 0.12, o.y - r * 0.1, r * 0.58, "#a86f2e");
  for (let i = 0; i < 12; i++) circle(ctx, o.x + Math.cos((i / 12) * Math.PI * 2) * r * 0.9, o.y + Math.sin((i / 12) * Math.PI * 2) * r * 0.9, r * 0.025, "#5e3511");
  for (let i = 0; i < 26; i++) {
    const [a, d] = [i * 2.4, r * 0.76 * Math.sqrt(((i * 7) % 26) / 26)];
    circle(ctx, o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, r * (0.03 + ((i * 5) % 7) * 0.011), i % 3 ? "#f0e2c0" : "#d9c08c");
  }
  // The paddle.
  ctx.strokeStyle = "#8b5a2b";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(o.x - 2, o.y + 2);
  ctx.lineTo(o.x + r + 4, o.y - r - 2);
  ctx.stroke();
}

const DRAWERS: Record<WorkObject["type"], (ctx: CanvasRenderingContext2D, o: WorkObject) => void> = {
  choppableTree: drawTree,
  oreRock: drawOreRock,
  iceSpot: drawIceSpot,
  furnace: drawFurnace,
  fireplace: drawFireplace,
  brewingKettle: drawKettle,
};

/** A felled tree: a stump with year rings and a few chips around it. */
function drawStump(ctx: CanvasRenderingContext2D, o: WorkObject): void {
  const r = o.radius * 0.6;
  circle(ctx, o.x + 2, o.y + 2, r, SHADOW);
  circle(ctx, o.x, o.y, r, "#d9b27c", "#5d3a1a", 3);
  for (const k of [0.65, 0.35]) {
    ctx.beginPath();
    ctx.arc(o.x, o.y, r * k, 0, Math.PI * 2);
    ctx.strokeStyle = "#a97c46";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + 0.4;
    const d = o.radius + 2 + (i % 2) * 4;
    ctx.fillStyle = "#c9a06a";
    ctx.fillRect(o.x + Math.cos(a) * d - 1.5, o.y + Math.sin(a) * d - 1, 3, 2);
  }
}

/** A glowing crack on one side of an ore rock: where to run into it. */
function drawCrack(ctx: CanvasRenderingContext2D, o: WorkObject, side: CrackSide): void {
  const a = crackAngle(side);
  const r = o.radius;
  const glow = ctx.createRadialGradient(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, 0, o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, 12);
  glow.addColorStop(0, "rgba(255, 200, 60, 0.8)");
  glow.addColorStop(1, "rgba(255, 140, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, 12, 0, Math.PI * 2);
  ctx.fill();
  // A zigzag from the edge inwards, across the side.
  const px = -Math.sin(a);
  const py = Math.cos(a);
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const along = (i / 4 - 0.5) * r * 0.9;
    const depth = r * (0.95 - (i % 2) * 0.25);
    const x = o.x + Math.cos(a) * depth + px * along;
    const y = o.y + Math.sin(a) * depth + py * along;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = "#ffd23c";
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.stroke();
}

/** Draws a work object in world coordinates, as it looks now (a felled tree as a stump, ...). */
export function drawWorkObject(ctx: CanvasRenderingContext2D, o: WorkObject, look: WorkObjectLook = {}): void {
  ctx.save();
  if (look.felled) drawStump(ctx, o);
  else if (o.type === "oreRock") drawOreRock(ctx, o, look);
  else DRAWERS[o.type](ctx, o);
  if (o.type === "oreRock" && look.crack !== undefined && look.crack !== null) drawCrack(ctx, o, look.crack);
  ctx.restore();
}

const LABEL_SIZE = 15;
const labelCache = new WeakMap<GameMap, PlaceLabel[]>();

/** Draws the names of the places of the jobs, in world coordinates. */
export function drawPlaceLabels(ctx: CanvasRenderingContext2D, map: GameMap): void {
  let labels = labelCache.get(map);
  if (!labels) {
    labels = mapPlaceLabels(map);
    labelCache.set(map, labels);
  }
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const l of labels) {
    const size = l.size ?? LABEL_SIZE;
    ctx.font = `italic bold ${size}px Georgia, serif`;
    ctx.lineWidth = (4 * size) / LABEL_SIZE;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
    ctx.strokeText(l.text, l.x, l.y);
    ctx.fillStyle = "#fff3d6";
    ctx.fillText(l.text, l.x, l.y);
  }
  ctx.restore();
}

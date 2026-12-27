import { materialFill, type MaterialName } from "./materials";

/**
 * What the scenery is drawn with (see drawings.ts): simple shapes with light and shadow. The light comes from the upper left of the
 * screen, however an object is turned. Everything is in world units, around the middle of the object.
 */

/** The part of a canvas that the pen uses; tests give one that only measures. */
export type PenContext = Pick<
  CanvasRenderingContext2D,
  | "save" | "restore" | "translate" | "rotate" | "scale" | "beginPath" | "closePath" | "moveTo" | "lineTo" | "quadraticCurveTo" | "arc" | "ellipse" | "fill" | "stroke" | "clip" | "createPattern"
  | "createLinearGradient" | "createRadialGradient" | "fillStyle" | "strokeStyle" | "lineWidth" | "lineCap" | "lineJoin" | "globalAlpha"
  | "shadowColor" | "shadowBlur" | "shadowOffsetX" | "shadowOffsetY"
>;

/** A color `f` times as light. */
export function tint(color: string, f: number): string {
  const n = parseInt(color.slice(1), 16);
  const part = (shift: number) => Math.min(255, Math.round(((n >> shift) & 255) * f));
  return `rgb(${part(16)}, ${part(8)}, ${part(0)})`;
}
/** A color that lets this much through (1 is nothing). */
export function see(color: string, alpha: number): string {
  const n = parseInt(color.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
/** Random numbers (0 to 1) that are the same every time for the same seed. */
export function randomOf(seed: number): () => number {
  let s = (Math.imul(seed + 17, 2654435761) ^ 0x5bd1e995) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Does something at `count` angles around a circle. */
export function around(count: number, part: (angle: number, i: number) => void, from = 0): void {
  for (let i = 0; i < count; i++) part(from + (i / count) * Math.PI * 2, i);
}

/** Pixels per world unit in the canvas of an object: sharp when the game is drawn bigger than the world. */
export const SHARP = 2;
/** The edge of water: as wide and as white as along the shores of the map. */
const FOAM = { width: 3, color: "rgba(235, 247, 252, 0.8)", second: "rgba(235, 247, 252, 0.3)" };

/** To the light, on the screen. */
const LIGHT_ANGLE = Math.atan2(-1, -1);

export class Pen {
  readonly ctx: PenContext;
  /** How the object is turned (radians). */
  private angle: number;
  /** Pixels per world unit: the shadows of a canvas do not follow its transform. */
  private readonly pixels: number;
  /** How much bigger the object, and the part that is being drawn, are than they would be on their own. */
  private size: number;
  private material: MaterialName | null = null;

  constructor(ctx: PenContext, angle: number, pixels: number) {
    this.ctx = ctx;
    this.angle = angle;
    this.pixels = pixels;
    this.size = pixels / SHARP;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  /** What is drawn next stands this high: how far its shadow falls. 0 is flat on the ground. */
  high(units: number): this {
    this.ctx.shadowColor = units > 0 ? "rgba(12, 9, 6, 0.5)" : "rgba(0, 0, 0, 0)";
    this.ctx.shadowOffsetX = this.ctx.shadowOffsetY = units * 0.7 * this.pixels;
    this.ctx.shadowBlur = units * 0.35 * this.pixels;
    return this;
  }

  /** What is drawn next is made of this, like the terrain that is made of it; without a name: of nothing in particular. */
  of(material: MaterialName | null = null): this {
    this.material = material;
    return this;
  }

  /** Draws a part around its own middle, turned and scaled. */
  part(x: number, y: number, angle: number, scale: number, draw: () => void): void {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.ctx.rotate(angle);
    this.ctx.scale(scale, scale);
    this.angle += angle;
    this.size *= scale;
    draw();
    this.angle -= angle;
    this.size /= scale;
    this.ctx.restore();
  }

  /** Draws only what lies within these corners: the rest is broken off. */
  within(points: readonly number[], draw: () => void): this {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) i === 0 ? ctx.moveTo(points[0], points[1]) : ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.clip();
    draw();
    ctx.restore();
    return this;
  }

  /** Draws see-through: 1 is solid. */
  faint(alpha: number, draw: () => void): this {
    this.ctx.save();
    this.ctx.globalAlpha *= alpha;
    draw();
    this.ctx.restore();
    return this;
  }

  private lit(x: number, y: number, reach: number, color: string, soft: number): CanvasGradient {
    const a = LIGHT_ANGLE - this.angle;
    const [dx, dy] = [Math.cos(a) * reach, Math.sin(a) * reach];
    const g = this.ctx.createLinearGradient(x + dx, y + dy, x - dx, y - dy);
    g.addColorStop(0, tint(color, 1 + soft));
    g.addColorStop(1, tint(color, 1 - soft));
    return g;
  }
  private paint(x: number, y: number, reach: number, color: string, soft = 0.2): void {
    this.ctx.fillStyle = this.lit(x, y, reach, color, soft);
    this.ctx.fill();
    this.texture(x, y, reach, soft);
    this.edge(color, Math.min(1.1, 0.35 + reach * 0.05));
  }
  /** Lays the material over the shape that was just filled, with the light on it. */
  private texture(x: number, y: number, reach: number, soft: number): void {
    const made = this.material && materialFill(this.ctx, this.material, this.angle, this.size);
    if (!made) return;
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    ctx.fillStyle = made.fill;
    ctx.fill();
    if (!made.relief) {
      const a = LIGHT_ANGLE - this.angle;
      const [dx, dy] = [Math.cos(a) * reach, Math.sin(a) * reach];
      const g = ctx.createLinearGradient(x + dx, y + dy, x - dx, y - dy);
      g.addColorStop(0, `rgba(255, 255, 255, ${soft * 0.6})`);
      g.addColorStop(0.5, "rgba(128, 128, 128, 0)");
      g.addColorStop(1, `rgba(0, 0, 0, ${soft})`);
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }
  private edge(color: string, width: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    ctx.lineWidth = width;
    ctx.strokeStyle = tint(color, 0.48);
    ctx.stroke();
    ctx.restore();
  }

  /** A shape with straight sides: x and y of every corner. */
  poly(points: readonly number[], color: string, soft?: number): this {
    this.ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) i === 0 ? this.ctx.moveTo(points[0], points[1]) : this.ctx.lineTo(points[i], points[i + 1]);
    this.ctx.closePath();
    const [x, y, reach] = middle(points);
    this.paint(x, y, reach, color, soft);
    return this;
  }
  /** A shape with round corners through these points. */
  smooth(points: readonly number[], color: string, soft?: number): this {
    this.round(points);
    const [x, y, reach] = middle(points);
    this.paint(x, y, reach, color, soft);
    return this;
  }
  private round(points: readonly number[]): void {
    const n = points.length / 2;
    const at = (i: number) => [points[(i % n) * 2], points[(i % n) * 2 + 1]] as const;
    this.ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [[ax, ay], [bx, by], [cx, cy]] = [at(i), at(i + 1), at(i + 2)];
      if (i === 0) this.ctx.moveTo((ax + bx) / 2, (ay + by) / 2);
      this.ctx.quadraticCurveTo(bx, by, (bx + cx) / 2, (by + cy) / 2);
    }
    this.ctx.closePath();
  }
  /** Water, lava, mud or ice that lies in a hollow of this shape, as it lies on the map: water has foam along its edge. */
  pool(points: readonly number[], material: "water" | "shallowWater" | "lava" | "mud" | "ice"): this {
    const { ctx } = this;
    const flat = { water: "#3fa7d6", shallowWater: "#4fc6bf", lava: "#e0561a", mud: "#7d6a57", ice: "#bfe6f0" }[material];
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    this.round(points);
    ctx.fillStyle = flat;
    ctx.fill();
    this.of(material).texture(0, 0, 1, 0);
    this.of();
    if (material === "water") {
      ctx.clip();
      // Half of a line falls outside the shape.
      for (const [width, color] of [[FOAM.width * 5, FOAM.second], [FOAM.width * 3.4, "rgba(63, 167, 214, 0.5)"], [FOAM.width * 1.6, FOAM.color]] as const) {
        ctx.lineWidth = width / this.size;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = 1 / this.size;
      ctx.strokeStyle = tint(flat, 0.6);
      ctx.stroke();
    }
    ctx.restore();
    return this;
  }
  /** A round shape that is not quite round, the same for the same seed. */
  blob(x: number, y: number, rx: number, ry: number, color: string, seed = 1, rough = 0.18, soft?: number): this {
    return this.smooth(blobPoints(x, y, rx, ry, seed, rough), color, soft);
  }
  /** A flat round shape. */
  disc(x: number, y: number, r: number, color: string, soft?: number): this {
    return this.oval(x, y, r, r, color, 0, soft);
  }
  oval(x: number, y: number, rx: number, ry: number, color: string, turn = 0, soft?: number): this {
    this.ctx.beginPath();
    this.ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    this.paint(x, y, Math.max(rx, ry), color, soft);
    return this;
  }
  /** A ball: light on its upper left, dark on the other side. */
  ball(x: number, y: number, r: number, color: string): this {
    const a = LIGHT_ANGLE - this.angle;
    const g = this.ctx.createRadialGradient(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45, r * 0.1, x, y, r);
    g.addColorStop(0, tint(color, 1.38));
    g.addColorStop(0.55, tint(color, 1));
    g.addColorStop(1, tint(color, 0.62));
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fillStyle = g;
    this.ctx.fill();
    this.texture(x, y, r, 0.3);
    this.edge(color, Math.min(1, 0.3 + r * 0.05));
    return this;
  }
  /** A rectangle around its middle. */
  box(x: number, y: number, w: number, h: number, color: string, turn = 0, soft?: number): this {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const corner = (u: number, v: number) => [x + u * c - v * s, y + u * s + v * c];
    return this.poly([...corner(-w / 2, -h / 2), ...corner(w / 2, -h / 2), ...corner(w / 2, h / 2), ...corner(-w / 2, h / 2)], color, soft);
  }
  private trace(points: readonly number[]): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    const n = points.length;
    for (let i = 2; i < n - 2; i += 2) ctx.quadraticCurveTo(points[i], points[i + 1], (points[i] + points[i + 2]) / 2, (points[i + 1] + points[i + 3]) / 2);
    ctx.lineTo(points[n - 2], points[n - 1]);
  }
  /** A thin line that bends through these points, without an edge. */
  line(points: readonly number[], width: number, color: string): this {
    this.trace(points);
    this.ctx.lineWidth = width;
    this.ctx.strokeStyle = color;
    this.ctx.stroke();
    return this;
  }
  /** A round pole or branch along these points: with a dark edge and light along it. */
  rod(points: readonly number[], width: number, color: string): this {
    this.line(points, width, tint(color, 0.5));
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    this.line(points, width * 0.78, color);
    const a = LIGHT_ANGLE - this.angle;
    const [dx, dy] = [Math.cos(a) * width * 0.16, Math.sin(a) * width * 0.16];
    this.line(points.map((v, i) => v + (i % 2 ? dy : dx)), width * 0.26, tint(color, 1.35));
    ctx.restore();
    return this;
  }
  /** A branch, root or horn that gets thinner from `from` to `to`, bent sideways by `bend`. */
  horn(x1: number, y1: number, x2: number, y2: number, from: number, to: number, color: string, bend = 0): this {
    const long = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = [-(y2 - y1) / long, (x2 - x1) / long];
    const [mx, my, half] = [(x1 + x2) / 2 + nx * bend, (y1 + y2) / 2 + ny * bend, (from + to) / 4];
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(x1 + (nx * from) / 2, y1 + (ny * from) / 2);
    ctx.quadraticCurveTo(mx + nx * half, my + ny * half, x2 + (nx * to) / 2, y2 + (ny * to) / 2);
    ctx.lineTo(x2 - (nx * to) / 2, y2 - (ny * to) / 2);
    ctx.quadraticCurveTo(mx - nx * half, my - ny * half, x1 - (nx * from) / 2, y1 - (ny * from) / 2);
    ctx.closePath();
    this.paint((x1 + x2) / 2, (y1 + y2) / 2, Math.max(from, long * 0.35), color, 0.22);
    return this;
  }
  /** A boulder like those of the mountains: round and lumpy, light on its upper left, with a crack in the big ones. */
  rock(x: number, y: number, r: number, color: string, seed = 1, flat = 1): this {
    const random = randomOf(seed);
    const [phase, bumps] = [random() * 6.3, 3 + Math.floor(random() * 3)];
    const points: number[] = [];
    around(Math.max(10, Math.round(r)), (a) => {
      const out = r * (0.93 + 0.08 * Math.sin(a * bumps + phase) + (random() - 0.5) * 0.12);
      points.push(x + Math.cos(a) * out, y + Math.sin(a) * out * flat);
    });
    const before = this.material;
    this.of(before ?? "rock").smooth(points, color, 0.34);
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    const a0 = LIGHT_ANGLE - this.angle;
    const [lx, ly] = [x + Math.cos(a0) * r * 0.3, y + Math.sin(a0) * r * 0.3 * flat];
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * 0.75);
    g.addColorStop(0, "rgba(255, 255, 255, 0.2)");
    g.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = g;
    ctx.fill();
    if (r > 11) {
      const [cx, cy, turn] = [x + r * (random() - 0.5) * 0.5, y + r * (random() - 0.5) * 0.5 * flat, random() * 6.3];
      const crack = [-1.5, -0.5, 0.5, 1.5].flatMap((i) => [cx + Math.cos(turn) * r * 0.2 * i + (random() - 0.5) * r * 0.16, cy + (Math.sin(turn) * r * 0.2 * i + (random() - 0.5) * r * 0.16) * flat]);
      this.line(crack, Math.min(1.2, 0.5 + r * 0.02), tint(color, 0.55));
    }
    ctx.restore();
    this.of(before);
    return this;
  }
  /** A crown of leaves: many small tufts, dark on the side away from the light and light towards the top. */
  leaves(x: number, y: number, r: number, color: string, seed = 1, tuft = 0.3): this {
    const random = randomOf(seed);
    const a0 = LIGHT_ANGLE - this.angle;
    const [lx, ly] = [Math.cos(a0), Math.sin(a0)];
    this.blob(x, y, r * 0.9, r * 0.9, tinted(color, 0.5), seed, 0.1);
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    const size = r * tuft * 0.62;
    const count = Math.min(420, Math.round(2.6 / (tuft * 0.62) ** 2));
    for (let i = 0; i < count; i++) {
      // From the edge to the middle, so the top of the crown lies over the rest.
      const far = Math.sqrt(1 - i / count) * (0.94 + random() * 0.1);
      const a = i * 2.39996 + random() * 0.9;
      const [u, v] = [Math.cos(a) * far, Math.sin(a) * far];
      const light = 0.66 + (1 - far) * 0.42 + (u * lx + v * ly) * 0.26 + (random() - 0.5) * 0.26;
      const s = size * (0.75 + random() * 0.5);
      ctx.beginPath();
      ctx.ellipse(x + u * (r - s), y + v * (r - s), s, s * (0.55 + random() * 0.3), random() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = tint(color, light);
      ctx.fill();
      ctx.lineWidth = Math.min(0.8, s * 0.14);
      ctx.strokeStyle = "rgba(12, 22, 8, 0.28)";
      ctx.stroke();
    }
    ctx.restore();
    return this;
  }
  /** Small dots spread over a round place. */
  dots(x: number, y: number, reach: number, count: number, size: number, colors: readonly string[], seed = 1): this {
    const random = randomOf(seed);
    for (let i = 0; i < count; i++) {
      const [a, far] = [random() * Math.PI * 2, Math.sqrt(random()) * reach];
      const r = size * (0.7 + random() * 0.6);
      this.ctx.beginPath();
      this.ctx.arc(x + Math.cos(a) * far, y + Math.sin(a) * far, r, 0, Math.PI * 2);
      this.ctx.fillStyle = colors[Math.floor(random() * colors.length)];
      this.ctx.fill();
    }
    return this;
  }
  /** Boards next to each other, along x. */
  planks(x: number, y: number, w: number, h: number, color: string, count: number, seed = 1): this {
    const random = randomOf(seed);
    this.box(x, y, w, h, tinted(color, 0.7));
    const { ctx } = this;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0)";
    for (let i = 0; i < count; i++) {
      const high = h / count;
      this.box(x, y - h / 2 + (i + 0.5) * high, w, high * 0.96, tinted(color, 0.88 + random() * 0.24), 0, 0.1);
      const v = y - h / 2 + (i + 0.35 + random() * 0.3) * high;
      this.line([x - w * 0.45, v, x + w * (random() * 0.5 - 0.1), v], 0.4, tint(color, 0.66));
    }
    ctx.restore();
    return this;
  }
  /** Soft light, or a soft stain on the ground, that fades to its edge. */
  glow(x: number, y: number, r: number, color: string, alpha = 0.6): this {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, see(color, alpha));
    g.addColorStop(0.5, see(color, alpha * 0.5));
    g.addColorStop(1, see(color, 0));
    this.ctx.save();
    this.ctx.shadowColor = "rgba(0, 0, 0, 0)";
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    this.ctx.fillStyle = g;
    this.ctx.fill();
    this.ctx.restore();
    return this;
  }
}

/** tint, but as a color that can be tinted again. */
export function tinted(color: string, f: number): string {
  const n = parseInt(color.slice(1), 16);
  const part = (shift: number) => Math.min(255, Math.round(((n >> shift) & 255) * f)).toString(16).padStart(2, "0");
  return `#${part(16)}${part(8)}${part(0)}`;
}

/** The middle of the points, and how far the furthest is from it. */
function middle(points: readonly number[]): [number, number, number] {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    (l = Math.min(l, points[i])), (r = Math.max(r, points[i]));
    (t = Math.min(t, points[i + 1])), (b = Math.max(b, points[i + 1]));
  }
  return [(l + r) / 2, (t + b) / 2, Math.max(r - l, b - t) / 2 || 1];
}

/** The points of a round shape that is not quite round, for smooth and pool. */
export function blobPoints(x: number, y: number, rx: number, ry: number, seed = 1, rough = 0.18): number[] {
  const random = randomOf(seed);
  const points: number[] = [];
  around(Math.max(9, Math.round((rx + ry) / 6)), (a) => {
    const out = 1.04 + (random() - 0.5) * 2 * rough;
    points.push(x + Math.cos(a) * rx * out, y + Math.sin(a) * ry * out);
  });
  return points;
}

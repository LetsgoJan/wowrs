import type { ChunkPixels, Rgb } from "./terrainChunks";

/**
 * Small pictures (a tree, a fern) that are drawn once and then put on the ground many times: much faster than drawing
 * every plant again. A stamp has its own transparency, also for its shadow.
 */
export class Stamp {
  readonly reach: number;
  readonly side: number;
  /** Per pixel: red, green, blue and how opaque it is (0 to 1). */
  private readonly data: Float32Array;

  /** A square picture that reaches this far (pixels) from its middle. */
  constructor(reach: number) {
    this.reach = reach;
    this.side = 2 * reach + 1;
    this.data = new Float32Array(this.side * this.side * 4);
  }

  /** Lays a color over the pixel at (x, y) from the middle. */
  put(x: number, y: number, color: Rgb, alpha = 1): void {
    const [px, py] = [Math.round(x) + this.reach, Math.round(y) + this.reach];
    if (px < 0 || py < 0 || px >= this.side || py >= this.side || alpha <= 0) return;
    const i = (py * this.side + px) * 4;
    const below = this.data[i + 3] * (1 - alpha);
    const total = alpha + below;
    for (let c = 0; c < 3; c++) this.data[i + c] = (color[c] * alpha + this.data[i + c] * below) / total;
    this.data[i + 3] = total;
  }

  /** A round spot with a soft edge. */
  disc(x: number, y: number, radius: number, color: Rgb, alpha = 1): void {
    this.shape(x, y, radius, () => radius, () => color, alpha);
  }

  /** A shape around (x, y): `edge` gives how far it reaches in a direction (at most `max`), `color` its color at (dx, dy) from there. */
  shape(x: number, y: number, max: number, edge: (angle: number) => number, color: (dx: number, dy: number, angle: number) => Rgb, alpha = 1): void {
    const reach = Math.ceil(max) + 1;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const angle = Math.atan2(dy, dx);
        const inside = edge(angle) - Math.hypot(dx, dy) + 0.5;
        if (inside > 0) this.put(x + dx, y + dy, color(dx, dy, angle), alpha * Math.min(1, inside));
      }
    }
  }

  /** A line that goes from one width to another. */
  line([x0, y0, x1, y1]: readonly [number, number, number, number], from: number, to: number, color: Rgb, alpha = 1): void {
    const length2 = (x1 - x0) ** 2 + (y1 - y0) ** 2 || 1;
    const margin = Math.max(from, to) / 2 + 1;
    for (let y = Math.floor(Math.min(y0, y1) - margin); y <= Math.max(y0, y1) + margin; y++) {
      for (let x = Math.floor(Math.min(x0, x1) - margin); x <= Math.max(x0, x1) + margin; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / length2));
        const inside = (from + (to - from) * t) / 2 + 0.5 - Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0));
        if (inside > 0) this.put(x, y, color, alpha * Math.min(1, inside));
      }
    }
  }

  /** Puts the stamp with its middle at world (x, y) on a chunk whose top-left corner is at world (originX, originY). */
  drawOn(chunk: ChunkPixels, originX: number, originY: number, x: number, y: number): void {
    const { width, height, pixels } = chunk;
    const left = x - this.reach - originX;
    const top = y - this.reach - originY;
    const { data, side } = this;
    const firstX = Math.max(0, -left);
    const lastX = Math.min(side, width - left);
    const lastY = Math.min(side, height - top);
    for (let py = Math.max(0, -top); py < lastY; py++) {
      let i = (py * side + firstX) * 4;
      let j = ((top + py) * width + left + firstX) * 4;
      for (let px = firstX; px < lastX; px++, i += 4, j += 4) {
        const alpha = data[i + 3];
        if (alpha === 0) continue;
        const rest = 1 - alpha;
        pixels[j] = data[i] * alpha + pixels[j] * rest;
        pixels[j + 1] = data[i + 1] * alpha + pixels[j + 1] * rest;
        pixels[j + 2] = data[i + 2] * alpha + pixels[j + 2] * rest;
      }
    }
  }
}

export const BLACK: Rgb = [0, 0, 0];
export const shade = ([r, g, b]: Rgb, f: number): Rgb => [r * f, g * f, b * f];
export const blend = (a: Rgb, b: Rgb, t: number): Rgb => {
  const part = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];
};

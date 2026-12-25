/**
 * The picture behind the title screen, made of simple shapes: a castle on a hill at night, with a
 * moon, mountains, burning torches and embers. The still parts are drawn once per screen size; only
 * the fire, the embers and the mist move.
 */

type Ctx = CanvasRenderingContext2D;

/** A fixed "random" number from 0 to 1 for a whole number, so the picture is always the same. */
function noise(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const EMBERS = 46;

/** Where ember i is at timeMs, as a part of the screen (0 to 1), and how bright it is (0 to 1). */
export function ember(i: number, timeMs: number): { x: number; y: number; alpha: number } {
  const life = 5000 + noise(i) * 6000;
  const t = (timeMs / life + noise(i + 100)) % 1;
  const right = i % 2 === 1;
  // They come from the two torches and drift towards the middle.
  const drift = t * (0.04 + noise(i + 200) * 0.3);
  const x = (right ? 0.9 - drift : 0.1 + drift) + Math.sin(t * 7 + i) * 0.02;
  return { x, y: 0.66 - t * 0.66, alpha: Math.sin(t * Math.PI) };
}

/** How big a flame is at timeMs (around 1). */
export function flicker(seed: number, timeMs: number): number {
  return 1 + 0.09 * Math.sin(timeMs / 83 + seed) + 0.06 * Math.sin(timeMs / 37 + seed * 3) + 0.05 * Math.sin(timeMs / 211 + seed * 7);
}

export interface Torch {
  x: number;
  /** Bottom of the flame. */
  y: number;
  size: number;
}

export function torches(width: number, height: number): Torch[] {
  const size = Math.min(height * 0.06, width * 0.07);
  return [0.1, 0.9].map((x) => ({ x: width * x, y: height * 0.66, size }));
}

/** The towers of the castle, back to front: center, width and height (1 = half the width of the castle), and a pointed roof or battlements. */
const TOWERS: { x: number; width: number; height: number; roof: boolean }[] = [
  { x: 0, width: 0.3, height: 1.28, roof: true },
  { x: -0.27, width: 0.17, height: 1.08, roof: true },
  { x: 0.27, width: 0.17, height: 1.08, roof: true },
  { x: -0.6, width: 0.15, height: 0.92, roof: true },
  { x: 0.6, width: 0.15, height: 0.92, roof: true },
  { x: -0.92, width: 0.2, height: 0.62, roof: false },
  { x: 0.92, width: 0.2, height: 0.62, roof: false },
];

function poly(ctx: Ctx, points: readonly (readonly [number, number])[], fill: string): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function glow(ctx: Ctx, x: number, y: number, radius: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${color}, ${alpha})`);
  g.addColorStop(0.4, `rgba(${color}, ${alpha * 0.35})`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** A jagged row of mountains with their feet below the screen and their tops up to `rise` above `top`. */
function mountains(ctx: Ctx, w: number, h: number, top: number, rise: number, seed: number, color: string): void {
  const count = 14;
  const points: [number, number][] = [[0, h]];
  for (let i = 0; i <= count; i++) {
    const x = i === 0 || i === count ? i : i + (noise(seed + i) - 0.5) * 0.6;
    const height = (i % 2 ? 0.55 : 0) + noise(seed + i + 50) * 0.45;
    points.push([(w * x) / count, top - height * rise]);
  }
  points.push([w, h]);
  poly(ctx, points, color);
}

/** The teeth of a wall from x1 to x2, on top of y. */
function battlements(ctx: Ctx, x1: number, x2: number, y: number, tooth: number, color: string): void {
  const count = Math.max(2, Math.round((x2 - x1) / (tooth * 2)));
  const step = (x2 - x1) / (count * 2 - 1);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) ctx.fillRect(x1 + i * 2 * step, y - tooth, step, tooth + 1);
}

/** A lit window with a round top. */
function litWindow(ctx: Ctx, x: number, y: number, size: number): void {
  glow(ctx, x, y, size * 5, "255, 170, 60", 0.35);
  ctx.beginPath();
  ctx.arc(x, y - size * 0.6, size * 0.5, Math.PI, 0);
  ctx.rect(x - size * 0.5, y - size * 0.6, size, size * 1.6);
  ctx.fillStyle = "#ffc861";
  ctx.fill();
}

/** The castle: its middle at cx, its feet at base, and `unit` is half its width. */
function castle(ctx: Ctx, cx: number, base: number, unit: number): void {
  const tooth = unit * 0.035;
  const wallColor = "#16141f";
  for (const [i, t] of TOWERS.entries()) {
    const width = t.width * unit;
    const left = cx + t.x * unit - width / 2;
    const middle = left + width / 2;
    const top = base - t.height * unit;
    ctx.fillStyle = "#12111d";
    ctx.fillRect(left, top, width, base - top);
    ctx.fillStyle = "#1f1d30"; // the side the moon shines on
    ctx.fillRect(left + width * 0.78, top, width * 0.22, base - top);
    if (t.roof) {
      const peak = top - width * 1.25;
      poly(ctx, [[left - width * 0.14, top], [middle, peak], [left + width * 1.14, top]], "#2a1522");
      poly(ctx, [[left + width * 0.8, top], [middle, peak], [left + width * 1.14, top]], "#43222f");
      // A pole with a pennant.
      ctx.fillStyle = "#5b5048";
      ctx.fillRect(middle - 1, peak - width * 0.45, 2, width * 0.5);
      poly(ctx, [[middle, peak - width * 0.45], [left + width, peak - width * 0.32], [middle, peak - width * 0.18]], "#8d2222");
    } else {
      battlements(ctx, left - tooth / 2, left + width + tooth / 2, top, tooth, "#12111d");
    }
    litWindow(ctx, left + width * 0.42, top + width * 0.6, width * 0.15);
    if (i % 2) litWindow(ctx, left + width * 0.42, top + width * 1.5, width * 0.13);
  }

  // The wall in front, with the gate and its portcullis.
  const wallTop = base - unit * 0.42;
  ctx.fillStyle = wallColor;
  ctx.fillRect(cx - unit * 0.92, wallTop, unit * 1.84, base - wallTop);
  battlements(ctx, cx - unit * 0.92, cx + unit * 0.92, wallTop, tooth, wallColor);
  const gate = unit * 0.11;
  glow(ctx, cx, base - gate * 1.2, gate * 4, "255, 140, 40", 0.35);
  ctx.beginPath();
  ctx.arc(cx, base - gate * 1.6, gate, Math.PI, 0);
  ctx.rect(cx - gate, base - gate * 1.6, gate * 2, gate * 1.7);
  ctx.fillStyle = "#c9762a";
  ctx.fill();
  ctx.fillStyle = "#1a1210";
  const bar = Math.max(1, gate * 0.12);
  for (let i = -2; i <= 2; i++) ctx.fillRect(cx + (i * gate) / 2.6 - bar / 2, base - gate * 2.5, bar, gate * 2.5);
}

/** A stone pillar with an iron bowl, for a torch. */
function pillar(ctx: Ctx, t: Torch, height: number): void {
  const w = t.size * 1.3;
  const top = t.y + t.size * 0.55;
  const g = ctx.createLinearGradient(t.x - w / 2, 0, t.x + w / 2, 0);
  g.addColorStop(0, "#1d1b24");
  g.addColorStop(0.5, "#4a4248");
  g.addColorStop(1, "#1a181f");
  ctx.fillStyle = g;
  ctx.fillRect(t.x - w / 2, top, w, height - top);
  ctx.fillRect(t.x - w * 0.66, top, w * 1.32, t.size * 0.3);
  // The joints between the stones.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
  ctx.lineWidth = 2;
  const brick = t.size * 0.55;
  for (let y = top + t.size * 0.3, row = 0; y < height; y += brick, row++) {
    const joint = t.x + (row % 2 ? -0.17 : 0.17) * w;
    ctx.beginPath();
    ctx.moveTo(t.x - w / 2, y);
    ctx.lineTo(t.x + w / 2, y);
    ctx.moveTo(joint, y);
    ctx.lineTo(joint, y + brick);
    ctx.stroke();
  }
  poly(ctx, [[t.x - t.size * 0.62, t.y - 2], [t.x + t.size * 0.62, t.y - 2], [t.x + t.size * 0.34, top], [t.x - t.size * 0.34, top]], "#16130f");
  ctx.fillStyle = "#3b342c";
  ctx.fillRect(t.x - t.size * 0.68, t.y - 4, t.size * 1.36, 5);
}

function sky(ctx: Ctx, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#070914");
  g.addColorStop(0.45, "#161732");
  g.addColorStop(0.75, "#3b2440");
  g.addColorStop(1, "#5a2f35");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#e9ecff";
  for (let i = 0; i < 170; i++) {
    ctx.globalAlpha = 0.25 + noise(i + 900) * 0.7;
    const size = noise(i + 700) < 0.12 ? 2.2 : 1.2;
    ctx.fillRect(noise(i + 300) * w, noise(i + 500) * h * 0.6, size, size);
  }
  ctx.globalAlpha = 1;

  // The moon, with a few craters.
  const moon = { x: w * 0.82, y: h * 0.18, r: Math.min(w, h) * 0.075 };
  glow(ctx, moon.x, moon.y, moon.r * 5, "200, 210, 255", 0.4);
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
  ctx.fillStyle = "#e6e4d4";
  ctx.fill();
  ctx.fillStyle = "rgba(150, 148, 140, 0.4)";
  for (const [x, y, r] of [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.28], [0.35, -0.35, 0.12], [-0.35, 0.42, 0.14]]) {
    ctx.beginPath();
    ctx.arc(moon.x + x * moon.r, moon.y + y * moon.r, r * moon.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Pine trees along the bottom, higher towards the sides. */
function pines(ctx: Ctx, w: number, h: number): void {
  const color = "#08080d";
  const count = 26;
  for (let i = 0; i < count; i++) {
    const x = (w * (i + noise(i + 20))) / count;
    const size = h * (0.07 + noise(i + 40) * 0.09) * (0.5 + Math.abs(x / w - 0.5));
    for (let k = 0; k < 3; k++) {
      const y = h * 0.98 - size * k * 0.55;
      const half = size * (0.42 - k * 0.1);
      poly(ctx, [[x - half, y], [x, y - size * 0.9], [x + half, y]], color);
    }
  }
  ctx.fillStyle = color;
  ctx.fillRect(0, h * 0.975, w, h);
}

/** Everything that does not move. */
export function drawStill(ctx: Ctx, w: number, h: number): void {
  sky(ctx, w, h);
  mountains(ctx, w, h, h * 0.72, h * 0.28, 11, "#241f3a");
  mountains(ctx, w, h, h * 0.8, h * 0.2, 42, "#1a1729");

  const unit = Math.min(w * 0.42, h * 0.5);
  const hill = (y: number, width: number, color: string) => {
    ctx.beginPath();
    ctx.ellipse(w / 2, y, width, h * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  hill(h * 1.18, Math.max(w * 0.62, unit * 1.6), "#0f0e17");
  castle(ctx, w / 2, h * 0.84, unit);
  hill(h * 1.22, Math.max(w * 0.75, unit * 1.9), "#0b0a11");
  pines(ctx, w, h);

  // Darker behind the text in the middle, and towards the edges.
  const shade = ctx.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, Math.max(w, h) * 0.7);
  shade.addColorStop(0, "rgba(5, 5, 12, 0.5)");
  shade.addColorStop(0.45, "rgba(5, 5, 12, 0.1)");
  shade.addColorStop(1, "rgba(5, 5, 12, 0.6)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  for (const t of torches(w, h)) pillar(ctx, t, h);
}

/** The fire of a torch: three pointed flames inside each other. */
function flame(ctx: Ctx, t: Torch, seed: number, timeMs: number): void {
  const layers: [number, string][] = [[1, "#e2491b"], [0.7, "#ff9a24"], [0.4, "#ffe58a"]];
  for (const [scale, color] of layers) {
    const height = t.size * 2 * scale * flicker(seed + scale * 5, timeMs);
    const half = t.size * 0.52 * scale;
    const lean = Math.sin(timeMs / 260 + seed + scale * 2) * t.size * 0.16;
    const bottom = t.y - half * 0.4;
    ctx.beginPath();
    ctx.moveTo(t.x - half, bottom);
    ctx.bezierCurveTo(t.x - half * 1.3, t.y - height * 0.5, t.x + lean - half * 0.2, t.y - height * 0.6, t.x + lean, t.y - height);
    ctx.bezierCurveTo(t.x + lean + half * 0.5, t.y - height * 0.6, t.x + half * 1.4, t.y - height * 0.45, t.x + half, bottom);
    ctx.quadraticCurveTo(t.x, t.y + half * 0.5, t.x - half, bottom);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

/** Everything that moves. */
export function drawMoving(ctx: Ctx, w: number, h: number, timeMs: number): void {
  // Mist drifting in front of the hill.
  for (let i = 0; i < 4; i++) {
    const x = ((noise(i + 60) * 1.6 + timeMs / (90_000 + i * 25_000)) % 1.6) * w - 0.3 * w;
    ctx.save();
    ctx.translate(x, h * (0.84 + i * 0.035));
    ctx.scale(1, 0.13);
    glow(ctx, 0, 0, w * 0.32, "150, 150, 190", 0.16);
    ctx.restore();
  }
  const fires = torches(w, h);
  ctx.globalCompositeOperation = "lighter";
  fires.forEach((t, i) => glow(ctx, t.x, t.y - t.size, t.size * 7 * flicker(i * 4, timeMs), "255, 120, 30", 0.4));
  ctx.globalCompositeOperation = "source-over";
  fires.forEach((t, i) => flame(ctx, t, i * 4, timeMs));
  for (let i = 0; i < EMBERS; i++) {
    const e = ember(i, timeMs);
    ctx.globalAlpha = e.alpha;
    ctx.beginPath();
    ctx.arc(e.x * w, e.y * h, 1 + noise(i + 400) * 1.6, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 ? "#ff9d3c" : "#ffd98a";
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draws the scene on a canvas that fills the screen, as long as it is started. */
export class TitleScene {
  private canvas: HTMLCanvasElement;
  private still: HTMLCanvasElement | null = null;
  private request: number | null = null;
  /** People who asked their system for less motion get a still picture. */
  private lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  start(): void {
    this.request ??= requestAnimationFrame(this.frame);
  }

  stop(): void {
    if (this.request !== null) cancelAnimationFrame(this.request);
    this.request = null;
    this.still = null; // frees the memory while playing
  }

  private frame = (timeMs: number): void => {
    this.request = requestAnimationFrame(this.frame);
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w === 0 || h === 0) return;
    const [pixelWidth, pixelHeight] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.still?.width !== pixelWidth || this.still.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
      this.still = document.createElement("canvas");
      this.still.width = pixelWidth;
      this.still.height = pixelHeight;
      const still = this.still.getContext("2d")!;
      still.scale(dpr, dpr);
      drawStill(still, w, h);
    }
    const ctx = this.canvas.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.still, 0, 0);
    ctx.scale(dpr, dpr);
    drawMoving(ctx, w, h, this.lessMotion.matches ? 0 : timeMs);
  };
}

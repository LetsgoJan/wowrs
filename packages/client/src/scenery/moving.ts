import type { LandmarkType, Scenery, SceneryType } from "@prymoris/shared";
import { around, see } from "./pen";

/** What moves on the scenery, every frame. Only visual, and the same for everyone. */

type Effect = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, timeMs: number, seed: number) => void;

const TAU = Math.PI * 2;
const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
};
const light = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, see(color, alpha));
  g.addColorStop(1, see(color, 0));
  dot(ctx, x, y, r, "transparent");
  ctx.fillStyle = g;
  ctx.fill();
};

/** Tongues of fire that lick around, in these colors from the outside in. */
const fire = (colors: readonly string[], glow: string): Effect => (ctx, x, y, size, t, seed) => {
  light(ctx, x, y, size * (3 + 0.25 * Math.sin(t / 130 + seed)), glow, 0.3);
  colors.forEach((color, ring) => {
    const reach = size * (1 - ring * 0.29);
    ctx.beginPath();
    const tongues = 7;
    for (let i = 0; i <= tongues * 2; i++) {
      const a = (i / (tongues * 2)) * TAU + ring * 0.5 + Math.sin(t / 700 + seed) * 0.3;
      const k = i % (tongues * 2);
      const r = k % 2 ? reach * 0.62 : reach * (0.88 + 0.26 * Math.sin(t / (90 + (k % 5) * 17) + k * 2.1 + seed + ring));
      const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r - size * 0.1 * ring];
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  });
  for (let i = 0; i < 4; i++) {
    const phase = (t / 1300 + i / 4 + seed * 0.37) % 1;
    dot(ctx, x + Math.sin(i * 2.7 + phase * 3 + seed) * size * 0.8, y - phase * size * 2.6, size * 0.09 * (1 - phase), see("#ffc45a", 1 - phase));
  }
};
/** Clouds that rise to the upper right, grow and fade. */
const clouds = (color: string, alpha: number, count: number, ms: number): Effect => (ctx, x, y, size, t, seed) => {
  for (let i = 0; i < count; i++) {
    const phase = (((t + seed * 997) / ms + i / count) % 1 + 1) % 1;
    const sway = Math.sin(i * 2.4 + phase * 3 + seed) * size * 0.3;
    light(ctx, x + sway + phase * size * 0.9, y - phase * size * 1.9, size * (0.34 + 0.7 * phase), color, alpha * Math.max(0, Math.sin(Math.min(1, phase * 1.15 + 0.12) * Math.PI)));
  }
};
const pulse = (color: string): Effect => (ctx, x, y, size, t, seed) => light(ctx, x, y, size, color, 0.2 + 0.14 * Math.sin(t / 620 + seed));

const EFFECTS = {
  flame: fire(["#e2501a", "#ff8a24", "#ffd05a", "#fff3b8"], "#ff9a3c"),
  blueFlame: fire(["#2a6fc9", "#5fb4f0", "#b8ecff", "#ffffff"], "#7fd0ff"),
  purpleFlame: fire(["#6b21b8", "#a94af0", "#e0a8ff", "#ffffff"], "#c03cff"),
  smoke: clouds("#4a4644", 0.6, 6, 5200),
  steam: clouds("#f3f8fa", 0.7, 6, 3400),
  warmPulse: pulse("#ff8a24"),
  bluePulse: pulse("#9fe0ff"),
  purplePulse: pulse("#c861ff"),
  greenPulse: pulse("#a5ff6a"),
  // Water that shoots up out of the ground now and then.
  jet: (ctx, x, y, size, t, seed) => {
    const phase = (t / 5200 + seed * 0.31) % 1;
    const power = phase < 0.42 ? Math.sin((phase / 0.42) * Math.PI) : 0;
    if (power > 0.02) {
      for (let i = 0; i < 26; i++) {
        const k = (i / 26 + t / 420) % 1;
        const a = i * 2.4;
        const far = size * power * (0.25 + 0.9 * k);
        dot(ctx, x + Math.cos(a) * far * 0.55, y + Math.sin(a) * far * 0.45 - Math.sin(k * Math.PI) * size * power * 1.35, size * 0.12 * (1.2 - k), see(i % 3 ? "#d9f6f8" : "#ffffff", 0.85 * (1 - k * 0.7)));
      }
      light(ctx, x, y, size * 1.2 * power, "#ffffff", 0.45);
    }
    EFFECTS.steam(ctx, x, y, size * 0.8, t, seed);
  },
  // Four sails of cloth on a frame.
  sails: (ctx, x, y, size, t) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((t % 14_000) / 14_000) * TAU);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.shadowColor = "rgba(12, 9, 6, 0.4)";
      ctx.shadowBlur = 5;
      ctx.shadowOffsetX = ctx.shadowOffsetY = 9;
      ctx.fillStyle = i % 2 ? "#e9dfc6" : "#f3ebd6";
      ctx.fillRect(size * 0.24, size * 0.03, size * 0.78, size * 0.21);
      ctx.restore();
      ctx.strokeStyle = "#7b5b3a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(size * 0.24, size * 0.03, size * 0.78, size * 0.21);
      ctx.beginPath();
      for (let k = 1; k < 7; k++) ctx.moveTo(size * (0.24 + k * 0.111), size * 0.03), ctx.lineTo(size * (0.24 + k * 0.111), size * 0.24);
      ctx.moveTo(size * 0.24, size * 0.135), ctx.lineTo(size * 1.02, size * 0.135);
      ctx.strokeStyle = "rgba(123, 91, 58, 0.55)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#6d4424";
      ctx.fillRect(0, -size * 0.022, size * 1.04, size * 0.045);
      ctx.rotate(Math.PI / 2);
    }
    ctx.restore();
    dot(ctx, x, y, size * 0.075, "#3f2716"), dot(ctx, x - 1, y - 1, size * 0.04, "#8a6039");
  },
  // Two beams of light that go around.
  beam: (ctx, x, y, size, t) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((t % 9000) / 9000) * TAU);
    for (let i = 0; i < 2; i++) {
      const g = ctx.createLinearGradient(0, 0, size, 0);
      g.addColorStop(0, "rgba(255, 238, 170, 0.6)"), g.addColorStop(1, "rgba(255, 238, 170, 0)");
      ctx.beginPath(), ctx.moveTo(0, -4), ctx.lineTo(size, -size * 0.13), ctx.lineTo(size, size * 0.13), ctx.lineTo(0, 4), ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.rotate(Math.PI);
    }
    ctx.restore();
  },
  // Lightning that jumps from an iron rod to the rock around it.
  sparks: (ctx, x, y, size, t, seed) => {
    light(ctx, x, y, size * (0.8 + 0.2 * Math.sin(t / 90)), "#fff59d", 0.3);
    for (let i = 0; i < 3; i++) {
      const beat = Math.floor(t / 110 + i * 7.3);
      if ((beat * 13 + i * 5) % 7 > 2) continue;
      const a = beat * 2.4 + i * 2 + seed;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 1; k <= 4; k++) {
        const side = Math.sin(beat * 5.1 + k * 2.7) * size * 0.14;
        ctx.lineTo(x + Math.cos(a) * size * 0.25 * k - Math.sin(a) * side, y + Math.sin(a) * size * 0.25 * k + Math.cos(a) * side);
      }
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#fffbd0";
      ctx.stroke();
    }
  },
  // Snowflakes that do not fall: they hang in the air, and only shine.
  stillSnow: (ctx, x, y, size, t, seed) => {
    light(ctx, x, y, size * 0.7, "#8ff0ff", 0.16 + 0.06 * Math.sin(t / 1400));
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + seed;
      const far = size * Math.sqrt((i + 0.5) / 26);
      const [fx, fy] = [x + Math.cos(a) * far, y + Math.sin(a) * far * 0.8];
      dot(ctx, fx + 3, fy + 5, 1.5, "rgba(10, 30, 45, 0.25)");
      dot(ctx, fx, fy, 1.3 + (i % 3) * 0.6, see("#ffffff", 0.75 + 0.25 * Math.sin(t / 900 + i)));
    }
  },
  // Foam that spirals into the deep.
  whirl: (ctx, x, y, size, t) => {
    const turn = -((t % 16_000) / 16_000) * TAU;
    for (let arm = 0; arm < 5; arm++) {
      for (let i = 0; i < 26; i++) {
        const part = i / 26;
        const a = turn + (arm / 5) * TAU + part * 4.4;
        const r = size * (0.09 + 0.88 * part);
        dot(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.4 + part * 4.2, see(i % 4 ? "#7fc3d8" : "#e4f7fb", 0.42 * Math.sin(part * Math.PI) + 0.06));
      }
    }
  },
} satisfies Record<string, Effect>;
type EffectName = keyof typeof EFFECTS;

type Moving = readonly [effect: EffectName, x: number, y: number, size: number];
/** What moves on which type: around the middle of the object, before it is turned. */
export const MOVING: Partial<Record<SceneryType | LandmarkType, (look: number) => readonly Moving[]>> = {
  windmill: () => [["sails", 0, 0, 104]],
  lighthouse: () => [["beam", -6, -6, 230], ["warmPulse", -6, -6, 34]],
  witchHut: () => [["smoke", -36, 10, 22], ["greenPulse", 66, -24, 24]],
  yurt: () => [["smoke", 0, 0, 16]],
  watchPlatform: (look) => (look === 1 ? [] : [["flame", -8, 2, 6]]),
  campfire: () => [["flame", 0, 0, 13], ["smoke", 0, -8, 20]],
  bonfire: () => [["flame", 0, 0, 25], ["smoke", 0, -16, 36]],
  brazier: (look) => [[look === 1 ? "blueFlame" : "flame", 0, 0, 8]],
  cauldron: (look) => [["steam", 0, 0, 17], [look === 1 ? "warmPulse" : "greenPulse", 0, 0, 30]],
  lantern: (look) => [[(["warmPulse", "bluePulse", "greenPulse"] as const)[look] ?? "warmPulse", 0, 0, 26]],
  smoke: () => [["smoke", 0, 0, 30]],
  abyss: () => [["whirl", 0, 0, 165]],
  slab: (look) => (look === 1 ? [["purpleFlame", 0, 0, 9]] : []),
  moonBasin: () => [["bluePulse", 0, 0, 76]],
  runestone: (look) => [[(["bluePulse", "greenPulse", "purplePulse", "warmPulse", "bluePulse"] as const)[look] ?? "bluePulse", 0, 0, 30]],
  lavaFace: () => [["warmPulse", -26, -8, 34], ["warmPulse", 26, -8, 34], ["warmPulse", 0, 34, 44], ["smoke", 0, 30, 32]],
  sigil: () => [["warmPulse", 0, 0, 130]],
  giantAnvil: () => [["warmPulse", 6, 2, 60]],
  darkCrystal: () => [["purplePulse", 0, 0, 62]],
  ironRod: () => [["sparks", 0, 0, 32]],
  iceCave: (look) => (look === 1 ? [["stillSnow", 62, 0, 50]] : []),
  deadTree: (look) => (look === 1 ? [["smoke", 0, -6, 20]] : []),
  mushroomRing: () => [["purplePulse", 0, 0, 58]],
  crystals: (look) => (look === 3 ? [] : [["bluePulse", 0, 0, 70]]),
  pool: (look) => (look === 4 ? [["warmPulse", 0, 0, 66]] : look === 2 ? [] : [["steam", 0, 0, 34]]),
  spring: () => [["steam", -40, 10, 52], ["steam", 32, -14, 60], ["steam", 0, 40, 44]],
  geyser: () => [["jet", -1, -1, 40]],
  nest: (look) => (look === 1 ? around8().map(([x, y], i) => ["flame", x * 112, y * 112, 11 + (i % 3) * 4] as const) : []),
  scorch: (look) => (look === 1 ? [["smoke", 0, 0, 24]] : []),
  lavaCracks: () => [["warmPulse", 0, 0, 70]],
};
function around8(): [number, number][] {
  const points: [number, number][] = [];
  around(8, (a) => points.push([Math.cos(a), Math.sin(a)]), 0.3);
  return points;
}

export function drawMoving(ctx: CanvasRenderingContext2D, o: Omit<Scenery, "type"> & { type: SceneryType | LandmarkType }, timeMs: number): void {
  const parts = MOVING[o.type]?.(o.look);
  if (!parts) return;
  const [cos, sin] = [Math.cos(o.angle) * o.scale, Math.sin(o.angle) * o.scale];
  const seed = (o.x * 0.013 + o.y * 0.029) % 10;
  for (const [effect, x, y, size] of parts) EFFECTS[effect](ctx, o.x + x * cos - y * sin, o.y + x * sin + y * cos, size * o.scale, timeMs, seed);
}

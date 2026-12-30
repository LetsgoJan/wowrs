import { COMBAT_STYLES, ELEMENT_COLORS, ELEMENTS, elementCircle } from "@prymoris/shared";
import { bigText, clamp01, elements, fadeAfter, glow, GOLD, mix, pop, ramp, shake, shockRing, sparks, token, triangle, type Ctx } from "../shorts/draw";
import { AT } from "./timing";

/** The first part: the combat triangle and the circle of the elements become one, and 21 ways to fight come out of it. */

const MIDDLE = { x: 540, y: 850 };
const SPARK_COLORS = [GOLD, "#fff3c4", ...ELEMENTS.map((e) => ELEMENT_COLORS[e])];

function background(ctx: Ctx, w: number, h: number, t: number): void {
  const g = ctx.createRadialGradient(MIDDLE.x, MIDDLE.y, 0, MIDDLE.x, MIDDLE.y, h * 0.65);
  g.addColorStop(0, "#303761");
  g.addColorStop(1, "#0c0f1c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Rays that turn slowly, brighter while the two come together.
  ctx.save();
  ctx.translate(MIDDLE.x, MIDDLE.y);
  ctx.rotate(t * 0.12);
  ctx.globalAlpha = 0.04 + 0.12 * ramp(t, AT.pull, AT.fused);
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 14; i++) {
    ctx.rotate((Math.PI * 2) / 14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1500, -150);
    ctx.lineTo(1500, 150);
    ctx.fill();
  }
  ctx.restore();
}

/** How far the two have come towards each other for the bump: slowly closer, then back with a swing. */
function bumpMove(t: number): number {
  if (t < AT.bump) return clamp01(t / AT.bump) ** 3;
  const after = t - AT.bump;
  return Math.exp(-after * 6) * Math.cos(after * 13);
}

function theTwo(ctx: Ctx, t: number): void {
  const pull = clamp01((t - AT.pull) / (AT.fused - AT.pull)) ** 3;
  const bump = bumpMove(t) * 62 * (1 - pull);
  const spin = pull * Math.PI * 2 + Math.max(0, t - AT.fused) * 5;
  const onTriangle = ramp(t, AT.triangle, AT.triangle + 0.2) * (1 - ramp(t, 3.1, AT.circle));
  const onCircle = ramp(t, AT.circle, AT.circle + 0.2) * (1 - ramp(t, AT.pull - 0.1, AT.pull + 0.1));
  const hit = 1 + 0.12 * fadeAfter(t, AT.fused, 0.3);

  ctx.save();
  ctx.globalAlpha = 1 - 0.6 * onTriangle;
  ctx.translate(MIDDLE.x, mix(1085 - bump, MIDDLE.y, pull));
  const wheel = (1 + 0.08 * onCircle) * mix(1, 1.3, pull) * hit;
  ctx.scale(wheel, wheel);
  elements(ctx, t, 270, spin * 0.5 + Math.sin(t * 1.5) * 0.04, onCircle);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 1 - 0.6 * onCircle;
  ctx.translate(MIDDLE.x, mix(530 + bump, MIDDLE.y, pull));
  const tri = (1 + 0.12 * onTriangle) * mix(1, 0.86, pull) * hit;
  ctx.scale(tri, tri);
  triangle(ctx, t, 190, -spin, onTriangle);
  ctx.restore();

  const labels = 1 - ramp(t, AT.pull, AT.pull + 0.25);
  ctx.save();
  ctx.globalAlpha = labels * (1 - 0.6 * onCircle);
  bigText(ctx, "RUNESCAPE", MIDDLE.x, 185, 92, "#ffe08a", 1 + 0.1 * onTriangle);
  ctx.globalAlpha = labels * (1 - 0.6 * onTriangle);
  bigText(ctx, "POKÉMON", MIDDLE.x, 1500, 92, "#ffe08a", 1 + 0.1 * onCircle);
  ctx.restore();

  sparks(ctx, t, AT.bump, MIDDLE.x, 735, 40, 520, SPARK_COLORS);
  shockRing(ctx, t, AT.bump, MIDDLE.x, 735, 420);
  shockRing(ctx, t, AT.fused, MIDDLE.x, MIDDLE.y, 900);
  sparks(ctx, t, AT.fused, MIDDLE.x, MIDDLE.y, 70, 900, SPARK_COLORS);
  glow(ctx, MIDDLE.x, MIDDLE.y, 620, "#fff3c4", ramp(t, AT.fused + 0.3, AT.burst));
}

function theWays(ctx: Ctx, t: number): void {
  const picked = ramp(t, AT.pick, AT.pick + 0.35);
  const circle = elementCircle();
  let pickedToken: (() => void) | undefined;
  circle.forEach((element, row) => {
    COMBAT_STYLES.forEach((style, column) => {
      const n = row * COMBAT_STYLES.length + column;
      const out = pop(t, AT.burst + 0.018 * n, 14);
      const x = mix(MIDDLE.x, MIDDLE.x + (column - 1) * 285, out);
      const y = mix(MIDDLE.y, 480 + row * 152 + Math.sin(t * 3 + n) * 4, out);
      if (element === "fire" && style === "magic") {
        pickedToken = () => token(ctx, element, style, mix(x, MIDDLE.x, picked), mix(y, 900, picked), 58 * out * mix(1, 4, picked));
        return;
      }
      ctx.save();
      ctx.globalAlpha = 1 - picked;
      token(ctx, element, style, x, y, 58 * out);
      ctx.restore();
    });
  });
  const count = Math.round(21 * clamp01((t - AT.burst) / (AT.count + 0.15 - AT.burst)));
  ctx.save();
  ctx.globalAlpha = 1 - picked;
  bigText(ctx, String(count), MIDDLE.x, 215, 190, "#ffe08a", pop(t, AT.burst) * (1 + 0.25 * fadeAfter(t, AT.count + 0.15, 0.25)));
  bigText(ctx, "WAYS TO FIGHT", MIDDLE.x, 355, 74, "#ffffff", pop(t, AT.count + 0.35));
  ctx.restore();
  pickedToken?.();
  sparks(ctx, t, AT.burst, MIDDLE.x, MIDDLE.y, 90, 1100, SPARK_COLORS);
}

export function drawFusion(ctx: Ctx, w: number, h: number, ms: number): void {
  const t = ms / 1000;
  background(ctx, w, h, t);
  ctx.save();
  shake(ctx, t, AT.bump, 26);
  shake(ctx, t, AT.fused, 34);
  if (t < AT.burst) theTwo(ctx, t);
  else theWays(ctx, t);
  ctx.restore();
  const flash = Math.max(fadeAfter(t, AT.burst, 0.3) ** 2, 0.5 * fadeAfter(t, AT.bump, 0.15), 0.6 * fadeAfter(t, AT.fused, 0.15));
  ctx.fillStyle = `rgba(255, 248, 220, ${flash})`;
  ctx.fillRect(0, 0, w, h);
}

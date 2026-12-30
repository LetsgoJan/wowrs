import { ELEMENT_COLORS, STRONG_DAMAGE_MULTIPLIER, STYLE_BONUS, elementDamageMultiplier, styleDamageMultiplier } from "@prymoris/shared";
import { BAD, bigText, fadeAfter, glow, GOOD, HEAVY, pop, ramp, shake, sparks, token, type Ctx } from "./draw";
import { AT, BOSS_WEAKNESSES, RIVAL, YOU, type Fighter } from "./timing";

/** What lies over the recordings: who fights with what, the damage, and the weaknesses of the boss. */

/** The attack of everybody in the arena with balanced levels (see Arena settings in docs/DESIGN.md). */
const ATTACK = 59;
const MIDDLE_X = 540;
/** The rival stands above you in the recordings, so its banner is at the top. Below 1540 are the texts of YouTube. */
const RIVAL_Y = 290;
const YOU_Y = 1400;

const latest = (list: readonly Fighter[], t: number) => list.findLast((f) => f.at <= t);

function damageOf(attacker: Fighter, target: Fighter): number {
  return Math.round(ATTACK * elementDamageMultiplier(attacker.element!, target.element!) * styleDamageMultiplier(attacker.style, target.style));
}

/** Who somebody fights as: the token with its name, that pops with every switch. */
function banner(ctx: Ctx, who: string, fighter: Fighter, y: number, t: number): void {
  const size = 78;
  const scale = pop(t, fighter.at - 0.04);
  const color = fighter.element ? ELEMENT_COLORS[fighter.element] : "#8a8a8a";
  ctx.save();
  ctx.translate(MIDDLE_X, y);
  ctx.scale(0.75 + 0.25 * scale, 0.75 + 0.25 * scale);
  ctx.font = `900 ${size}px ${HEAVY}`;
  const text = ctx.measureText(fighter.label).width;
  const width = text + 250;
  const fit = Math.min(1, 960 / width);
  ctx.scale(fit, fit);
  glow(ctx, 0, 0, 560, color, 0.5 * fadeAfter(t, fighter.at, 0.7));
  ctx.beginPath();
  ctx.roundRect(-width / 2, -76, width, 152, 76);
  ctx.fillStyle = "rgba(12, 15, 28, 0.88)";
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = color;
  ctx.stroke();
  token(ctx, fighter.element, fighter.style, -width / 2 + 92, 0, 62);
  bigText(ctx, fighter.label, -width / 2 + 200, 4, size, "#ffffff", 1, "left");
  bigText(ctx, who, 0, -104, 44, "#ffe08a");
  ctx.restore();
}

/** A hit that is counted, big in the middle. */
function damage(ctx: Ctx, amount: number, y: number, at: number, until: number, t: number, size: number, color: string): void {
  if (t < at || t > until) return;
  ctx.save();
  ctx.globalAlpha = 1 - ramp(t, until - 0.15, until);
  bigText(ctx, String(amount), MIDDLE_X, y, size, color, 1.9 - 0.9 * pop(t, at, 16));
  ctx.restore();
}

function boss(ctx: Ctx, t: number): void {
  const together = ramp(t, AT.sameTime - 0.15, AT.sameTime + 0.2);
  BOSS_WEAKNESSES.forEach(({ element, style }, i) => {
    const at = AT.weaknesses + i * 0.22;
    const pulse = 1 + 0.12 * together * Math.abs(Math.sin((t - AT.sameTime) * 9));
    token(ctx, element, style, MIDDLE_X + (i - 1) * 300, 420, 98 * pop(t, at) * pulse);
  });
  bigText(ctx, "3 WEAKNESSES", MIDDLE_X, 230, 96, "#ffffff", pop(t, AT.weaknesses));
  bigText(ctx, "AT THE SAME TIME", MIDDLE_X, 1400, 80, BAD, pop(t, AT.sameTime - 0.1));
}

export function drawOverlay(ctx: Ctx, w: number, h: number, ms: number): void {
  const t = ms / 1000;
  if (t < AT.gameplay || t >= AT.end) return;
  if (t >= AT.boss) return boss(ctx, t);

  // You are being beaten: the edges of the picture turn red with every hit.
  if (t > AT.melting - 0.7 && t < 25.5) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.18, w / 2, h / 2, h * 0.55);
    g.addColorStop(0, "transparent");
    g.addColorStop(1, "#c01010");
    ctx.save();
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 14);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  ctx.save();
  shake(ctx, t, AT.rightHit, 30);
  shake(ctx, t, AT.stamp, 16);
  const rival = latest(RIVAL, t);
  const you = latest(YOU, t);
  // While the rival is presented only its own banner shows.
  if (you && (t < 11.1 || t >= AT.counter)) banner(ctx, "YOU", you, YOU_Y, t);
  if (rival) banner(ctx, "RIVAL", rival, RIVAL_Y, t);

  if (t < 16.1) {
    ctx.globalAlpha = 1 - ramp(t, 15.95, 16.1);
    bigText(ctx, "PERFECT", MIDDLE_X, 560, 120, "#ffe08a", pop(t, 14.9));
    bigText(ctx, "COUNTER", MIDDLE_X, 690, 120, "#ffe08a", pop(t, 15.25));
    ctx.globalAlpha = 1;
  }
  damage(ctx, damageOf(latest(YOU, AT.wrongHit)!, latest(RIVAL, AT.wrongHit)!), 620, AT.wrongHit, 18.35, t, 190, "#c9ccd6");
  sparks(ctx, t, AT.rightHit, MIDDLE_X, 620, 60, 700, ["#ff7043", "#ffe08a", "#ffffff"]);
  damage(ctx, damageOf(latest(YOU, AT.rightHit)!, latest(RIVAL, AT.rightHit)!), 620, AT.rightHit, 21.5, t, 300, GOOD);
  if (t > AT.stamp && t < 21.5) {
    ctx.save();
    ctx.translate(MIDDLE_X, 860);
    ctx.rotate(-0.07);
    bigText(ctx, `x${(STRONG_DAMAGE_MULTIPLIER * STYLE_BONUS).toFixed(2)} DAMAGE`, 0, 0, 92, "#ffe08a", 2.2 - 1.2 * pop(t, AT.stamp, 16));
    ctx.restore();
  }
  ctx.restore();
}

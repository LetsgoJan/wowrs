import type { VisibleProjectile } from "../projectiles";
import { touchMode } from "../touchMode";
import { ARENA_MIDDLE, ELEMENTS, COMBAT_STYLES, ELEMENT_COLORS, arenaCamera, elementDamageMultiplier, styleDamageMultiplier, type BallState, type BossBar, type CombatStyle, type Element, type Mark, type SoloBoss } from "@prymoris/shared";
import { GROUND, type Frame, type SoloArt } from "./art";
import { at, c, disc, fan, lane, line, mixAngle, paintOn, round } from "./brush";
import { bonesArt } from "./bonesArt";
import { hermitArt } from "./hermitArt";
import { hourArt } from "./hourArt";
import { wireArt } from "./wireArt";
import { LANDED_MS, gliding, type SceneNow } from "./sceneBuffer";

/** Draws the arena of a solo boss (see Solo bosses in docs/DESIGN.md): its ground, the warnings, the boss and its health bar. */

const ART: Record<SoloBoss, SoloArt> = { hermit: hermitArt, bones: bonesArt, wire: wireArt, hour: hourArt };
/** The ground is painted this many times bigger than one unit, so it is sharp when the camera is close. */
const GROUND_SCALE = 1.6;
export const INVENTORY_WIDTH = 204;
const STING_SCALE = 1.5;

const grounds = new Map<SoloBoss, HTMLCanvasElement>();
function groundOf(boss: SoloBoss): HTMLCanvasElement {
  let canvas = grounds.get(boss);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = GROUND.w * GROUND_SCALE;
    canvas.height = GROUND.h * GROUND_SCALE;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(GROUND_SCALE, GROUND_SCALE);
    ctx.translate(-GROUND.x, -GROUND.y);
    paintOn(ctx);
    ART[boss].ground();
    grounds.clear(); // only the arena of now
    grounds.set(boss, canvas);
  }
  return canvas;
}

/** The camera in an arena stands still and shows all of it, above the spells at the bottom of the screen. */
export function soloCamera(screen: { width: number; height: number }): { x: number; y: number; zoom: number } {
  // The inventory is on the right of the screen; on a touch screen it is closed.
  return arenaCamera(screen, touchMode.on ? 30 : screen.height > 560 ? 76 : 116, !touchMode.on && screen.width > 1000 ? INVENTORY_WIDTH : 0);
}

/** Everything of one frame of a fight. */
export class SoloPicture {
  readonly quiet: ReadonlySet<string>;
  private frame: Frame;
  private art: SoloArt;

  constructor(now: SceneNow, balls: readonly BallState[], me: { x: number; y: number } | null, time: number) {
    const { scene, next, k } = now;
    this.art = ART[scene.boss];
    this.quiet = new Set(scene.quiet ?? []);
    this.frame = { ...now, balls, me, time, s: time / 1000, faces: mixAngle(scene.faces ?? 0, next.faces ?? scene.faces ?? 0, k) };
  }

  /** The ground and the warnings on it. */
  under(ctx: CanvasRenderingContext2D): void {
    const { scene, landed, time } = this.frame;
    const ground = groundOf(scene.boss);
    paintOn(ctx);
    ctx.drawImage(ground, GROUND.x, GROUND.y, GROUND.w, GROUND.h);
    ctx.save();
    this.art.under(this.frame);
    for (const mark of scene.marks) if (time >= mark.from) drawMark(mark, (time - mark.from) / (mark.at - mark.from));
    for (const mark of landed) if (time >= mark.at) this.art.landed?.(mark, (time - mark.at) / LANDED_MS, this.frame);
    this.art.figure?.(this.frame);
    ctx.restore();
  }

  /** Draws a ball when it is a part of the boss; false: it is not. */
  body(ctx: CanvasRenderingContext2D, ball: BallState): boolean {
    if (!ball.isNpc) return false;
    paintOn(ctx);
    ctx.save();
    this.art.body(ball, this.frame);
    ctx.restore();
    return true;
  }

  /** What flies, and what else goes over the balls. */
  over(ctx: CanvasRenderingContext2D): void {
    const { scene, next, k, s, time } = this.frame;
    paintOn(ctx);
    ctx.save();
    for (const ring of scene.rings) {
      const r = ((time - ring.from) * ring.v) / 1000;
      if (r > 0 && r < ring.reach) this.art.ring?.(ring, r, this.frame);
    }
    this.art.over(this.frame);
    for (const sting of gliding(scene.stings, next.stings, k)) at(sting.x, sting.y, sting.a, STING_SCALE, () => this.art.sting(sting.id, s));
    for (const bolt of scene.bolts) {
      const far = ((time - bolt.from) * bolt.v) / 1000;
      if (far > 0 && far < bolt.reach) this.art.bolt(bolt, bolt.x + Math.cos(bolt.a) * far, bolt.y + Math.sin(bolt.a) * far, this.frame);
    }
    ctx.restore();
  }

  shots(ctx: CanvasRenderingContext2D, shots: readonly VisibleProjectile[]): void {
    if (!this.art.shot) return;
    paintOn(ctx);
    for (const shot of shots) this.art.shot(shot, this.frame);
  }

  /** The health bar of the boss, at the top of the screen. */
  screen(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    paintOn(ctx);
    ctx.save();
    const { x, zoom } = soloCamera({ width, height });
    drawBar(this.frame.scene.bar, width / 2 + (ARENA_MIDDLE.x - x) * zoom, this.art.note?.(this.frame) ?? null, width, height);
    ctx.restore();
  }
}

function drawMark(mark: Mark, k: number): void {
  if (mark.shape === "lane") lane(mark.x, mark.y, mark.a, mark.l, mark.w, k);
  else if (mark.shape === "fan") fan(mark.x, mark.y, mark.r, mark.a, mark.half, k);
  else round(mark.x, mark.y, mark.r, k);
}

/** What does the most damage to a ball with this element and style. */
export function bestAgainst(ball: { element: Element; style: CombatStyle }): { element: Element; style: CombatStyle } {
  const best = <T>(list: readonly T[], worth: (v: T) => number) => list.reduce((a, b) => (worth(b) > worth(a) ? b : a));
  return { element: best(ELEMENTS, (e) => elementDamageMultiplier(e, ball.element)), style: best(COMBAT_STYLES, (s) => styleDamageMultiplier(s, ball.style)) };
}

function drawGlyph(style: CombatStyle): void {
  if (style === "melee") {
    line([[-6, 6], [7, -7]], "#fff", 3);
    line([[-6, -1], [1, 6]], "#fff", 2.4);
  } else if (style === "ranged") {
    line([[-7, 7], [7, -7]], "#fff", 2);
    line([[0, -7.5], [7.5, -7.5], [7.5, 0]], "#fff", 2.4);
  } else {
    disc(0, 0, 7.5, null, "#fff", 1.8);
    disc(0, 0, 3.8, "#fff");
  }
}
export function drawChip(x: number, y: number, r: number, { element, style }: { element: Element; style: CombatStyle }): void {
  disc(x, y, r, ELEMENT_COLORS[element], "#fff", 2);
  at(x, y, 0, r / 14, () => {
    c.shadowColor = "#000";
    c.shadowBlur = 3;
    drawGlyph(style);
  });
}

/** The name, the health with a line where every part of the fight ends, and what it is weak to now. */
function drawBar(bar: BossBar, center: number, note: string | null, width: number, height: number): void {
  const small = height < 560 || width < 700;
  const w = Math.min(small ? 220 : 400, width * 0.42);
  // Below the buttons in the corner when they are in the way.
  const [x, y] = [center - w / 2, small && !touchMode.on ? 84 : small ? 22 : 34];
  const thick = small ? 9 : 13;
  const text = (label: string, tx: number, ty: number, size: number, align: CanvasTextAlign) => {
    c.font = `bold ${size}px sans-serif`;
    c.textAlign = align;
    c.lineJoin = "round";
    c.lineWidth = 4;
    c.strokeStyle = "#000b";
    c.strokeText(label, tx, ty);
    c.fillStyle = "#fff";
    c.fillText(label, tx, ty);
  };
  c.textBaseline = "alphabetic";
  text(`${bar.name} (${bar.level})`, center, y - 7, small ? 13 : 18, "center");
  c.fillStyle = "#000b";
  c.fillRect(x - 3, y - 3, w + 6, thick + 6);
  c.fillStyle = "#5a1616";
  c.fillRect(x, y, w, thick);
  c.fillStyle = "#e53935";
  c.fillRect(x, y, w * Math.max(0, Math.min(1, bar.left)), thick);
  for (const part of bar.parts) {
    c.fillStyle = "#fffc";
    c.fillRect(x + w * part - 1, y - 2, 2, thick + 4);
  }
  const r = small ? 10 : 13;
  if (note) text(note, center, y + thick + (bar.now.length > 0 ? r * 2 + 28 : 22), small ? 12 : 15, "center");
  if (bar.now.length === 0) return;
  const label = "Weak to";
  const size = small ? 11 : 14;
  c.font = `bold ${size}px sans-serif`;
  const all = c.measureText(label).width + 8 + bar.now.length * (r * 2 + 6);
  const left = center - all / 2;
  const middle = y + thick + 8 + r;
  text(label, left, middle + size * 0.35, size, "left");
  bar.now.forEach((body, i) => drawChip(left + all - (bar.now.length - i) * (r * 2 + 6) + r + 3, middle, r, bestAgainst(body)));
}

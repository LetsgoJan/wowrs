import { ELEMENTS, type BallState, type DamageDone, type PerElement } from "@wowrs/shared";
import { COIN_COLOR, type VisibleCoinPopup } from "./jobFeedback";

/** The "-12" on who takes damage and the "+12" of XP above the own name (see Interface in docs/DESIGN.md). */

/** How long a popup shows (ms), and the last part of it in which it fades out. */
export const HIT_POPUP_MS = 800;
const FADE_MS = 300;
const DAMAGE_COLOR = "#ff3b30";
const XP_COLOR = "#c260d6";
const FONT = "bold 15px system-ui, sans-serif";
/** The room a popup takes in height, and between two popups (pixels). */
const HEIGHT = 16;
const GAP = 2;

export interface VisibleHitPopup {
  text: string;
  alpha: number;
}

/** A popup on a ball, or where that was last seen (world coordinates). */
export interface VisibleDamage extends VisibleHitPopup {
  x: number;
  y: number;
}

/** The number in a popup: whole, or with a decimal when it is less than 1; null when there is nothing to show. */
export function popupNumber(amount: number): string | null {
  const shown = amount < 1 ? Math.round(amount * 10) / 10 : Math.round(amount);
  return shown > 0 ? shown.toLocaleString("en-US") : null;
}

function alphaAt(age: number): number {
  return Math.min(1, (HIT_POPUP_MS - age) / FADE_MS);
}

/** The damage popups: one per ball, a new one replaces the old. Shown at the same time as the balls, a bit in the past. */
export class DamagePopups {
  private coming: DamageDone[] = [];
  private shown = new Map<string, { text: string; at: number; x: number; y: number }>();

  receive(damage: readonly DamageDone[] = []): void {
    this.coming.push(...damage);
  }

  /** The popups to draw when the balls are shown as they were at server time `shownTime`. */
  visible(shownTime: number, balls: readonly Pick<BallState, "id" | "x" | "y">[]): VisibleDamage[] {
    this.coming = this.coming.filter((d) => {
      if (d.at > shownTime) return true;
      const number = popupNumber(d.amount);
      if (number) this.shown.set(d.id, { text: `-${number}`, at: d.at, x: d.x, y: d.y });
      return false;
    });
    for (const [id, p] of this.shown) if (shownTime - p.at >= HIT_POPUP_MS) this.shown.delete(id);
    if (this.shown.size === 0) return [];
    for (const b of balls) {
      const popup = this.shown.get(b.id);
      if (popup) Object.assign(popup, { x: b.x, y: b.y });
    }
    return [...this.shown.values()].map(({ text, at, x, y }) => ({ text, x, y, alpha: alphaAt(shownTime - at) }));
  }

  clear(): void {
    this.coming = [];
    this.shown.clear();
  }
}

/** The popup of the XP the own player earns: a new one replaces the old. */
export class XpPopup {
  private last: number | null = null;
  private popup: { text: string; start: number } | null = null;

  update(now: number, xp: PerElement): void {
    const total = ELEMENTS.reduce((sum, e) => sum + xp[e], 0);
    const number = this.last === null ? null : popupNumber(total - this.last);
    if (number) this.popup = { text: `+${number}`, start: now };
    this.last = total;
  }

  visible(now: number): VisibleHitPopup | null {
    if (!this.popup || now - this.popup.start >= HIT_POPUP_MS) return null;
    return { text: this.popup.text, alpha: alphaAt(now - this.popup.start) };
  }

  clear(): void {
    this.last = null;
    this.popup = null;
  }
}

/** A text with its middle at (x, y), in pixels. */
export interface PopupBox {
  x: number;
  y: number;
  width: number;
  /** It only makes room upwards. */
  up?: boolean;
}

/**
 * Moves popups that overlap one before them in the list to the closest free height (`up`: only upwards). The first ones
 * stay where they are.
 */
export function withoutOverlap<T extends PopupBox>(popups: readonly T[]): T[] {
  const placed: T[] = [];
  for (const popup of popups) {
    const beside = placed.filter((p) => Math.abs(p.x - popup.x) < (p.width + popup.width) / 2 + GAP);
    // The closest free height is its own, or right above or below another popup.
    const y = [popup.y, ...beside.flatMap((p) => [p.y - HEIGHT - GAP, p.y + HEIGHT + GAP])]
      .filter((at) => (!popup.up || at <= popup.y) && beside.every((p) => Math.abs(p.y - at) >= HEIGHT + GAP - 0.001))
      .reduce((best, at) => (Math.abs(at - popup.y) < Math.abs(best - popup.y) ? at : best));
    placed.push({ ...popup, y });
  }
  return placed;
}

/**
 * Draws all popups in the world: damage on the balls, and XP and coins above (x, top): what is above the own ball, in
 * pixels. Expects world coordinates at this zoom; the texts keep their size.
 */
export function drawPopups(
  ctx: CanvasRenderingContext2D,
  zoom: number,
  damage: readonly VisibleDamage[],
  own: { x: number; top: number; xp: VisibleHitPopup | null; coins: readonly VisibleCoinPopup[] } | null,
): void {
  if (damage.length === 0 && !own?.xp && !own?.coins.length) return;
  ctx.save();
  ctx.scale(1 / zoom, 1 / zoom);
  ctx.font = FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.8)";
  const popups: (Omit<PopupBox, "width"> & VisibleHitPopup & { color: string })[] = [];
  if (own) {
    const { x, top, xp, coins } = own;
    if (xp) popups.push({ ...xp, x, y: top, color: XP_COLOR, up: true });
    // The newest coins are the lowest: older ones make room for them.
    for (const c of [...coins].reverse()) popups.push({ text: c.text, alpha: c.alpha, x, y: top - c.rise, color: COIN_COLOR, up: true });
  }
  for (const d of damage) popups.push({ text: d.text, alpha: d.alpha, x: d.x * zoom, y: d.y * zoom, color: DAMAGE_COLOR });
  for (const p of withoutOverlap(popups.map((popup) => ({ ...popup, width: ctx.measureText(popup.text).width + ctx.lineWidth })))) {
    ctx.globalAlpha = p.alpha;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.restore();
}

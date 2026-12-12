import { COIN_POPUP_MS, JOB_NOTICE_MS } from "@wowrs/shared";
import { ELEMENT_BAR_RADIUS, elementBarLayout } from "./elementBar";

/** What a player is told about jobs: a message above the elemental spells, and "+224 coins" after a success. */

/** The last part of a notice's time in which it fades out (ms). */
const NOTICE_FADE_MS = 500;
/** How far "+224 coins" rises above the ball while it fades (pixels). */
export const COIN_POPUP_RISE = 30;
const NOTICE_FONT = "bold 18px system-ui, sans-serif";
const COIN_FONT = "bold 15px system-ui, sans-serif";
const NOTICE_COLOR = "#ffffff";
export const COIN_COLOR = "#f5c542";

/** One message at a time: a new one replaces the old. */
export class Notice {
  private text: string | null = null;
  private start = 0;

  show(text: string, now: number): void {
    this.text = text;
    this.start = now;
  }

  /** The text and how visible it is (1 = fully, fading out at the end), or null when there is none. */
  visible(now: number): { text: string; alpha: number } | null {
    const age = now - this.start;
    if (this.text === null || age >= JOB_NOTICE_MS) return null;
    return { text: this.text, alpha: Math.min(1, (JOB_NOTICE_MS - age) / NOTICE_FADE_MS) };
  }

  clear(): void {
    this.text = null;
  }
}

export interface VisibleCoinPopup {
  text: string;
  alpha: number;
  /** How far it has risen above its start (pixels). */
  rise: number;
}

/** The "+224 coins" texts above the own ball: each rises and fades out in COIN_POPUP_MS. */
export class CoinPopups {
  private popups: { coins: number; start: number }[] = [];

  add(coins: number, now: number): void {
    this.popups.push({ coins, start: now });
  }

  visible(now: number): VisibleCoinPopup[] {
    this.popups = this.popups.filter((p) => now - p.start < COIN_POPUP_MS);
    return this.popups.map((p) => {
      const t = Math.max(0, (now - p.start) / COIN_POPUP_MS);
      return { text: `+${p.coins.toLocaleString("en-US")} coins`, alpha: 1 - t, rise: t * COIN_POPUP_RISE };
    });
  }

  clear(): void {
    this.popups = [];
  }
}

/** Draws the notice centered above the elemental spells. Expects a context in screen coordinates. */
export function drawNotice(ctx: CanvasRenderingContext2D, width: number, height: number, notice: { text: string; alpha: number }): void {
  const y = elementBarLayout(width, height)[0].y - ELEMENT_BAR_RADIUS - 24;
  ctx.save();
  ctx.globalAlpha = notice.alpha;
  ctx.font = NOTICE_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.8)";
  ctx.strokeText(notice.text, width / 2, y);
  ctx.fillStyle = NOTICE_COLOR;
  ctx.fillText(notice.text, width / 2, y);
  ctx.restore();
}

/** Draws the coin popups above a ball at (x, top), in world coordinates. */
export function drawCoinPopups(ctx: CanvasRenderingContext2D, x: number, top: number, popups: readonly VisibleCoinPopup[]): void {
  ctx.save();
  ctx.font = COIN_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  for (const p of popups) {
    ctx.globalAlpha = p.alpha;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.8)";
    ctx.strokeText(p.text, x, top - p.rise);
    ctx.fillStyle = COIN_COLOR;
    ctx.fillText(p.text, x, top - p.rise);
  }
  ctx.restore();
}

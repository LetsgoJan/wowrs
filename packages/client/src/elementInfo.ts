import { STATS_PANEL } from "./statsPanel";
import {
  ELEMENT_COLORS,
  ELEMENT_INFO_FADE_MS,
  ELEMENT_INFO_SHOW_MS,
  elementMatchups,
  type Element,
} from "@wowrs/shared";

/**
 * Shows the strengths and weaknesses of the own element for a while after
 * switching element (not when joining), then fades out.
 */
export class ElementInfoPopup {
  private lastElement: Element | null = null;
  private shownAt: number | null = null;

  update(now: number, element: Element): void {
    if (this.lastElement !== null && element !== this.lastElement) this.shownAt = now;
    this.lastElement = element;
  }

  alpha(now: number): number {
    if (this.shownAt === null) return 0;
    const fading = now - this.shownAt - ELEMENT_INFO_SHOW_MS;
    if (fading <= 0) return 1;
    return Math.max(0, 1 - fading / ELEMENT_INFO_FADE_MS);
  }

  /** Hides the panel immediately. */
  dismiss(): void {
    this.shownAt = null;
  }

  clear(): void {
    this.lastElement = null;
    this.shownAt = null;
  }
}

export interface InfoSegment {
  text: string;
  color: string;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const LABEL = "#ffffff";
const MUTED = "#bdbdbd";

/** The lines of the panel, each made of colored segments. */
export function elementInfoLines(element: Element): InfoSegment[][] {
  const m = elementMatchups(element);
  const names = (elements: Element[]): InfoSegment[] =>
    elements.flatMap((e, i) => [
      ...(i > 0 ? [{ text: ", ", color: MUTED }] : []),
      { text: capitalize(e), color: ELEMENT_COLORS[e] },
    ]);
  return [
    [{ text: capitalize(element), color: ELEMENT_COLORS[element] }],
    [{ text: "Strong against:", color: LABEL }],
    [{ text: "+50%  ", color: MUTED }, ...names(m.strongAgainst.plus50)],
    [{ text: "+25%  ", color: MUTED }, ...names(m.strongAgainst.plus25)],
    [{ text: "Weak against:", color: LABEL }],
    [{ text: "+50%  ", color: MUTED }, ...names(m.weakAgainst.plus50)],
    [{ text: "+25%  ", color: MUTED }, ...names(m.weakAgainst.plus25)],
  ];
}

const MARGIN = 12;
const PADDING = 10;
const WIDTH = 220;
const LINE_HEIGHT = 22;

/** Where the panel is: top left, just right of the stats panel, their tops level. */
export function elementInfoPosition(): { left: number; top: number } {
  return { left: STATS_PANEL.left + STATS_PANEL.width + MARGIN, top: STATS_PANEL.top };
}

/** Draws the panel next to the stats panel. Expects a context in screen coordinates. */
export function drawElementInfo(ctx: CanvasRenderingContext2D, element: Element, alpha: number): void {
  if (alpha <= 0) return;
  const lines = elementInfoLines(element);
  const height = PADDING * 2 + lines.length * LINE_HEIGHT;
  const { left, top } = elementInfoPosition();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(left, top, WIDTH, height);
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  lines.forEach((segments, i) => {
    let x = left + PADDING;
    const y = top + PADDING + LINE_HEIGHT * i + LINE_HEIGHT / 2;
    for (const segment of segments) {
      ctx.fillStyle = segment.color;
      ctx.fillText(segment.text, x, y);
      x += ctx.measureText(segment.text).width;
    }
  });
  ctx.restore();
}

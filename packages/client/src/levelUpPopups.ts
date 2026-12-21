import {
  ELEMENTS,
  ELEMENT_COLORS,
  LEVEL_UP_POPUP_FADE_START,
  LEVEL_UP_POPUP_MS,
  LEVEL_UP_POPUP_RISE,
  COMBAT_STYLES,
  type CombatStyle,
  type Element,
  type StyleLevels,
} from "@wowrs/shared";

interface Popup {
  element: Element;
  style: CombatStyle;
  level: number;
  start: number;
}

export interface VisiblePopup {
  text: string;
  color: string;
  /** 1 = fully visible, 0 = gone. */
  alpha: number;
  /** How far the text has risen, in pixels. */
  rise: number;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Detects level ups of the own player (every element in every combat style) and keeps the popups that show them,
 * e.g. "Fire ranged level 15!" in the element's color, rising and fading out.
 */
export class LevelUpPopups {
  private lastLevels: StyleLevels | null = null;
  private popups: Popup[] = [];

  update(now: number, levels: StyleLevels): void {
    const last = this.lastLevels;
    if (last) {
      for (const style of COMBAT_STYLES) {
        for (const element of ELEMENTS) {
          if (levels[style][element] > last[style][element]) this.popups.push({ element, style, level: levels[style][element], start: now });
        }
      }
    }
    this.lastLevels = { melee: { ...levels.melee }, ranged: { ...levels.ranged }, magic: { ...levels.magic } };
    this.popups = this.popups.filter((p) => now - p.start < LEVEL_UP_POPUP_MS);
  }

  visible(now: number): VisiblePopup[] {
    return this.popups
      .filter((p) => now - p.start < LEVEL_UP_POPUP_MS)
      .map((p) => {
        const t = Math.max(0, (now - p.start) / LEVEL_UP_POPUP_MS); // 0..1
        const fade = (t - LEVEL_UP_POPUP_FADE_START) / (1 - LEVEL_UP_POPUP_FADE_START);
        return {
          text: `${capitalize(p.element)} ${p.style} level ${p.level}!`,
          color: ELEMENT_COLORS[p.element],
          alpha: Math.min(1, Math.max(0, 1 - fade)),
          rise: t * LEVEL_UP_POPUP_RISE,
        };
      });
  }

  /** Removes all popups immediately. */
  dismiss(): void {
    this.popups = [];
  }

  clear(): void {
    this.lastLevels = null;
    this.popups = [];
  }
}

/** Draws the popups a bit above the center of the screen. Expects screen coordinates. */
export function drawLevelUpPopups(
  ctx: CanvasRenderingContext2D,
  screenWidth: number,
  screenHeight: number,
  popups: VisiblePopup[],
): void {
  if (popups.length === 0) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 48px system-ui, sans-serif";
  ctx.lineJoin = "round";
  popups.forEach((popup, i) => {
    const x = screenWidth / 2;
    const y = screenHeight / 2 - 100 + i * 56 - popup.rise;
    ctx.globalAlpha = popup.alpha;
    // Black outline keeps light colors (ice, steam) readable on the white world.
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#000";
    ctx.strokeText(popup.text, x, y);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, x, y);
  });
  ctx.restore();
}

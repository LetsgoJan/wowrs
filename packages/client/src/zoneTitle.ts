/**
 * The name of a zone, big on the screen when the player walks into it (see Zones in docs/DESIGN.md).
 */

export const ZONE_TITLE_MS = 4000;
const FADE_IN_MS = 600;
const FADE_OUT_MS = 1200;
/** Walking out and back in within this time does not show the name again. */
export const ZONE_TITLE_AGAIN_MS = 20_000;

export class ZoneTitle {
  private zone: string | null = null;
  private shown: { name: string; at: number } | null = null;
  /** When the player was last in each zone. */
  private lastIn = new Map<string, number>();

  /** Call every frame with the name of the zone the player is in, or null. */
  update(now: number, zone: string | null): void {
    if (zone !== null) {
      const last = this.lastIn.get(zone);
      if (zone !== this.zone && (last === undefined || now - last > ZONE_TITLE_AGAIN_MS)) this.shown = { name: zone, at: now };
      this.lastIn.set(zone, now);
    }
    this.zone = zone;
  }

  visible(now: number): { text: string; alpha: number } | null {
    if (!this.shown) return null;
    const ms = now - this.shown.at;
    if (ms >= ZONE_TITLE_MS) return null;
    return { text: this.shown.name, alpha: Math.max(0, Math.min(1, ms / FADE_IN_MS, (ZONE_TITLE_MS - ms) / FADE_OUT_MS)) };
  }

  clear(): void {
    this.zone = null;
    this.shown = null;
    this.lastIn.clear();
  }
}

/** Draws the name above the middle of the screen, between two lines. Expects screen coordinates. */
export function drawZoneTitle(ctx: CanvasRenderingContext2D, width: number, height: number, title: { text: string; alpha: number }): void {
  const x = width / 2;
  const y = height * 0.24;
  ctx.save();
  ctx.globalAlpha = title.alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.font = `${Math.min(68, width / 9)}px "Pirata One", "Old English Text MT", serif`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(20, 12, 4, 0.85)";
  ctx.strokeText(title.text, x, y);
  ctx.fillStyle = "#f0cf7a";
  ctx.fillText(title.text, x, y);
  const half = ctx.measureText(title.text).width / 2;
  for (const lineY of [y - 46, y + 46]) {
    ctx.fillStyle = "rgba(20, 12, 4, 0.85)";
    ctx.fillRect(x - half - 2, lineY - 2, half * 2 + 4, 6);
    ctx.fillStyle = "#c79a45";
    ctx.fillRect(x - half, lineY, half * 2, 2);
  }
  ctx.restore();
}

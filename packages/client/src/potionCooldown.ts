/** How long until the next potion can be drunk: shown on every potion in the inventory. */

export interface VisibleCooldown {
  /** How much of the cooldown is left, from 1 to 0. */
  fraction: number;
  /** The seconds left, rounded up. */
  seconds: number;
}

/** Keeps the cooldown the server told about. */
export class PotionCooldown {
  private current: { until: number; ms: number } | null = null;

  start(ms: number, now: number): void {
    this.current = { until: now + ms, ms };
  }

  /** The cooldown to show at time `now` (ms), or null when a potion can be drunk. */
  visible(now: number): VisibleCooldown | null {
    if (!this.current || now >= this.current.until) return null;
    const left = this.current.until - now;
    return { fraction: Math.min(1, left / this.current.ms), seconds: Math.ceil(left / 1000) };
  }

  clear(): void {
    this.current = null;
  }
}

/** Draws the cooldown over a slot of the inventory: a dark shade that shrinks clockwise, with the seconds left. */
export function drawPotionCooldown(ctx: CanvasRenderingContext2D, slot: { x: number; y: number; width: number; height: number }, cooldown: VisibleCooldown): void {
  const x = slot.x + slot.width / 2;
  const y = slot.y + slot.height / 2;
  const top = -Math.PI / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(slot.x, slot.y, slot.width, slot.height);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(x, y);
  // From where the hand of the clock is now, on to the top again. The circle covers the corners of the slot.
  ctx.arc(x, y, slot.width, top + (1 - cooldown.fraction) * Math.PI * 2, top + Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
  ctx.fill();
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText(String(cooldown.seconds), x, y);
  ctx.fillText(String(cooldown.seconds), x, y);
  ctx.restore();
}

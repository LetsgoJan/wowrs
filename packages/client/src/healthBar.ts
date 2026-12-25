import { BALL_RADIUS, HEALTHBAR_FADE_DELAY_MS, HEALTHBAR_FADE_MS, type BallState } from "@prymoris/shared";

const HEALTHBAR_WIDTH = BALL_RADIUS * 4;
export const HEALTHBAR_HEIGHT = 5;
const HEALTHBAR_GAP = 6;

/** Where the health bar of a ball is, below it (world coordinates). A big boss has a wider one. */
export function healthBarPlace(ball: Pick<BallState, "x" | "y" | "radius">): { x: number; y: number; width: number } {
  const width = Math.max(HEALTHBAR_WIDTH, ball.radius * 1.6);
  return { x: ball.x - width / 2, y: ball.y + ball.radius + HEALTHBAR_GAP, width };
}

/**
 * Tracks per ball since when its health has been at max, and derives
 * how visible the health bar is (1 = visible, 0 = gone).
 */
export class HealthBarFader {
  private fullSince = new Map<string, number>();
  /** The balls of the last update. */
  private known = new Set<string>();

  update(now: number, balls: BallState[]): void {
    const present = new Set<string>();
    for (const p of balls) {
      present.add(p.id);
      if (p.health >= p.maxHealth) {
        // A ball that comes into view with full health has no bar.
        if (!this.fullSince.has(p.id)) this.fullSince.set(p.id, this.known.has(p.id) ? now : -Infinity);
      } else {
        this.fullSince.delete(p.id);
      }
    }
    for (const id of this.fullSince.keys()) {
      if (!present.has(id)) this.fullSince.delete(id);
    }
    this.known = present;
  }

  alpha(id: string, now: number): number {
    const since = this.fullSince.get(id);
    if (since === undefined) return 1;
    const fading = now - since - HEALTHBAR_FADE_DELAY_MS;
    if (fading <= 0) return 1;
    return Math.max(0, 1 - fading / HEALTHBAR_FADE_MS);
  }

  clear(): void {
    this.fullSince.clear();
    this.known.clear();
  }
}

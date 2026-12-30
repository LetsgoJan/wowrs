import { ELEMENT_COLORS, PROJECTILES, projectileEndTime, projectileFlying, projectilePosition, type ProjectileEnd, type ProjectileShot } from "@prymoris/shared";

/** Projectiles are forgotten this long after they stopped flying (ms of server time). */
const FORGET_AFTER_MS = 2000;

/** A projectile to draw: where it is, which way it flies, its style and element. */
export interface VisibleProjectile {
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Where it was shot. */
  from: { x: number; y: number };
  style: ProjectileShot["style"];
  element: ProjectileShot["element"];
}

/** Who shoots is seen shooting until its next shot is due and this much longer (ms), so that it does not turn away in between. */
export const SHOOTING_MARGIN_MS = 100;

/** A player that just shot: the way it shot, and how far it is to its next shot (0: right after a shot, 1: it can shoot again). */
export interface VisibleShooter {
  angle: number;
  progress: number;
}

/**
 * The projectiles of ranged and magic as the client knows them: the server only sends when one was shot and when it hit
 * a ball; the client works out where it is in between. Rendering only.
 */
export class ProjectileView {
  private shots = new Map<number, ProjectileShot>();
  private endAt = new Map<number, number>();

  /** The state of the server at `serverTime` arrived. */
  receive(serverTime: number, shots: readonly ProjectileShot[] = [], ends: readonly ProjectileEnd[] = []): void {
    for (const s of shots) this.shots.set(s.id, s);
    for (const e of ends) this.endAt.set(e.id, e.time);
    for (const [id, s] of this.shots) {
      const end = Math.min(this.endAt.get(id) ?? Infinity, projectileEndTime(s));
      if (end < serverTime - FORGET_AFTER_MS) {
        this.shots.delete(id);
        this.endAt.delete(id);
      }
    }
    // An end can come for a projectile shot outside the view: it is not kept.
    for (const id of this.endAt.keys()) if (!this.shots.has(id)) this.endAt.delete(id);
  }

  /** The projectiles flying at server time `t`. */
  visible(t: number): VisibleProjectile[] {
    const out: VisibleProjectile[] = [];
    for (const [id, s] of this.shots) {
      // Beyond the terrain of its shooter it is only seen when it hits someone there (a sea monster).
      if (!projectileFlying(s, t) || t >= (this.endAt.get(id) ?? projectileEndTime(s))) continue;
      out.push({ ...projectilePosition(s, t), dx: s.dx, dy: s.dy, from: { x: s.x, y: s.y }, style: s.style, element: s.element });
    }
    return out;
  }

  /** The players that shoot at server time `t`, by id: each by its last shot. */
  shooters(t: number): Map<string, VisibleShooter> {
    const last = new Map<string, ProjectileShot>();
    for (const s of this.shots.values()) {
      if (s.by === undefined || s.firedAt > t || t - s.firedAt >= PROJECTILES[s.style].intervalMs + SHOOTING_MARGIN_MS) continue;
      if (s.firedAt >= (last.get(s.by)?.firedAt ?? -Infinity)) last.set(s.by, s);
    }
    return new Map([...last].map(([id, s]) => [id, { angle: Math.atan2(s.dy, s.dx), progress: Math.min(1, (t - s.firedAt) / PROJECTILES[s.style].intervalMs) }]));
  }

  clear(): void {
    this.shots.clear();
    this.endAt.clear();
  }
}

/** Length of the streak of a ranged projectile, behind it. */
const STREAK = 12;

/** Draws the projectiles: ranged as a small streak in the color of its element, magic as a large glowing ball. Expects world coordinates. */
export function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: readonly VisibleProjectile[]): void {
  ctx.save();
  ctx.lineCap = "round";
  for (const p of projectiles) {
    const color = ELEMENT_COLORS[p.element];
    const radius = PROJECTILES[p.style].radius;
    if (p.style === "ranged") {
      ctx.beginPath();
      ctx.moveTo(p.x - p.dx * STREAK, p.y - p.dy * STREAK);
      ctx.lineTo(p.x, p.y);
      ctx.lineWidth = radius * 2 + 2;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
      ctx.stroke();
      ctx.lineWidth = radius * 2;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = "#fff";
      ctx.fill();
    } else {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius * 1.8);
      glow.addColorStop(0, "#fff");
      glow.addColorStop(0.35, color);
      glow.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 1.8, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
      ctx.stroke();
    }
  }
  ctx.restore();
}

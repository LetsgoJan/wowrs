import { BULLET_LIFETIME_MS, bulletFlying, bulletPosition, type BulletHit, type BulletShot } from "@prymoris/shared";

/** Bullets are forgotten this long after they stopped flying (ms of server time). */
const FORGET_AFTER_MS = 2000;

/**
 * The fire bullets as the client knows them: the server only sends when a bullet was fired
 * and when it hit something; the client works out where it is in between. Rendering only.
 */
export class BulletView {
  private shots = new Map<number, BulletShot>();
  private hitAt = new Map<number, number>();

  /** The state of the server at `serverTime` arrived. */
  receive(serverTime: number, shots: readonly BulletShot[], hits: readonly BulletHit[]): void {
    for (const s of shots) this.shots.set(s.id, s);
    for (const h of hits) this.hitAt.set(h.id, h.time);
    for (const [id, s] of this.shots) {
      const end = Math.min(this.hitAt.get(id) ?? Infinity, s.firedAt + BULLET_LIFETIME_MS);
      if (end < serverTime - FORGET_AFTER_MS) {
        this.shots.delete(id);
        this.hitAt.delete(id);
      }
    }
    // The server also sends the hits of bullets that were fired out of sight.
    for (const id of this.hitAt.keys()) if (!this.shots.has(id)) this.hitAt.delete(id);
  }

  /** Positions of the bullets flying at time `t` of the server. */
  positions(t: number): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    for (const [id, s] of this.shots) {
      if (bulletFlying(s, t) && t < (this.hitAt.get(id) ?? Infinity)) out.push(bulletPosition(s, t));
    }
    return out;
  }

  clear(): void {
    this.shots.clear();
    this.hitAt.clear();
  }
}

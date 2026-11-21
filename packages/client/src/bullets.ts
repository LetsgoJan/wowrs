import { BULLET_LIFETIME_MS, bulletFlying, bulletPosition, type BulletHit, type BulletShot } from "@wowrs/shared";

/** Bullets are forgotten this long after they stopped flying (ms of server time). */
const FORGET_AFTER_MS = 2000;

/**
 * The fire bullets as the client knows them: the server only sends when a bullet was fired
 * and when it hit something; the client works out where it is in between. Rendering only.
 */
export class BulletView {
  private shots = new Map<number, BulletShot>();
  private hitAt = new Map<number, number>();
  /** Client time minus server time; the smallest seen (the message with the least delay). */
  private offset: number | null = null;

  /** A state message arrived at client time `clientNow`. */
  receive(clientNow: number, serverTime: number, shots: readonly BulletShot[], hits: readonly BulletHit[]): void {
    const offset = clientNow - serverTime;
    if (this.offset === null || offset < this.offset) this.offset = offset;
    for (const s of shots) this.shots.set(s.id, s);
    for (const h of hits) this.hitAt.set(h.id, h.time);
    for (const [id, s] of this.shots) {
      const end = Math.min(this.hitAt.get(id) ?? Infinity, s.firedAt + BULLET_LIFETIME_MS);
      if (end < serverTime - FORGET_AFTER_MS) {
        this.shots.delete(id);
        this.hitAt.delete(id);
      }
    }
  }

  /** Server time that corresponds to client time `clientTime` (null before the first message). */
  serverTime(clientTime: number): number | null {
    return this.offset === null ? null : clientTime - this.offset;
  }

  /** Positions of the bullets flying at client time `clientTime`. */
  positions(clientTime: number): { x: number; y: number }[] {
    const t = this.serverTime(clientTime);
    if (t === null) return [];
    const out: { x: number; y: number }[] = [];
    for (const [id, s] of this.shots) {
      if (bulletFlying(s, t) && t < (this.hitAt.get(id) ?? Infinity)) out.push(bulletPosition(s, t));
    }
    return out;
  }

  clear(): void {
    this.shots.clear();
    this.hitAt.clear();
    this.offset = null;
  }
}

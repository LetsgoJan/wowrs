import {
  BULLET_DAMAGE,
  FIRE_SPITTER_SHOTS_PER_SECOND,
  bulletFlying,
  bulletHitTime,
  type BulletHit,
  type BulletShot,
} from "@prymoris/shared";
import type { Ball } from "./ball";

/** Returns a number in [0, 1). */
type Random = () => number;

/**
 * The fire spitters and their bullets. Every spitter fires at random moments,
 * FIRE_SPITTER_SHOTS_PER_SECOND times per second on average (the waits between shots are
 * exponentially distributed), each time in a random direction. Bullets fly over all terrain
 * and only hit players; a bullet that hits a player deals BULLET_DAMAGE and is gone.
 */
export class FireSpitters {
  private spitters: { x: number; y: number; nextShotAt: number }[];
  private flying: BulletShot[] = [];
  private nextId = 1;
  private shots: BulletShot[] = [];
  private hits: BulletHit[] = [];

  constructor(
    positions: readonly { x: number; y: number }[],
    private random: Random,
    now = 0,
  ) {
    this.spitters = positions.map((p) => ({ ...p, nextShotAt: now + this.waitMs() }));
  }

  /** Time until the next shot of a spitter (ms). */
  private waitMs(): number {
    // At least 1 ms: with a random number of 0 it would never stop shooting.
    return Math.max(1, (-Math.log(1 - this.random()) / FIRE_SPITTER_SHOTS_PER_SECOND) * 1000);
  }

  /**
   * Fires the shots due in (from, to] (server time in ms), moves all bullets over that interval
   * and returns the damage to players per id. Each bullet hits the player it touches first.
   */
  tick(from: number, to: number, players: readonly Ball[]): Map<string, number> {
    for (const s of this.spitters) {
      while (s.nextShotAt <= to) {
        const angle = this.random() * Math.PI * 2;
        const shot = { id: this.nextId++, x: s.x, y: s.y, dx: Math.cos(angle), dy: Math.sin(angle), firedAt: s.nextShotAt };
        this.flying.push(shot);
        this.shots.push(shot);
        s.nextShotAt += this.waitMs();
      }
    }

    const damage = new Map<string, number>();
    this.flying = this.flying.filter((shot) => {
      let hitTime = Infinity;
      let victim: Ball | null = null;
      for (const p of players) {
        const t = bulletHitTime(shot, from, to, p.x, p.y, p.tickStart);
        if (t !== null && t < hitTime) {
          hitTime = t;
          victim = p;
        }
      }
      if (victim) {
        damage.set(victim.id, (damage.get(victim.id) ?? 0) + BULLET_DAMAGE);
        this.hits.push({ id: shot.id, time: hitTime });
        return false;
      }
      return bulletFlying(shot, to);
    });
    return damage;
  }

  /** Bullets flying now (for tests). */
  get bullets(): readonly BulletShot[] {
    return this.flying;
  }

  /** The shots fired and the hits since the previous call. */
  takeEvents(): { shots: BulletShot[]; hits: BulletHit[] } {
    const events = { shots: this.shots, hits: this.hits };
    this.shots = [];
    this.hits = [];
    return events;
  }
}

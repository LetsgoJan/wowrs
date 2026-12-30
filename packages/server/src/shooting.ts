import {
  PROJECTILES,
  projectileEndTime,
  projectileHitTime,
  projectilePosition,
  projectileReach,
  playerRange,
  type GameMap,
  type ProjectileEnd,
  type ProjectileShot,
  type ShootingStyle,
} from "@prymoris/shared";
import type { Ball } from "./ball";

/** A projectile in the air, with what it does when it hits (see Combat styles in docs/DESIGN.md). */
export interface Projectile {
  shot: ProjectileShot;
  shooterId: string;
  /** Shot by an NPC (it hits players) or by a player (it hits NPCs, and other players in the arena). */
  byNpc: boolean;
  /** Where the shooter was when it shot. */
  from: { x: number; y: number };
  /** Damage before the bonuses of the target (elemental, combat style, armour). */
  damage: number;
  /** It jumped on from this ball (see STAFF): it does not hit that one again, and does not jump again. */
  jumpedFrom?: string;
}

/** Where a projectile hit a ball (only on the server: to send it only to who can see it). */
export type PlacedEnd = ProjectileEnd & { x: number; y: number };

/** A projectile that hit a ball this tick, at server time `time`. */
export interface ProjectileHit {
  projectile: Projectile;
  target: Ball;
  time: number;
}

/**
 * The projectiles of ranged and magic on one map. They fly in a straight line until they touch the first ball they can
 * hit, or until their reach (their range, or less when terrain or an obstacle is in the way).
 */
export class Projectiles {
  private flying: Projectile[] = [];
  private nextId = 1;
  private shots: ProjectileShot[] = [];
  private ends: PlacedEnd[] = [];

  /**
   * `shooter` shoots at (toX, toY) at server time `time`, in its own style and element. It starts at its edge. Nothing
   * happens when it stands on the point.
   */
  fire(
    shooter: Ball,
    style: ShootingStyle,
    toX: number,
    toY: number,
    time: number,
    damage: number,
    map: GameMap,
    obstacles: readonly { x: number; y: number; radius: number }[],
  ): Projectile | null {
    const length = Math.hypot(toX - shooter.x, toY - shooter.y);
    if (length === 0) return null;
    const dx = (toX - shooter.x) / length;
    const dy = (toY - shooter.y) / length;
    const { radius } = PROJECTILES[style];
    const range = projectileRange(shooter, style);
    const x = shooter.x + dx * shooter.radius;
    const y = shooter.y + dy * shooter.radius;
    const reach = projectileReach(map, obstacles, x, y, dx, dy, Math.max(0, range - shooter.radius), radius);
    const shot: ProjectileShot = { id: this.nextId++, style, element: shooter.element, x, y, dx, dy, firedAt: time, reach, ...(shooter.isNpc ? {} : { by: shooter.id }) };
    const projectile = { shot, shooterId: shooter.id, byNpc: shooter.isNpc, from: { x: shooter.x, y: shooter.y }, damage };
    this.flying.push(projectile);
    this.shots.push(shot);
    return projectile;
  }

  /** A projectile that hit `from` goes on to `to`, with this damage. */
  jump(before: Projectile, from: Ball, to: Ball, time: number, damage: number, map: GameMap, obstacles: readonly { x: number; y: number; radius: number }[]): void {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length === 0) return;
    const [dx, dy] = [(to.x - from.x) / length, (to.y - from.y) / length];
    const { x, y } = from;
    const reach = projectileReach(map, obstacles, x, y, dx, dy, length + to.radius, PROJECTILES[before.shot.style].radius);
    const { style, element } = before.shot;
    const shot: ProjectileShot = { id: this.nextId++, style, element, x, y, dx, dy, firedAt: time, reach };
    this.flying.push({ ...before, shot, damage, jumpedFrom: from.id });
    this.shots.push(shot);
  }

  /**
   * Moves every projectile from server time `from` to `to` and returns the hits: each one hits the first ball it touches
   * of those `canHit` allows (never who shot it, or an NPC by an NPC), and is gone.
   */
  tick(from: number, to: number, balls: readonly Ball[], canHit: (projectile: Projectile, target: Ball) => boolean): ProjectileHit[] {
    const hits: ProjectileHit[] = [];
    this.flying = this.flying.filter((projectile) => {
      let hit: ProjectileHit | null = null;
      for (const b of balls) {
        if (b.id === projectile.shooterId || b.id === projectile.jumpedFrom || (b.isNpc && projectile.byNpc) || !canHit(projectile, b)) continue;
        const time = projectileHitTime(projectile.shot, from, to, b.x, b.y, b.radius, b.tickStart);
        if (time === null) continue;
        if (!hit || time < hit.time) hit = { projectile, target: b, time };
      }
      if (hit) {
        hits.push(hit);
        this.ends.push({ id: projectile.shot.id, time: hit.time, ...projectilePosition(projectile.shot, hit.time) });
        return false;
      }
      return projectileEndTime(projectile.shot) > to;
    });
    return hits;
  }

  /** Lets everybody see a projectile that somebody else moves and lets hit (the bullets of the Eldergrove Ancient). Returns its id. */
  show(shot: Omit<ProjectileShot, "id">): number {
    const id = this.nextId++;
    this.shots.push({ ...shot, id });
    return id;
  }

  /** A projectile of `show` hit a ball. */
  showEnd(end: PlacedEnd): void {
    this.ends.push(end);
  }

  /** The projectiles in the air (for tests). */
  get inFlight(): readonly Projectile[] {
    return this.flying;
  }

  /** The projectiles shot and the ones that hit a ball since the previous call. */
  takeEvents(): { projectiles: ProjectileShot[]; projectileEnds: PlacedEnd[] } {
    const events = { projectiles: this.shots, projectileEnds: this.ends };
    this.shots = [];
    this.ends = [];
    return events;
  }
}

/** How far the projectiles of a ball fly from its middle: the range of its style (twice that for the Dragon, more with the Heartwood Bow). */
export function projectileRange(shooter: Ball, style: ShootingStyle): number {
  if (!shooter.isNpc) return playerRange(style, shooter.balanced ? undefined : shooter.equipment);
  return PROJECTILES[style].range * (shooter.brain?.shootingRangeFactor ?? 1);
}

/** The damage of one projectile: the attack times the time between two shots, or the full hit of an NPC that hits. */
export function shotDamage(attack: number, style: ShootingStyle, hitIntervalMs?: number): number {
  return hitIntervalMs !== undefined ? attack : (attack * PROJECTILES[style].intervalMs) / 1000;
}

/** The time between two shots of a ball (ms). */
export function shotIntervalMs(style: ShootingStyle, hitIntervalMs?: number): number {
  return hitIntervalMs ?? PROJECTILES[style].intervalMs;
}

import {
  PROJECTILES,
  projectileEndTime,
  projectileFloorEndTime,
  projectileFloorReach,
  projectileHitTime,
  projectilePosition,
  projectileReach,
  terrainAtPoint,
  type GameMap,
  type ProjectileEnd,
  type ProjectileShot,
  type ShootingStyle,
  type Terrain,
} from "@wowrs/shared";
import type { Ball } from "./ball";

/** A projectile in the air, with what it does when it hits (see Combat styles in docs/DESIGN.md). */
export interface Projectile {
  shot: ProjectileShot;
  shooterId: string;
  /** Shot by an NPC (it hits players) or by a player (it hits NPCs). */
  byNpc: boolean;
  /** Damage before the bonuses of the target (elemental, combat style, armour). */
  damage: number;
  /**
   * The terrain its shooter stood on, and those it shoots over (the Dragon: lava); null when its shooter walks on every
   * terrain. It only hits who stands on one of them, or walks on every terrain (see Combat styles).
   */
  floors: readonly Terrain[] | null;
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
    // It stays on the terrain of its shooter, unless its shooter walks on every terrain (see Combat styles).
    const floor = shooter.brain?.walksAnywhere ? null : terrainAtPoint(map, shooter.x, shooter.y);
    const floors = floor === null ? null : [floor, ...(shooter.brain?.shootsOver ?? [])];
    const floorReach = floors === null ? undefined : projectileFloorReach(map, floors, x, y, dx, dy, reach);
    const shot: ProjectileShot = { id: this.nextId++, style, element: shooter.element, x, y, dx, dy, firedAt: time, reach, ...(floorReach !== undefined ? { floorReach } : {}) };
    const projectile = { shot, shooterId: shooter.id, byNpc: shooter.isNpc, damage, floors };
    this.flying.push(projectile);
    this.shots.push(shot);
    return projectile;
  }

  /**
   * Moves every projectile from server time `from` to `to` and returns the hits: each one hits the first ball it touches
   * of those `canHit` allows (a player's projectile an NPC, an NPC's a player), and is gone. Once it has left the terrain
   * of its shooter, it only hits who walks on every terrain.
   */
  tick(from: number, to: number, balls: readonly Ball[], canHit: (projectile: Projectile, target: Ball) => boolean): ProjectileHit[] {
    const hits: ProjectileHit[] = [];
    this.flying = this.flying.filter((projectile) => {
      let hit: ProjectileHit | null = null;
      for (const b of balls) {
        if (b.isNpc === projectile.byNpc || !canHit(projectile, b)) continue;
        const time = projectileHitTime(projectile.shot, from, to, b.x, b.y, b.radius);
        if (time === null || (time > projectileFloorEndTime(projectile.shot) && !b.brain?.walksAnywhere)) continue;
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

/** How far the projectiles of a ball fly from its middle: the range of its style (twice that for the Dragon). */
export function projectileRange(shooter: Ball, style: ShootingStyle): number {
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

import {
  obstaclesNear,
  ARENA_SWING_FACTOR,
  PROJECTILES,
  TILE_SIZE,
  clearShot,
  inArena,
  mapObstacles,
  shoots,
  STAFF,
  MAUL,
  swingFactor,
  walledTiles,
  type Circle,
  type MeleeSwing,
  type ShootingStyle,
} from "@prymoris/shared";
import { endProtection, rivals } from "./arena";
import { addXp, type Ball, type WardedHit } from "./ball";
import { blocksHit, crownMultiplier, hasBossItem, overTimeFactor, playerHitEffects, strongSwing } from "./bossItems";
import { armourMultiplier, bloodlustMultiplier, debugMultiplier, foughtBy, hitEffects, hurtByRival, talismanMultiplier, typeMultiplier } from "./combat";
import type { FightCredit } from "./fightCredit";
import { callHerd } from "./herd";
import { swingAt, swingHits, swingIntervalMs } from "./melee";
import { spares } from "./npcBehaviour";
import { Projectiles, projectileRange, shotDamage, shotIntervalMs, type Projectile, type ProjectileHit } from "./shooting";
import type { World } from "./world";

/**
 * The attacks of a world (see Combat in docs/DESIGN.md): who swings and shoots in a tick, who may hurt whom, and what
 * the hits do. World applies the damage. The multipliers and effects of one hit are in combat.ts.
 */
/** Gets the projectiles of players instead of Projectiles: who shot, in which style, at what, when, and the damage before the bonuses. */
export type ShotCatcher = (shooter: Ball, style: ShootingStyle, at: { x: number; y: number }, firedAt: number, damage: number) => void;

export class Attacks {
  /** See ShotCatcher; only with a solo boss that rules over the time. */
  catcher: ShotCatcher | null = null;
  /** What `strike` lands in this tick. */
  private strikes: { attackerId: string; targetId: string; hit: WardedHit; base: number }[] = [];
  readonly projectiles = new Projectiles();
  /** The swings that began in this tick, until `resolve`. */
  private started: MeleeSwing[] = [];
  /** Those of them that do more (the Ramhead Maul). */
  private strong = new WeakSet<MeleeSwing>();
  /** The swings since the last takeSwings. */
  private shown: MeleeSwing[] = [];
  /** Everything round nothing can move or shoot through: the altars and the blocking work objects of the jobs. */
  private obstacles: readonly Circle[];
  /** The town within its wall and its gates, per tile (null: this map has no town). */
  private walled: Uint8Array | null;

  constructor(
    private balls: ReadonlyMap<string, Ball>,
    private world: Pick<World, "map" | "mapId" | "time" | "hiddenFrom" | "stopUnlocking" | "showBlocked">,
    private credit: FightCredit,
  ) {
    this.obstacles = mapObstacles(world.map);
    this.walled = walledTiles(world.map);
  }

  /** Is this player shooting now: holding the mouse button with ranged or magic, and able to? */
  isShooting(player: Ball): boolean {
    return player.aim !== undefined && shoots(player.style) && this.canAttack(player);
  }

  /** Can this player swing or shoot now? Not during the black screen of a private battle or the countdown of a match, with the free camera, or while frozen. */
  private canAttack(player: Ball): boolean {
    return !player.crossing && !player.countdown && !player.watching && player.frozenMs === undefined;
  }

  /**
   * Players that hold the mouse button shoot their projectiles of this tick, or swing with melee (see resolve);
   * attacking stops a recall and unlocking a spell.
   */
  attackPlayers(players: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    for (const p of players) {
      const { style } = p;
      // A quick click, let go again within this tick, is an attack too.
      const at = p.aim ?? p.clicked;
      delete p.clicked;
      if (!shoots(style)) {
        p.msUntilShot = Math.max(0, (p.msUntilShot ?? 0) - dtMs);
        if (!at || !this.canAttack(p) || frozen.has(p.id)) continue;
        if (p.msUntilShot === 0) {
          const swing = swingAt(p, at.x, at.y, this.world.time, inArena(this.world.mapId, p.x, p.y) ? ARENA_SWING_FACTOR : 1);
          this.started.push(swing);
          if (strongSwing(p)) this.strong.add(swing);
          p.restMs = 0;
          p.msUntilShot = swingIntervalMs(p);
          endProtection(p);
        }
      } else {
        p.msUntilShot = (p.msUntilShot ?? 0) - dtMs;
        if (!at || !this.canAttack(p)) {
          p.msUntilShot = Math.max(0, p.msUntilShot);
          continue;
        }
        const damage = shotDamage(p.attack, style) * talismanMultiplier(p) * crownMultiplier(p);
        while (p.msUntilShot <= 0) {
          // The shots of one tick leave at the moments they are due, from where the player is now.
          const due = this.world.time + dtMs + p.msUntilShot;
          const firedAt = Math.max(this.world.time, due);
          if (this.catcher) this.catcher(p, style, at, firedAt, damage);
          else this.projectiles.fire(p, style, at.x, at.y, firedAt, damage, this.world.map, this.obstacles);
          p.msUntilShot += shotIntervalMs(style);
          p.restMs = 0;
          endProtection(p);
        }
      }
      delete p.recalling;
      this.world.stopUnlocking(p);
    }
  }

  /** The NPCs that can reach the player they chase swing or shoot. */
  attackNpcs(npcs: readonly Ball[], targets: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    this.swingNpcs(npcs, targets, dtMs, frozen);
    this.shootNpcs(npcs, targets, dtMs, frozen);
  }

  /** The damage (per ball) of the swings of this tick and of the projectiles that hit something in it. */
  resolve(all: readonly Ball[], dtMs: number): Map<string, number> {
    const damage = new Map<string, number>();
    const timeMs = this.world.time;
    this.resolveSwings(all, damage);
    for (const { attackerId, targetId, hit, base } of this.strikes.splice(0)) {
      const [attacker, target] = [this.balls.get(attackerId), this.balls.get(targetId)];
      if (attacker && target) this.land(attacker, false, target, hit, base, damage);
    }
    this.resolveHits(this.projectiles.tick(timeMs, timeMs + dtMs, all, (p, b) => this.mayHurt(this.balls.get(p.shooterId), p.byNpc, b)), damage);
    return damage;
  }

  /** An attack of a player that a quest moved itself lands in this tick. */
  strike(attackerId: string, targetId: string, hit: WardedHit, base: number): void {
    this.strikes.push({ attackerId, targetId, hit, base });
  }

  /** Shows a swing that hurts nobody by itself (of a quest). */
  showSwing(ball: Ball, at: { x: number; y: number }): void {
    this.shown.push(swingAt(ball, at.x, at.y, this.world.time));
  }

  /** Swings of melee since the previous call. */
  takeSwings(): MeleeSwing[] {
    const swings = this.shown;
    this.shown = [];
    return swings;
  }

  /** Melee NPCs swing at the player they chase as soon as they can hit it, every second or every hit interval. */
  private swingNpcs(npcs: readonly Ball[], targets: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain || shoots(brain.style)) continue;
      brain.msUntilShot = Math.max(0, brain.msUntilShot - dtMs);
      brain.msSincePoison += dtMs;
      if (brain.mode !== "chasing" || frozen.has(npc.id) || brain.msUntilShot > 0) continue;
      const target = targets.find((p) => p.id === brain.targetId);
      if (!target || !this.mayHurt(npc, true, target)) continue;
      const swing = swingAt(npc, target.x, target.y, this.world.time);
      if (!this.reaches(swing, npc, target)) continue;
      this.started.push(swing);
      brain.msUntilShot = swingIntervalMs(npc);
    }
  }

  /**
   * Ranged and magic NPCs that chase someone within their shooting distance shoot at where it is: one projectile every
   * shot interval, or every hit interval with their full hit for NPCs that hit. Only with a clear shot: not when terrain
   * or an obstacle would stop the projectile before it reaches the target (they come closer instead, see moveNpc).
   */
  private shootNpcs(npcs: readonly Ball[], targets: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain || !shoots(brain.style)) continue;
      const style = brain.style;
      brain.msUntilShot = Math.max(0, brain.msUntilShot - dtMs);
      brain.msSincePoison += dtMs;
      if (brain.mode !== "chasing" || frozen.has(npc.id) || brain.msUntilShot > 0) continue;
      const inReach = (p: Ball) =>
        !p.crossing && Math.hypot(p.x - npc.x, p.y - npc.y) <= projectileRange(npc, style) + PROJECTILES[style].radius + p.radius && this.npcClearShot(npc, p);
      const target = targets.find((p) => p.id === brain.targetId);
      if (!target || !inReach(target)) continue;
      // An NPC that hits everybody who fights it (the Dragon's breath) shoots at each of them that it can reach.
      const victims = brain.fullAttackOnEach ? targets.filter((p) => (p === target || npc.foughtBy?.has(p.id)) && inReach(p)) : [target];
      const damage = shotDamage(npc.attack, style, brain.hitIntervalMs);
      for (const v of victims) this.projectiles.fire(npc, style, v.x, v.y, this.world.time, damage, this.world.map, this.obstacles);
      // It only shoots with a clear shot: if the shot misses, the player dodged it, and that is no cheese.
      brain.dealt = true;
      brain.msUntilShot = shotIntervalMs(style, brain.hitIntervalMs);
    }
  }

  /** Can this ranged or magic NPC hit this ball from where it stands, with nothing in the way? (Melee: always true.) */
  npcClearShot(npc: Ball, target: Ball): boolean {
    const style = npc.brain?.style;
    if (!style || !shoots(style)) return true;
    const range = projectileRange(npc, style);
    return clearShot(this.world.map, obstaclesNear(npc, range, this.obstacles), npc, target, range, PROJECTILES[style].radius);
  }

  /** Does this swing of this ball hit this target? */
  private reaches(swing: MeleeSwing, attacker: Ball, target: Ball): boolean {
    return swingHits(swing, target, this.world.map, obstaclesNear(attacker, swing.range, this.obstacles));
  }

  /**
   * The swings of this tick: everybody in the fan that the attacker can hurt takes its attack (into `damage`): in full
   * from an NPC, and less from a player the more targets the swing hits (see swingFactor). Who takes no damage does not count.
   */
  private resolveSwings(all: readonly Ball[], damage: Map<string, number>): void {
    const swings = this.started;
    this.started = [];
    for (const swing of swings) {
      const attacker = this.balls.get(swing.id);
      if (!attacker) continue;
      const hit = { style: "melee", element: swing.element, from: swing, swing } as const;
      const targets = all.filter(
        (target) =>
          Math.abs(target.x - swing.x) <= swing.range + target.radius && // most balls are far away
          this.mayHurt(attacker, attacker.isNpc, target) &&
          !this.safeFromPlayer(attacker, target) &&
          this.reaches(swing, attacker, target) &&
          typeMultiplier(hit, target) > 0,
      );
      const base = attacker.attack * talismanMultiplier(attacker) * crownMultiplier(attacker) * (this.strong.has(swing) ? 1 + MAUL.morePercent / 100 : 1) * (attacker.isNpc ? 1 : swingFactor(targets.length));
      for (const target of targets) this.land(attacker, attacker.isNpc, target, hit, base, damage);
    }
    this.shown.push(...swings);
  }

  /** The projectiles that hit this tick (their damage goes into `damage`). */
  private resolveHits(hits: readonly ProjectileHit[], damage: Map<string, number>): void {
    for (const { projectile, target, time } of hits) {
      const { style, element, firedAt } = projectile.shot;
      const shooter = this.balls.get(projectile.shooterId);
      const dealt = this.land(shooter, projectile.byNpc, target, { style, element, from: projectile.from, firedAt }, projectile.damage, damage);
      if (dealt > 0 && shooter && style === "magic" && !projectile.jumpedFrom && hasBossItem(shooter, "stormcallerStaff")) this.jumpOn(projectile, shooter, target, time);
    }
  }

  /** Magic with the Stormcaller Staff goes on to the closest other enemy near the one it hit. */
  private jumpOn(projectile: Projectile, shooter: Ball, target: Ball, time: number): void {
    const gap = (b: Ball) => Math.hypot(b.x - target.x, b.y - target.y) - b.radius - target.radius;
    let next: Ball | null = null;
    for (const b of this.balls.values()) {
      if (b === target || b === shooter || gap(b) > STAFF.range || !this.mayHurt(shooter, false, b) || this.safeFromPlayer(shooter, b)) continue;
      if (!next || gap(b) < gap(next)) next = b;
    }
    if (next) this.projectiles.jump(projectile, target, next, time, (projectile.damage * STAFF.percent) / 100, this.world.map, this.obstacles);
  }

  /** The damage of the fire of the Tome of Fire in this tick, on top of `hits`. It gives XP like the hits that lit it, and goes out when the fight is over. */
  emberDamage(all: readonly Ball[], dtMs: number, hits: ReadonlyMap<string, number>): Map<string, number> {
    const damage = new Map<string, number>();
    for (const target of all) {
      if (!target.embers) continue;
      target.embers = target.embers.filter((ember) => {
        const attacker = this.balls.get(ember.playerId);
        const fighting = attacker && this.mayHurt(attacker, false, target) && !this.safeFromPlayer(attacker, target) && (!target.isNpc || target.foughtBy?.has(attacker.id));
        if (!fighting) return false;
        const amount = ember.damage * Math.min(1, dtMs / ember.msLeft);
        ember.damage -= amount;
        ember.msLeft -= dtMs;
        const before = damage.get(target.id) ?? 0;
        const dealt = Math.max(0, Math.min(amount, target.health - before - (hits.get(target.id) ?? 0)));
        damage.set(target.id, before + amount * overTimeFactor(target));
        if (target.isNpc) addXp(attacker, ember.element, dealt * this.credit.xpFactor(attacker, target) * (target.xpGiven ?? 1), ember.style);
        return ember.msLeft > 0;
      });
      if (target.embers.length === 0) delete target.embers;
    }
    return damage;
  }

  /**
   * One hit, of a projectile or a swing: its damage (with the elemental bonus, the combat style bonus and armour) goes
   * into `damage`. A player gets XP for what it really deals, in the element and style of the hit, and the NPC
   * it hits fights it (and comes for it). A hit of an NPC can also burn, freeze, poison and heal it. Returns the damage it really deals.
   */
  private land(attacker: Ball | undefined, byNpc: boolean, target: Ball, hit: WardedHit, base: number, damage: Map<string, number>): number {
    if (target.shielded || target.savedMs !== undefined || target.evading || target.ward?.untouchable || !this.balls.has(target.id)) return 0;
    if (attacker && this.safeFromPlayer(attacker, target)) return 0; // the attacker is in the town (now)
    const amount = base * typeMultiplier(hit, target) * armourMultiplier(target, hit.element) * (attacker ? bloodlustMultiplier(attacker, target) * debugMultiplier(attacker) : 1);
    if (amount === 0) return 0;
    if (blocksHit(target)) {
      this.world.showBlocked(target);
      if (attacker?.brain) attacker.brain.dealt = true; // a blocked hit is no cheese
      else if (attacker) hurtByRival(target, attacker);
      return 0;
    }
    const before = damage.get(target.id) ?? 0;
    const dealt = Math.max(0, Math.min(amount, target.health - before));
    damage.set(target.id, before + amount);
    if (!attacker) return dealt;
    if (byNpc) {
      hitEffects(attacker, target, dealt);
      return dealt;
    }
    if (dealt === 0) return 0;
    playerHitEffects(attacker, target, hit, dealt);
    if (!target.isNpc) {
      hurtByRival(target, attacker);
      return dealt;
    }
    addXp(attacker, hit.element, dealt * this.credit.xpFactor(attacker, target) * (target.xpGiven ?? 1), hit.style);
    // A herd animal that is hurt calls its herd too.
    if (foughtBy(target, attacker) && target.brain?.herdRange) callHerd([target], [...this.balls.values()]);
    return dealt;
  }

  /**
   * May an attack of this ball hit this one? A player's an NPC that can be fought by it, or another player in the arena;
   * an NPC's a player that is there and is not its friend. The attacker can be gone already (its projectile still flies).
   * Nothing hits who is behind a shield (the Tide Warden): projectiles fly through him.
   */
  private mayHurt(attacker: Ball | undefined, byNpc: boolean, target: Ball): boolean {
    if (target.watching || target.crossing || target.shielded || target.savedMs !== undefined || target.evading || target.ward?.untouchable) return false;
    if (byNpc) return !target.isNpc && !spares(attacker?.brain, target);
    if (!target.isNpc) return attacker !== undefined && rivals(this.world.mapId, attacker, target);
    return !target.friendly && (!attacker || (!spares(target.brain, attacker) && !this.world.hiddenFrom(attacker.id).has(target.id)));
  }

  /** A player in the town never hurts an NPC outside it (see Starter town in docs/DESIGN.md). */
  private safeFromPlayer(attacker: Ball, target: Ball): boolean {
    return !attacker.isNpc && target.isNpc && this.inTown(attacker) && !this.inTown(target);
  }

  /** Is this ball in the town: inside its wall, or on one of its gates? Never on a map without a town. */
  private inTown(ball: Ball): boolean {
    if (!this.walled) return false;
    const tileX = Math.floor(ball.x / TILE_SIZE);
    const tileY = Math.floor(ball.y / TILE_SIZE);
    return tileX >= 0 && tileY >= 0 && tileX < this.world.map.width && tileY < this.world.map.height && this.walled[tileY * this.world.map.width + tileX] === 1;
  }
}

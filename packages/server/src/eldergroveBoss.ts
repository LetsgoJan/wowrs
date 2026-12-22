import {
  ANCIENT_BRANCH,
  ANCIENT_ENT,
  ANCIENT_RADIUS,
  ANCIENT_TREE,
  BRANCH_PHASE,
  ELDERGROVE_ANCIENT,
  ELEMENTS,
  ELEMENT_ADVANTAGES,
  FIRE_PHASE,
  GROVE,
  GROVE_ARENA,
  MAPS,
  NPC_TYPES,
  PROJECTILES,
  SHAKE_RANGES,
  STRONG_DAMAGE_MULTIPLIER,
  TRUNK_PHASE,
  inGrove,
  perElement,
  projectileEndTime,
  projectileHitTime,
  projectilePosition,
  projectileReach,
  xpForLevel,
  zoneAt,
  type CalledNpcType,
  type CombatStyle,
  type Element,
  type ProjectileShot,
} from "@wowrs/shared";
import type { Ball, Ward, WardedHit } from "./ball";
import { touching } from "./combat";
import { chooseEntPlaces } from "./eldergroveEnts";
import type { Quest, QuestAction, QuestWorld } from "./quests";
import { leaveTalisman } from "./talismans";

/**
 * The Eldergrove Ancient (see docs/DESIGN.md): three Ancient Ents in the forest keep the great tree asleep. Without them
 * it wakes up, and fights everybody in the grove in three phases: its trunk (ranged), its five branches (magic) and,
 * on fire, its weak spots (melee). Only the element that is strong against the one it has at that moment hurts it.
 */

/** From the last Ancient Ent until the tree wakes up. */
export const WAKE_MS = 10_000;
/** From its defeat until the tree sleeps in the grove again, with three new Ancient Ents. */
export const RETURN_MS = 5 * 60_000;
export const ENT_COUNT = 3;
/** Every Ancient Ent changes to a random other element this often. */
export const ENT_ELEMENT_MS = 7000;

/** Its health per phase; that of the second phase is that of its branches together. */
export const BRANCH_COUNT = 5;
export const BRANCH_HEALTH = 1500;
export const PHASE_HEALTH: readonly number[] = [15_000, BRANCH_COUNT * BRANCH_HEALTH, 12_000];
/** The only combat style that hurts it, per phase. */
export const PHASE_STYLES: readonly CombatStyle[] = ["ranged", "magic", "melee"];

/** Its element changes this often. For a moment the one before still counts: what a player sees is a little behind. */
export const ELEMENT_MS = 3000;
export const ELEMENT_GRACE_MS = 200;

export const WALK_SPEED = 150;
/** Its edge never comes closer than this to the trees around the grove. */
export const WALL_DISTANCE = 100;
/** How far its middle can be from the middle of the grove. */
export const WALK_RADIUS = GROVE.radius - WALL_DISTANCE - ANCIENT_RADIUS;
/** How fast it turns (radians per second), so it does not walk in straight lines. */
const WALK_TURN = 2.5;

export const SHAKE_MS = 1000;
export const SHAKE_DAMAGE = 1000;

/** On fire it shoots at everybody in the grove, this often. */
export const BULLET_MS = 1000;
export const BULLET_DAMAGE = 400;
/**
 * How fast a bullet turns towards its player (radians per second): its smallest circle has a radius of 333 units. Who
 * stands still is hit, who steps aside is missed, and what misses flies into the trees instead of circling around.
 */
export const BULLET_TURN = 0.9;
/** A bullet flies in straight pieces of this long; it turns between them. */
const BULLET_PIECE_MS = 100;
const BULLET = PROJECTILES.magic;

/** A weak spot is there this long; then another one starts to blink. */
export const WEAK_SPOT_MS = 4000;
/** A player hits it from this close to it (its middle to that of the spot). */
export const WEAK_SPOT_REACH = 28;

/** One creature per player this often, per phase, and at most this many per player at the same time. */
export const HELPER_MS: readonly number[] = [10_000, 7500, 5000];
export const MAX_HELPERS_PER_PLAYER = 8;
const HELPERS: readonly CalledNpcType[] = ["Goblin", "Crow", "Crab", "Frog"].map((name) => ({
  ...NPC_TYPES.find((t) => t.name === name)!,
  // They come for whoever is in the grove.
  aggroRange: GROVE_ARENA.radius * 2,
  leashRange: GROVE_ARENA.radius * 2,
}));

const CENTER = { x: GROVE.x, y: GROVE.y };

export const ENT_TYPE: CalledNpcType = { ...NPC_TYPES.find((t) => t.name === "Elder Ent")!, name: ANCIENT_ENT };

/** Level 153: 99 in nature and 9 in each of the six others. It does not regenerate. */
const ANCIENT_TYPE: CalledNpcType = {
  name: ELDERGROVE_ANCIENT,
  radius: ANCIENT_RADIUS,
  element: "nature",
  stats: { maxHealth: PHASE_HEALTH[0], regenPercent: 0, armour: 0, attack: 0, elementXp: { ...perElement(xpForLevel(9)), nature: xpForLevel(99) } },
  speed: 0,
  aggroRange: 0,
  leashRange: 0,
};
const BRANCH_TYPE: CalledNpcType = { ...ANCIENT_TYPE, name: ANCIENT_BRANCH, radius: 12, stats: { ...ANCIENT_TYPE.stats, maxHealth: BRANCH_HEALTH } };

/** A bullet that follows a player: the piece it flies now. */
interface Bullet {
  targetId: string;
  shot: ProjectileShot;
  /** Something stops it at the end of this piece. */
  last: boolean;
}

export class EldergroveBoss implements Quest {
  private stage: "asleep" | "waking" | "awake" | "gone" = "gone";
  private stageMs = 0;
  private ents = new Set<string>();
  private entMs = 0;
  private treeId: string | null = null;
  private bossId: string | null = null;
  /** The phase that was started: the ball is ahead of it when its health bar was just empty. */
  private phase = TRUNK_PHASE;
  private fighting = false;
  private previousElement: Element = "nature";
  private elementSince = 0;
  private elementMs = 0;
  /** Where it walks to, and the direction it goes. */
  private goal: { x: number; y: number } = CENTER;
  private heading = 0;
  private shakeMs = 0;
  private bulletMs = 0;
  private weakSpotMs = 0;
  private helperMs = 0;
  private branchMs = 0;
  private branches: { id: string; index: number }[] = [];
  private helpers: string[] = [];
  private bullets: Bullet[] = [];

  constructor(private world: QuestWorld) {}

  /** The tree sleeps in the grove, and three Ancient Ents stand somewhere in the forest. */
  spawnNpcs(): void {
    this.stage = "asleep";
    this.entMs = 0;
    this.treeId = this.world.spawnFriendly(ANCIENT_TREE, GROVE.x, GROVE.y);
    this.world.ball(this.treeId)!.radius = ANCIENT_RADIUS;
    for (const { x, y } of chooseEntPlaces(MAPS.town, ENT_COUNT, this.world.random)) this.ents.add(this.world.callNpc(ENT_TYPE, x, y));
  }

  actions(): QuestAction[] {
    return [];
  }

  tick(dtMs: number): void {
    this.stageMs += dtMs;
    this.changeEntElements(dtMs);
    if (this.stage === "waking" && this.stageMs >= WAKE_MS) this.wake();
    else if (this.stage === "gone" && this.bossId !== null && this.stageMs >= RETURN_MS) {
      this.bossId = null;
      this.spawnNpcs();
    } else if (this.stage === "awake") this.tickBoss(dtMs);
  }

  defeated(npc: Ball, players: readonly Ball[]): void {
    if (this.ents.delete(npc.id)) this.entDefeated();
    const boss = this.boss();
    if (npc.name === ANCIENT_BRANCH && boss) for (const id of npc.foughtBy ?? []) (boss.foughtBy ??= new Set()).add(id);
    if (npc.id !== this.bossId || this.stage !== "awake") return;
    this.clear();
    this.setStage("gone");
    this.tellForest("The Eldergrove Ancient burns down to ash. The forest breathes again.");
    leaveTalisman(this.world, players, {
      boss: ELDERGROVE_ANCIENT,
      item: "natureTalisman",
      chance: NATURE_TALISMAN_CHANCE,
      found: "A green leaf lies in the ash, untouched by the fire.",
      lost: "it withers",
    });
  }

  private setStage(stage: EldergroveBoss["stage"]): void {
    this.stage = stage;
    this.stageMs = 0;
  }

  private changeEntElements(dtMs: number): void {
    this.entMs += dtMs;
    if (this.entMs < ENT_ELEMENT_MS) return;
    this.entMs = 0;
    for (const id of this.ents) {
      const ent = this.world.ball(id);
      if (ent) ent.element = this.otherElement(ent.element);
    }
  }

  private otherElement(element: Element): Element {
    return this.pick(ELEMENTS.filter((e) => e !== element));
  }

  private entDefeated(): void {
    const left = this.ents.size;
    if (left > 0) {
      this.tellForest(`An Ancient Ent has fallen. ${left === 1 ? "One more keeps" : `${left} more keep`} the great tree asleep.`);
      return;
    }
    this.setStage("waking");
    this.tellForest("The last Ancient Ent has fallen. In the middle of the forest something very old begins to move.");
  }

  /** Everybody in Eldergrove is told so. */
  private tellForest(text: string): void {
    for (const p of this.world.playersNear(CENTER, Infinity)) {
      if (zoneAt("town", p.x, p.y)?.name === "Eldergrove") this.world.tell(p.id, { type: "questNews", text });
    }
  }

  private wake(): void {
    if (this.treeId !== null) this.world.remove(this.treeId);
    this.treeId = null;
    this.setStage("awake");
    this.fighting = false;
    this.bossId = this.world.callNpc(ANCIENT_TYPE, GROVE.x, GROVE.y);
    const boss = this.boss()!;
    delete boss.brain; // it does not chase anybody
    boss.lastPhase = FIRE_PHASE;
    boss.shakes = 0;
    boss.ward = { factor: (hit) => (this.hurts(hit) ? STRONG_DAMAGE_MULTIPLIER : 0) };
    this.startPhase(boss, TRUNK_PHASE);
    this.changeElement(boss);
    this.tellForest("The great tree of Eldergrove has woken up!");
  }

  private boss(): Ball | undefined {
    return this.bossId === null ? undefined : this.world.ball(this.bossId);
  }

  private startPhase(boss: Ball, phase: number): void {
    this.phase = boss.phase = phase;
    boss.maxHealth = boss.health = PHASE_HEALTH[phase];
    boss.ward!.untouchable = phase === BRANCH_PHASE;
    this.shakeMs = this.bulletMs = 0;
    delete boss.weakSpot;
    if (phase === BRANCH_PHASE) this.growBranches(boss);
    if (phase === FIRE_PHASE) this.moveWeakSpot(boss);
  }

  /** Does this attack hurt it (or a branch): from inside the grove, in the style of this phase, with the element that is strong against its own? */
  private hurts(hit: WardedHit): boolean {
    if (!inGrove(hit.from) || hit.style !== PHASE_STYLES[this.phase]) return false;
    const strong = ELEMENT_ADVANTAGES[hit.element].strong;
    const at = hit.firedAt ?? this.world.time();
    const element = this.boss()?.element;
    // The element at the moment of the shot, not when it hits.
    const right = at >= this.elementSince ? strong === element || (at < this.elementSince + ELEMENT_GRACE_MS && strong === this.previousElement) : strong === this.previousElement;
    return right && (this.phase !== FIRE_PHASE || this.atWeakSpot(hit.from));
  }

  private atWeakSpot(from: { x: number; y: number }): boolean {
    const boss = this.boss();
    if (boss?.weakSpot === undefined) return false;
    const x = boss.x + Math.cos(boss.weakSpot) * boss.radius;
    const y = boss.y + Math.sin(boss.weakSpot) * boss.radius;
    return Math.hypot(from.x - x, from.y - y) <= WEAK_SPOT_REACH;
  }

  private changeElement(boss: Ball): void {
    this.previousElement = boss.element;
    boss.element = this.otherElement(boss.element);
    for (const { id } of this.branches) {
      const branch = this.world.ball(id);
      if (branch) branch.element = boss.element;
    }
    this.elementSince = this.world.time();
    this.elementMs = 0;
  }

  /** Another weak spot, at least a quarter turn from the one before. */
  private moveWeakSpot(boss: Ball): void {
    const angle = (boss.weakSpot ?? 0) + Math.PI / 2 + this.world.random() * Math.PI;
    boss.weakSpot = Math.atan2(Math.sin(angle), Math.cos(angle));
    this.weakSpotMs = 0;
  }

  private tickBoss(dtMs: number): void {
    const boss = this.boss();
    if (!boss) return;
    this.elementMs += dtMs;
    if (this.elementMs >= ELEMENT_MS) this.changeElement(boss);
    if (boss.evading) return this.walkHome(boss, dtMs);
    const players = this.world.playersNear(CENTER, GROVE_ARENA.radius).filter((p) => !p.crossing);
    if (players.length === 0) {
      if (this.fighting) this.reset(boss);
      return;
    }
    if (!this.fighting) {
      this.fighting = true;
      this.shakeMs = this.helperMs = 0;
    }
    if (this.phase === TRUNK_PHASE && boss.phase! > TRUNK_PHASE) this.endTrunk(boss);
    if (this.phase === BRANCH_PHASE) this.tickBranches(boss, dtMs);
    if (this.phase === FIRE_PHASE) this.tickFire(boss, players, dtMs);
    else this.walk(boss, dtMs);
    this.placeBranches(boss);
    this.shake(boss, players, dtMs);
    this.callHelpers(boss, players, dtMs);
  }

  /** Nobody is in the grove any more: nothing hurts it until it is back in the middle, and the fight begins again. It stays awake. */
  private reset(boss: Ball): void {
    this.clear();
    this.fighting = false;
    this.startPhase(boss, TRUNK_PHASE);
    delete boss.foughtBy;
    delete boss.xpFighters;
    boss.evading = true;
  }

  private walkHome(boss: Ball, dtMs: number): void {
    const away = Math.hypot(GROVE.x - boss.x, GROVE.y - boss.y);
    const step = (WALK_SPEED * dtMs) / 1000;
    if (away <= step) {
      Object.assign(boss, CENTER);
      delete boss.evading;
      return;
    }
    boss.x += ((GROVE.x - boss.x) / away) * step;
    boss.y += ((GROVE.y - boss.y) / away) * step;
  }

  /** Takes away everything it brought. */
  private clear(): void {
    for (const id of [...this.branches.map((b) => b.id), ...this.helpers]) this.world.remove(id);
    this.branches = [];
    this.helpers = [];
    for (const { shot } of this.bullets) this.endBullet(shot, this.world.time());
    this.bullets = [];
  }

  /** It wanders through the grove in all directions, from one random place to the next. Nothing stops it. */
  private walk(boss: Ball, dtMs: number): void {
    if (Math.hypot(this.goal.x - boss.x, this.goal.y - boss.y) < ANCIENT_RADIUS) {
      this.goal = this.randomPlace(WALK_RADIUS);
    }
    const turn = (WALK_TURN * dtMs) / 1000;
    this.heading = turnTowards(this.heading, Math.atan2(this.goal.y - boss.y, this.goal.x - boss.x), turn);
    const step = (WALK_SPEED * dtMs) / 1000;
    boss.x += Math.cos(this.heading) * step;
    boss.y += Math.sin(this.heading) * step;
    const away = Math.hypot(boss.x - GROVE.x, boss.y - GROVE.y);
    if (away <= WALK_RADIUS) return;
    boss.x = GROVE.x + ((boss.x - GROVE.x) / away) * WALK_RADIUS;
    boss.y = GROVE.y + ((boss.y - GROVE.y) / away) * WALK_RADIUS;
  }

  private shake(boss: Ball, players: readonly Ball[], dtMs: number): void {
    const range = SHAKE_RANGES[this.phase];
    if (range === 0) return;
    this.shakeMs += dtMs;
    if (this.shakeMs < SHAKE_MS) return;
    this.shakeMs -= SHAKE_MS;
    boss.shakes = (boss.shakes ?? 0) + 1;
    for (const p of players) if (Math.hypot(p.x - boss.x, p.y - boss.y) <= range) this.world.damage(p.id, SHAKE_DAMAGE);
  }

  private endTrunk(boss: Ball): void {
    this.startPhase(boss, BRANCH_PHASE);
    this.tellGrove("The trunk cracks. Five branches tear themselves loose, and whip around. Use magic!");
  }

  private growBranches(boss: Ball): void {
    this.branchMs = 0;
    this.branches = Array.from({ length: BRANCH_COUNT }, (_, index) => {
      const id = this.world.callNpc(BRANCH_TYPE, boss.x, boss.y);
      const branch = this.world.ball(id)!;
      delete branch.brain;
      branch.element = boss.element;
      branch.ward = { factor: (hit) => (this.hurts(hit) ? STRONG_DAMAGE_MULTIPLIER : 0) };
      return { id, index };
    });
  }

  private tickBranches(boss: Ball, dtMs: number): void {
    this.branchMs += dtMs;
    this.branches = this.branches.filter(({ id }) => this.world.ball(id));
    if (this.branches.length === 0) {
      this.startPhase(boss, FIRE_PHASE);
      this.tellGrove("The last branch breaks, and the tree bursts into flames! Strike where it glows red, with your bare hands.");
      return;
    }
    // Its health bar is that of its branches together.
    boss.health = this.branches.reduce((sum, { id }) => sum + this.world.ball(id)!.health, 0);
  }

  private placeBranches(boss: Ball): void {
    for (const { id, index } of this.branches) {
      const branch = this.world.ball(id);
      if (branch) Object.assign(branch, branchPlace(boss, index, this.branchMs / 1000));
    }
  }

  private tickFire(boss: Ball, players: readonly Ball[], dtMs: number): void {
    this.weakSpotMs += dtMs;
    if (this.weakSpotMs >= WEAK_SPOT_MS) this.moveWeakSpot(boss);
    this.moveBullets(dtMs);
    this.bulletMs += dtMs;
    if (this.bulletMs < BULLET_MS) return;
    this.bulletMs -= BULLET_MS;
    for (const p of players) {
      // It starts at the far side of the tree and flies over it: also who stands against the tree can step aside.
      const angle = Math.atan2(p.y - boss.y, p.x - boss.x);
      const x = boss.x - Math.cos(angle) * boss.radius;
      const y = boss.y - Math.sin(angle) * boss.radius;
      this.bullets.push(this.bulletPiece(p.id, x, y, angle, this.world.time() + dtMs));
    }
  }

  private bulletPiece(targetId: string, x: number, y: number, angle: number, firedAt: number): Bullet {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const length = (BULLET.speed * BULLET_PIECE_MS) / 1000;
    const reach = projectileReach(MAPS.town, [], x, y, dx, dy, length, BULLET.radius);
    const shot = { style: "magic", element: "fire", x, y, dx, dy, firedAt, reach } as const;
    return { targetId, shot: { ...shot, id: this.world.showShot(shot) }, last: reach < length };
  }

  /** The bullets fly on until they hit a player, or a wall. Between two pieces they turn a bit towards their player. */
  private moveBullets(dtMs: number): void {
    const from = this.world.time();
    const to = from + dtMs;
    const everybody = this.world.playersNear(CENTER, Infinity);
    this.bullets = this.bullets.flatMap((bullet) => {
      let hit: { player: Ball; time: number } | null = null;
      for (const p of everybody) {
        const time = projectileHitTime(bullet.shot, from, to, p.x, p.y, p.radius);
        if (time !== null && (!hit || time < hit.time)) hit = { player: p, time };
      }
      if (hit) {
        this.endBullet(bullet.shot, hit.time);
        this.world.damage(hit.player.id, BULLET_DAMAGE);
        return [];
      }
      const end = projectileEndTime(bullet.shot);
      if (end > to + 0.001) return [bullet];
      if (bullet.last) return [];
      const { x, y } = projectilePosition(bullet.shot, end);
      const angle = Math.atan2(bullet.shot.dy, bullet.shot.dx);
      const target = this.world.ball(bullet.targetId);
      const next = target ? turnTowards(angle, Math.atan2(target.y - y, target.x - x), (BULLET_TURN * BULLET_PIECE_MS) / 1000) : angle;
      return [this.bulletPiece(bullet.targetId, x, y, next, end)];
    });
  }

  private endBullet(shot: ProjectileShot, time: number): void {
    this.world.endShot({ id: shot.id, time, ...projectilePosition(shot, time) });
  }

  private callHelpers(boss: Ball, players: readonly Ball[], dtMs: number): void {
    this.helpers = this.helpers.filter((id) => this.world.ball(id));
    this.helperMs += dtMs;
    if (this.helperMs < HELPER_MS[this.phase]) return;
    this.helperMs = 0;
    for (let i = 0; i < players.length && this.helpers.length < MAX_HELPERS_PER_PLAYER * players.length; i++) {
      const { x, y } = this.helperPlace(boss, players);
      const id = this.world.callNpc(this.pick(HELPERS), x, y);
      const npc = this.world.ball(id)!;
      npc.brain!.within = GROVE_ARENA;
      npc.brain!.chasesStillPlayers = true;
      npc.ward = GROVE_WARD;
      this.helpers.push(id);
    }
  }

  /** A random place in the grove, when it can be found not on the tree or on a player. */
  private helperPlace(boss: Ball, players: readonly Ball[]): { x: number; y: number } {
    let place = CENTER;
    for (let tries = 0; tries < 20; tries++) {
      place = this.randomPlace(GROVE.radius - 20);
      const { x, y } = place;
      if (!touching({ ...boss, radius: boss.radius + 20 }, { ...boss, x, y, radius: 10 }) && players.every((p) => Math.hypot(p.x - x, p.y - y) > 60)) break;
    }
    return place;
  }

  /** A random place at most this far from the middle of the grove. */
  private randomPlace(radius: number): { x: number; y: number } {
    const angle = this.world.random() * Math.PI * 2;
    const away = Math.sqrt(this.world.random()) * radius;
    return { x: GROVE.x + Math.cos(angle) * away, y: GROVE.y + Math.sin(angle) * away };
  }

  private tellGrove(text: string): void {
    for (const p of this.world.playersNear(CENTER, GROVE_ARENA.radius)) this.world.tell(p.id, { type: "questNews", text });
  }

  private pick<T>(from: readonly T[]): T {
    return from[Math.min(from.length - 1, Math.floor(this.world.random() * from.length))];
  }
}

/** The chance that it leaves a Nature Talisman, every time it is defeated. */
export const NATURE_TALISMAN_CHANCE = 1 / 80;

/** Nobody hurts the creatures in the grove from outside it. */
const GROVE_WARD: Ward = { factor: (hit) => (inGrove(hit.from) ? undefined : 0) };

/** Where the end of a branch is after this many seconds: they swing left and right and in and out, each in its own rhythm. */
export function branchPlace(boss: { x: number; y: number }, index: number, seconds: number): { x: number; y: number } {
  const angle = (index / BRANCH_COUNT) * Math.PI * 2 + seconds * 0.5 + Math.sin(seconds * (3 + index * 0.35) + index * 1.7) * 0.5;
  const away = 120 + Math.sin(seconds * (2.3 + index * 0.3) + index * 2.1) * 20;
  return { x: boss.x + Math.cos(angle) * away, y: boss.y + Math.sin(angle) * away };
}

/** `angle` turned towards `goal`, at most `most` (radians). */
export function turnTowards(angle: number, goal: number, most: number): number {
  const difference = Math.atan2(Math.sin(goal - angle), Math.cos(goal - angle));
  return angle + Math.max(-most, Math.min(most, difference));
}

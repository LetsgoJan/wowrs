import {
  ARENA_MIDDLE,
  SOLO_BOSS_NAMES,
  count,
  type BossDrop,
  elementDamageMultiplier,
  insideArena,
  BOSS_DROPS,
  killCounter,
  perElement,
  styleDamageMultiplier,
  type Bolt,
  type BossBar,
  type BossScene,
  type CombatStyle,
  type Element,
  type Mark,
  type MarkShape,
  type Ring,
  type SoloBoss,
  type Sting,
} from "@prymoris/shared";
import type { Ball, WardedHit } from "../ball";
import { dropBossItem } from "../bossDrops";
import type { Battle } from "../battle";
import { armourMultiplier } from "../combat";
import type { QuestWorld } from "../quests";
import type { Step } from "./script";

/** After the boss is beaten, this long until the screen gets black (ms). */
export const WON_MS = 3000;
/** Bodies that share the health of their boss have so much health themselves that no hit empties it. */
const PLENTY = 1_000_000;
/** An attack hits a player when it covers this part of its ball: a step aside is enough. */
const TOUCH = 0.5;

/** The stings: small things that fly after the player, faster than it walks. They turn better the longer they fly, so they are very hard to dodge. */
const STING_EVERY_MS = 2000;
const STING_SPEED = 280;
/** Radians per second, and how much more after every second. */
const STING_TURN = 2.5;
const STING_TURN_MORE = 2;
const STING_MS = 5000;
const STING_RADIUS = 5;

export interface Point {
  x: number;
  y: number;
}

/** What the fight moves: a ball, or the middle of something with more than one ball. */
export interface Mover extends Point {
  radius: number;
}

/** What an attack does when it hits. */
export interface Blow {
  damage: number;
  element: Element;
  /** Is the player safe from it here? */
  safe?: (player: Point) => boolean;
  /** It landed, whether it hit or not. */
  landed?: (hit: boolean) => void;
}

export const angleTo = (from: Point, to: Point) => Math.atan2(to.y - from.y, to.x - from.x);
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
/** The difference between two directions, from -PI to PI. */
export const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Does this place on the ground reach a ball at `at`, with this much of its radius counted? */
export function covers(mark: MarkShape, at: Point, radius: number): boolean {
  const [dx, dy] = [at.x - mark.x, at.y - mark.y];
  const far = Math.hypot(dx, dy);
  if (mark.shape === "disc") return far <= mark.r + radius;
  if (mark.shape === "fan") return far <= mark.r + radius && (far < radius || Math.abs(turnTo(mark.a, Math.atan2(dy, dx))) <= mark.half + Math.asin(Math.min(1, radius / far)));
  const along = dx * Math.cos(mark.a) + dy * Math.sin(mark.a);
  const aside = Math.abs(-dx * Math.sin(mark.a) + dy * Math.cos(mark.a));
  return along >= -radius && along <= mark.l + radius && aside <= mark.w + radius;
}

/**
 * What the fights with the four solo bosses share (see Solo bosses in docs/DESIGN.md): a private battle in an arena, with
 * attacks that show on the ground before they land, things that fly in a straight line, and rings that grow.
 */
export abstract class SoloFight implements Battle {
  protected stage: "wait" | "fight" | "won" | "over" = "wait";
  protected marks: { mark: Mark; blow: Blow | null }[] = [];
  protected bolts: { bolt: Bolt; blow: Blow; stops?: (at: Point) => boolean }[] = [];
  protected rings: { ring: Ring; blow: Blow; done: boolean }[] = [];
  private stings: (Sting & { ms: number })[] = [];
  private stingMs = 0;
  private wonMs = 0;
  private nextId = 1;

  constructor(
    protected world: QuestWorld,
    protected playerId: string,
    readonly boss: SoloBoss,
  ) {}

  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }
  defeated(_npc: Ball): void {}

  isOn(): boolean {
    return this.stage !== "over";
  }

  get isWon(): boolean {
    return this.stage === "won" || this.stage === "over";
  }

  abstract prepare(): void;

  start(): void {
    this.stage = "fight";
  }

  /** The fight goes on, while the player is there. */
  protected abstract fight(dtMs: number, player: Ball): void;
  /** Where the next sting comes from (null: none now), and what it does. They keep the player from healing by itself. */
  protected abstract nextSting(): { from: Point; damage: number; element: Element } | null;
  protected abstract bar(): BossBar;
  protected abstract more(): Partial<BossScene>;

  scene(): BossScene {
    return { boss: this.boss, bar: this.bar(), marks: this.marks.map((m) => m.mark), bolts: this.bolts.map((b) => b.bolt), rings: this.rings.map((r) => r.ring), stings: this.stings.map(({ id, x, y, a }) => ({ id, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, a: Math.round(a * 100) / 100 })), ...this.more() };
  }

  tick(dtMs: number): void {
    if (this.stage === "won") {
      this.wonMs += dtMs;
      if (this.wonMs >= WON_MS) this.stage = "over";
      return;
    }
    const player = this.player();
    if (this.stage !== "fight" || !player) return;
    this.fight(dtMs, player);
    this.land();
    this.fly(dtMs);
    this.grow(dtMs);
    this.sendStings(dtMs);
  }

  /** What the boss can leave, and its name in the message about it. */
  protected get drop(): BossDrop | undefined {
    return BOSS_DROPS[this.loserName];
  }
  protected get loserName(): string {
    return this.name;
  }

  /** The boss is beaten: it counts for the leaderboard, and nothing hurts the player any more. */
  protected win(text: string): void {
    this.stage = "won";
    this.marks = [];
    this.bolts = [];
    this.rings = [];
    this.stings = [];
    const player = this.player();
    if (player) {
      player.footing = 1;
      count((player.counts ??= {}), killCounter(this.name));
      // A skeleton counts under its own name too.
      if (this.loserName !== this.name) count(player.counts, killCounter(this.loserName));
    }
    this.world.tell(this.playerId, { type: "questNews", text });
    if (player) dropBossItem(this.world, this.loserName, this.drop, [player]);
  }

  protected get now(): number {
    return this.world.time();
  }

  protected newId(): number {
    return this.nextId++;
  }

  /** The player, while it is alive and there. */
  protected player(): Ball | undefined {
    return this.world.ball(this.playerId);
  }

  protected random(from: number, to: number): number {
    return from + this.world.random() * (to - from);
  }

  protected pick<T>(list: readonly T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.world.random() * list.length))];
  }

  /** Puts a part of the boss in the arena. It stands there until the fight moves it. `health`: its own; nothing: it shares that of the boss. */
  protected body(name: string, at: Point, radius: number, element: Element, style: CombatStyle, level: number, health = PLENTY): Ball {
    const id = this.world.callNpc({ name, radius, element, style, stats: { maxHealth: health, regenPercent: 0, armour: 0, attack: 0, elementXp: perElement(0), level }, speed: 0, aggroRange: 0, leashRange: 0 }, at.x, at.y);
    const ball = this.world.ball(id)!;
    delete ball.brain; // the fight decides what it does
    ball.style = style;
    ball.ward = { factor: () => undefined };
    return ball;
  }

  /** What a body that shares the health of its boss lost since the last time. */
  protected taken(body: Ball): number {
    const lost = body.maxHealth - body.health;
    body.health = body.maxHealth;
    return lost;
  }

  /** The bonuses of an attack for its element and style. */
  protected bonus(hit: WardedHit, body: Ball): number {
    return elementDamageMultiplier(hit.element, body.element) * styleDamageMultiplier(hit.style, body.style);
  }

  /** The bodies die: the last one counts as the defeated boss. */
  protected fall(body: Ball): void {
    delete body.ward!.untouchable;
    body.health = 1;
    this.world.damage(body.id, 1);
  }

  /** An attack of the boss hits the player. Armour helps, as everywhere. Returns whether it landed (it can be blocked). */
  protected hurt(damage: number, element: Element): boolean {
    const player = this.player();
    return player !== undefined && this.stage === "fight" && this.world.hit(player.id, damage * armourMultiplier(player, element));
  }

  /** The same for damage over time: it cannot be blocked. */
  protected scald(damage: number, element: Element): void {
    const player = this.player();
    if (player && this.stage === "fight") this.world.damage(player.id, damage * armourMultiplier(player, element));
  }

  /** Shows a place on the ground that is hit after `ms`. */
  protected warn(shape: MarkShape, ms: number, blow: Blow | null, look?: string): Mark {
    const mark: Mark = { ...shape, id: this.newId(), from: this.now, at: this.now + ms, ...(look ? { look } : {}) };
    this.marks.push({ mark, blow });
    return mark;
  }

  private land(): void {
    const due = this.marks.filter((m) => m.mark.at <= this.now);
    if (due.length === 0) return;
    this.marks = this.marks.filter((m) => m.mark.at > this.now);
    for (const { mark, blow } of due) {
      const player = this.player();
      if (!blow || !player) continue;
      const hit = covers(mark, player, player.radius * TOUCH) && !blow.safe?.(player);
      if (hit) this.hurt(blow.damage, blow.element);
      blow.landed?.(hit);
    }
  }

  /** Something flies away from here in this direction. */
  protected shoot(from: Point, a: number, v: number, r: number, look: string, blow: Blow, reach = 900, stops?: (at: Point) => boolean): Bolt {
    const bolt: Bolt = { id: this.newId(), x: from.x, y: from.y, a, v, r, look, from: this.now, reach };
    this.bolts.push({ bolt, blow, ...(stops ? { stops } : {}) });
    return bolt;
  }

  private fly(dtMs: number): void {
    this.bolts = this.bolts.filter(({ bolt, blow, stops }) => {
      const far = ((this.now + dtMs - bolt.from) * bolt.v) / 1000;
      const at = { x: bolt.x + Math.cos(bolt.a) * far, y: bolt.y + Math.sin(bolt.a) * far };
      if (stops?.(at)) return false;
      const player = this.player();
      const step = (bolt.v * dtMs) / 1000;
      // Over the way of this tick, so that nothing fast skips the player.
      if (player && !blow.safe?.(player) && covers({ shape: "lane", x: at.x - Math.cos(bolt.a) * step, y: at.y - Math.sin(bolt.a) * step, a: bolt.a, l: step, w: bolt.r }, player, player.radius * TOUCH)) {
        this.hurt(blow.damage, blow.element);
        blow.landed?.(true);
        return false;
      }
      return far < bolt.reach;
    });
  }

  /** A ring grows out of this point, with gaps to pass through. */
  protected ring(at: Point, v: number, gaps: readonly number[], half: number, look: string, blow: Blow, reach = 640): void {
    this.rings.push({ ring: { id: this.newId(), x: at.x, y: at.y, v, gaps, half, look, from: this.now, reach }, blow, done: false });
  }

  private grow(dtMs: number): void {
    for (const r of this.rings) {
      const player = this.player();
      if (r.done || !player) continue;
      const { ring, blow } = r;
      const before = ((this.now - ring.from) * ring.v) / 1000;
      const after = before + (ring.v * dtMs) / 1000;
      const far = distance(ring, player);
      if (after < far) continue;
      r.done = true; // it passed the player
      if (before > far + player.radius) continue;
      const a = angleTo(ring, player);
      if (!ring.gaps.some((gap) => Math.abs(turnTo(gap, a)) <= ring.half)) this.hurt(blow.damage, blow.element);
    }
    this.rings = this.rings.filter(({ ring }) => ((this.now - ring.from) * ring.v) / 1000 < ring.reach);
  }

  /** Does everything that flies hang still now? */
  protected hangs(): boolean {
    return false;
  }

  /** The stings leave one by one, and fly after the player. */
  private sendStings(dtMs: number): void {
    const next = this.nextSting();
    if (this.hangs() || !next) return;
    const player = this.player();
    if (!player) return;
    this.stingMs += dtMs;
    if (this.stingMs >= STING_EVERY_MS) {
      this.stingMs -= STING_EVERY_MS;
      // They leave to the side, and bend towards the player.
      const a = angleTo(next.from, player) + this.random(0.5, 1.2) * (this.world.random() < 0.5 ? -1 : 1);
      this.stings.push({ id: this.newId(), x: next.from.x, y: next.from.y, a, ms: 0 });
    }
    const seconds = dtMs / 1000;
    this.stings = this.stings.filter((sting) => {
      sting.ms += dtMs;
      const most = (STING_TURN + (STING_TURN_MORE * sting.ms) / 1000) * seconds;
      sting.a += Math.max(-most, Math.min(most, turnTo(sting.a, angleTo(sting, player))));
      sting.x += Math.cos(sting.a) * STING_SPEED * seconds;
      sting.y += Math.sin(sting.a) * STING_SPEED * seconds;
      if (distance(sting, player) > player.radius + STING_RADIUS) return sting.ms < STING_MS;
      this.sting(next.damage, next.element);
      return false;
    });
  }

  private sting(damage: number, element: Element): void {
    this.hurt(damage, element);
  }

  /** Moves a body, but not off the floor. */
  protected put(body: Mover, x: number, y: number): void {
    Object.assign(body, insideArena(this.boss, x, y, Math.min(body.radius, 40)));
  }

  /** A step of a script: walk to a point (that can move), until it is `near` it, or `ms` passed. */
  protected walk(body: Mover, to: () => Point, speed: number, near = 4, ms = Infinity): (dtMs: number) => boolean {
    let left = ms;
    return (dtMs) => {
      left -= dtMs;
      const goal = to();
      const away = distance(body, goal);
      const step = Math.min((speed * dtMs) / 1000, Math.max(0, away - near));
      const before = { x: body.x, y: body.y };
      if (step > 0) this.put(body, body.x + ((goal.x - body.x) / away) * step, body.y + ((goal.y - body.y) / away) * step);
      const stopped = step > 0 && distance(before, body) < step * 0.1; // against the edge
      return left <= 0 || away - step <= near || stopped;
    };
  }

  /** A step of a script: rush in a straight line; who is in the way is hit, once. */
  protected rush(body: Mover, a: number, far: number, speed: number, wide: number, blow: Blow | null): Step {
    let left = far;
    let hit = false;
    return (dtMs) => {
      const step = Math.min(left, (speed * dtMs) / 1000);
      const before = { x: body.x, y: body.y };
      this.put(body, body.x + Math.cos(a) * step, body.y + Math.sin(a) * step);
      left -= step;
      const player = this.player();
      if (blow && !hit && player && covers({ shape: "lane", ...before, a, l: step, w: wide }, player, player.radius * TOUCH)) {
        hit = true;
        this.hurt(blow.damage, blow.element);
      }
      return left <= 0 || distance(before, body) < step * 0.3;
    };
  }

  /** How far it is from here to the edge of the floor in this direction. */
  protected toEdge(from: Point, a: number, radius: number): number {
    // It can begin a bit too close to the edge itself.
    for (let far = 40; far < 900; far += 8) {
      const at = { x: from.x + Math.cos(a) * far, y: from.y + Math.sin(a) * far };
      if (distance(at, insideArena(this.boss, at.x, at.y, radius)) > 2) return far;
    }
    return 900;
  }

  protected get name(): string {
    return SOLO_BOSS_NAMES[this.boss];
  }
}

/** A point of the arena, counted from the top left of the floor as in the sketches of the bosses (720 x 460, its middle is the middle of the arena). */
export const spot = (x: number, y: number): Point => ({ x: ARENA_MIDDLE.x - 360 + x, y: ARENA_MIDDLE.y - 230 + y });

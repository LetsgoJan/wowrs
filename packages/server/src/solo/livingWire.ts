import {
  ARENA_MIDDLE,
  BUILD_MS,
  GAP_SPEED,
  POST_RADIUS,
  WIRES_EACH,
  WIRE_POSTS,
  arenaDepth,
  crossBonus,
  gapWidth,
  nearOnWire,
  onWire,
  openCircle,
  sameWire,
  webBonus,
  type BossBar,
  type BossScene,
  type CombatStyle,
  type Element,
  type Wire,
  type WireBody,
} from "@prymoris/shared";
import type { Ball } from "../ball";
import { unstoppable } from "../bossItems";
import { Script, type Step } from "./script";
import { SoloFight, angleTo, covers, distance, spot, type Point } from "./soloFight";

/**
 * The Living Wire (see Solo bosses in docs/DESIGN.md): lightning in a web that the player lays itself. With every three
 * wires another body of it comes loose. All bodies share one health bar, and the narrower the web, the more it hurts them.
 */

export const WIRE_LEVEL = 90;
/** The health of the three parts of the fight: with 3, 6 and 9 wires. */
export const WIRE_HEALTH = [14_000, 18_000, 22_000] as const;
const ALL_HEALTH = WIRE_HEALTH[0] + WIRE_HEALTH[1] + WIRE_HEALTH[2];
/** The next wires are laid when so much is left. */
const NEXT_AT = [WIRE_HEALTH[1] + WIRE_HEALTH[2], WIRE_HEALTH[2]];
/** In the last part of the fight the gaps run twice as fast. */
const LAST_PART = 0.1;

const KINDS: readonly { kind: WireBody; name: string; element: Element; style: CombatStyle; radius: number; at: Point }[] = [
  { kind: "ball", name: "Wire Ball", element: "air", style: "magic", radius: 26, at: spot(560, 300) },
  { kind: "spear", name: "Wire Spear", element: "air", style: "melee", radius: 22, at: WIRE_POSTS[2] },
  { kind: "plasma", name: "Wire Plasma", element: "fire", style: "ranged", radius: 28, at: spot(360, 235) },
];

/** Before the first web has power it sleeps, for as long as the player wants: with the three wires laid, this many hits wake it. */
export const WAKE_HITS = 10;

/** What touches a live wire. */
export const SHOCK_DAMAGE = 450;
export const SHOCK_MS = 400;
/** After a shock nothing of the web hurts for this long: time to get away. */
const SHOCK_SAFE_MS = 1400;
/** How close to a wire the middle of a player has to be. */
const TOUCHES = 7;
export const ANGRY_MS = 10_000;
export const ANGRY_SPEED = 1.5;
/** Who does no damage for this long gets an overload. */
export const IDLE_MS = 5000;

const ORB = { damage: 300, speed: 150, radius: 12, bounces: 4, ms: 9000 };
const SPEAR_SPEED = 330;
const TAIL_RANGE = 30;
const PLASMA_NEAR = 100;
const SHORT_EVERY_MS = 16_000;

interface Orb extends Point {
  id: number;
  vx: number;
  vy: number;
  bounces: number;
  msLeft: number;
}
interface Part {
  kind: WireBody;
  ball: Ball;
  script: Script;
  /** How long ago it was hit. */
  quietMs: number;
}

/** What a spark does (see the stings of SoloFight). */
const STING_DAMAGE = 22;

export class LivingWire extends SoloFight {
  private posts: Ball[] = [];
  private parts: Part[] = [];
  private health = ALL_HEALTH;
  /** The wires with power, and the new ones without. */
  private wires: Wire[] = [];
  private laid: Wire[] = [];
  private from: number | null = null;
  private buildMs = 0;
  /** How many more hits wake it (0: it is awake). */
  private asleep = WAKE_HITS;
  private open = openCircle([]);
  /** The extra damage of the wires with power (%). */
  private power = 0;
  private gaps = { far: 0, at: 0, speed: GAP_SPEED, width: gapWidth(0) };
  private safeMs = 0;
  private idleMs = 0;
  private orbs: Orb[] = [];
  private spear = { a: 0, stuck: false };
  private tailMs = 0;
  private short: { at: number; until: number } | null = null;
  private shortMs = 0;
  private shortHitMs = 0;

  prepare(): void {
    this.posts = WIRE_POSTS.map((at, i) => {
      const post = this.body("Wire Post", at, POST_RADIUS, "air", "magic", WIRE_LEVEL);
      post.ward = {
        untouchable: true,
        factor: () => {
          this.hitPost(i);
          return 0;
        },
      };
      return post;
    });
    this.join(0);
    this.parts[0].ball.ward!.untouchable = true;
  }

  start(): void {
    super.start();
    this.gaps.at = this.now;
    this.build();
  }

  private join(i: number): void {
    const { kind, name, element, style, radius, at } = KINDS[i];
    const ball = this.body(name, at, radius, element, style, WIRE_LEVEL);
    ball.ward = {
      factor: (hit) => {
        if (this.asleep > 0) {
          this.asleep--;
          return 0;
        }
        const crossed = hit.firedAt === undefined ? 0 : crossBonus(this.wires, hit.from, ball);
        return this.bonus(hit, ball) * (1 + this.power / 100) * (1 + crossed / 100);
      },
    };
    this.parts.push({ kind, ball, script: new Script(this.next(kind, ball)), quietMs: 0 });
  }

  // The web.

  private build(): void {
    this.buildMs = BUILD_MS;
    this.idleMs = 0;
    for (const post of this.posts) delete post.ward!.untouchable;
  }

  private get left(): number {
    return WIRES_EACH - this.laid.length;
  }

  private hitPost(i: number): void {
    if (this.buildMs <= 0 || this.left === 0) return;
    const before = this.from;
    this.from = i;
    if (before !== null && before !== i) this.lay([before, i]);
    // The first web is ready: now it can be woken, and no post is in the way of a shot.
    if (this.asleep > 0 && this.left === 0) {
      delete this.parts[0].ball.ward!.untouchable;
      for (const post of this.posts) post.ward!.untouchable = true;
    }
  }

  private lay(wire: Wire): void {
    if ([...this.wires, ...this.laid].some((w) => sameWire(w, wire))) return;
    this.laid.push(wire);
    this.open = openCircle([...this.wires, ...this.laid]);
  }

  /** The time is up, or it woke up: what the player did not lay, it lays itself. Then the power goes on, and the next body comes loose. */
  private powerOn(): void {
    while (this.left > 0) {
      const from = this.from ?? Math.floor(this.random(0, WIRE_POSTS.length));
      const to = Math.floor(this.random(0, WIRE_POSTS.length));
      this.from = to;
      if (from !== to) this.lay([from, to]);
    }
    this.wires = [...this.wires, ...this.laid];
    this.laid = [];
    this.buildMs = 0;
    for (const post of this.posts) post.ward!.untouchable = true;
    this.turnGaps(this.gaps.speed);
    this.weigh();
    this.safeMs = 700;
    this.idleMs = 0;
    const part = this.wires.length / WIRES_EACH - 1;
    if (part > 0) this.join(part);
  }

  private weigh(): void {
    this.open = openCircle(this.wires);
    this.power = webBonus(this.open.r, this.wires.length);
  }

  private get far(): number {
    return this.gaps.far + ((this.now - this.gaps.at) * this.gaps.speed) / 1000;
  }

  private turnGaps(speed: number): void {
    this.gaps = { far: this.far, at: this.now, speed, width: gapWidth(this.wires.length) };
  }

  private touchWires(player: Ball, dtMs: number): void {
    this.safeMs = Math.max(0, this.safeMs - dtMs);
    if (this.safeMs > 0) return;
    if (!this.wires.some((wire, i) => onWire(wire, i, this.far, this.gaps.width, player, TOUCHES))) return;
    this.safeMs = SHOCK_SAFE_MS;
    if (this.hurt(SHOCK_DAMAGE, "air") && !unstoppable(player)) player.frozenMs = SHOCK_MS;
  }

  /** Two wires swap a post. */
  private overload(): void {
    this.idleMs = 0;
    for (let i = 0; i < 30; i++) {
      const [a, b] = [this.pick(this.wires), this.pick(this.wires)];
      // Either end of the other wire.
      const [from, to] = this.world.random() < 0.5 ? b : [b[1], b[0]];
      const swapped: Wire[] = [[a[0], to], [from, a[1]]];
      if (a === b || swapped.some((w) => w[0] === w[1]) || sameWire(swapped[0], swapped[1])) continue;
      if (swapped.some((wire) => this.wires.some((w) => sameWire(w, wire)))) continue;
      this.wires = this.wires.map((w) => (w === a ? swapped[0] : w === b ? swapped[1] : w));
      this.safeMs = Math.max(this.safeMs, 700);
      return this.weigh();
    }
  }

  // The fight.

  protected fight(dtMs: number, player: Ball): void {
    if (this.asleep > 0) return;
    this.idleMs += dtMs;
    for (const part of this.parts) {
      const lost = this.taken(part.ball);
      part.quietMs = lost > 0 ? 0 : part.quietMs + dtMs;
      if (lost > 0) this.idleMs = 0;
      this.health -= lost;
    }
    if (this.health <= 0) return this.beaten();
    if (this.buildMs > 0) {
      this.buildMs -= dtMs;
      this.idleMs = 0;
      if (this.buildMs <= 0 || this.left === 0) this.powerOn();
    } else {
      const part = this.wires.length / WIRES_EACH - 1;
      if (part < NEXT_AT.length && this.health <= NEXT_AT[part]) this.build();
      else if (this.idleMs >= IDLE_MS) this.overload();
    }
    if (this.gaps.speed === GAP_SPEED && this.health <= ALL_HEALTH * LAST_PART) this.turnGaps(GAP_SPEED * 2);
    for (const part of this.parts) {
      const pace = this.isAngry(part) ? ANGRY_SPEED : 1;
      if (!part.script.tick(dtMs * pace)) part.script = new Script(this.next(part.kind, part.ball));
    }
    this.moveOrbs(dtMs, player);
    this.shortCircuit(dtMs, player);
    this.touchWires(player, dtMs);
  }

  private isAngry(part: Part): boolean {
    return this.buildMs <= 0 && part.quietMs >= ANGRY_MS;
  }

  private beaten(): void {
    for (const post of this.posts) this.world.remove(post.id);
    const [first, ...others] = this.parts;
    for (const { ball } of others) this.world.remove(ball.id);
    this.parts = [first];
    this.orbs = [];
    this.short = null;
    this.wires = [];
    this.fall(first.ball);
    this.win("The Living Wire goes out. The web hangs dark between its posts.");
  }

  private at(): Point {
    return this.player() ?? ARENA_MIDDLE;
  }

  /** Lightning at the place of the player. */
  private strike(damage: number, r: number, off = 0): void {
    const at = this.at();
    const a = this.random(0, Math.PI * 2);
    this.warn({ shape: "disc", x: at.x + Math.cos(a) * off, y: at.y + Math.sin(a) * off, r }, 800, { damage, element: "air" }, "strike");
  }

  /** What a body does next. */
  private next(kind: WireBody, ball: Ball): Generator<Step, void> {
    return kind === "ball" ? this.storm(ball) : kind === "spear" ? this.leap(ball) : this.burn(ball);
  }

  private *storm(ball: Ball): Generator<Step, void> {
    const alone = this.parts.length === 1;
    yield this.drift(ball, 110, alone ? 800 : 1200);
    if (this.orbs.length < 4 - this.parts.length) {
      const a = angleTo(ball, this.at()) + this.random(-0.25, 0.25);
      this.orbs.push({ id: this.newId(), x: ball.x + Math.cos(a) * 30, y: ball.y + Math.sin(a) * 30, vx: Math.cos(a) * ORB.speed, vy: Math.sin(a) * ORB.speed, bounces: 0, msLeft: ORB.ms });
      yield alone ? 500 : 900;
    }
    for (let i = 0; i < (alone ? 3 : 2); i++) {
      this.strike(450, 38, i % 2 ? 50 : 0);
      yield alone ? 460 : 620;
    }
  }

  /** The ball stays a bit away from the player, and circles. */
  private drift(ball: Ball, speed: number, ms: number): (dtMs: number) => boolean {
    const turn = this.pick([-0.7, 0.7]);
    const player = this.at();
    const a = angleTo(player, ball) + turn;
    const goal = { x: player.x + Math.cos(a) * 215, y: player.y + Math.sin(a) * 215 };
    // Against the edge it goes past the middle, not into a corner.
    const to = arenaDepth(this.boss, goal.x, goal.y) > 0.85 ? { x: goal.x + (ARENA_MIDDLE.x - goal.x) * 0.55, y: goal.y + (ARENA_MIDDLE.y - goal.y) * 0.55 } : goal;
    let left = ms;
    const walk = this.walk(ball, () => to, speed, 4);
    return (dtMs) => {
      left -= dtMs;
      walk(dtMs);
      return left <= 0;
    };
  }

  private moveOrbs(dtMs: number, player: Ball): void {
    this.orbs = this.orbs.filter((orb) => {
      orb.msLeft -= dtMs;
      const next = { x: orb.x + (orb.vx * dtMs) / 1000, y: orb.y + (orb.vy * dtMs) / 1000 };
      const wall = arenaDepth(this.boss, next.x, next.y) > 0.95;
      const wire = this.wires.find((w) => nearOnWire(w, next).away < 6 && nearOnWire(w, next).away < nearOnWire(w, orb).away);
      if (wall || wire) {
        orb.bounces++;
        let normal = angleTo(next, ARENA_MIDDLE);
        if (!wall && wire) normal = angleTo(WIRE_POSTS[wire[0]], WIRE_POSTS[wire[1]]) + Math.PI / 2;
        const [nx, ny] = [Math.cos(normal), Math.sin(normal)];
        const into = orb.vx * nx + orb.vy * ny;
        orb.vx -= 2 * into * nx;
        orb.vy -= 2 * into * ny;
      } else Object.assign(orb, next);
      if (distance(orb, player) < ORB.radius + player.radius * 0.6) {
        this.hurt(ORB.damage, "air");
        return false;
      }
      return orb.msLeft > 0 && orb.bounces <= ORB.bounces;
    });
  }

  /** The spear races along the wires, stops, and leaps at the player. */
  private *spearRun(ball: Ball, legs: number): Generator<Step, void> {
    const near = (i: number) => distance(WIRE_POSTS[i], ball);
    const ends = [...new Set(this.wires.flat())];
    let post = ends.reduce((a, b) => (near(a) <= near(b) ? a : b));
    yield* this.runTo(ball, WIRE_POSTS[post], 1);
    for (let i = 0; i < legs; i++) {
      const wire = this.pick(this.wires.filter((w) => w.includes(post)).concat(this.wires.some((w) => w.includes(post)) ? [] : this.wires));
      const next = wire[0] === post ? wire[1] : wire[0];
      yield* this.runTo(ball, WIRE_POSTS[next], i === legs - 1 ? this.random(0.35, 0.65) : 1);
      post = next;
    }
  }

  private *runTo(ball: Ball, to: Point, part: number): Generator<Step, void> {
    const goal = { x: ball.x + (to.x - ball.x) * part, y: ball.y + (to.y - ball.y) * part };
    this.spear = { a: angleTo(ball, goal), stuck: false };
    const walk = this.walk(ball, () => goal, SPEAR_SPEED, 4, 3000);
    yield (dtMs) => {
      const before = { x: ball.x, y: ball.y };
      const there = walk(dtMs);
      this.tailMs = Math.max(0, this.tailMs - dtMs);
      const player = this.player();
      if (player && this.tailMs === 0 && covers({ shape: "lane", ...before, a: this.spear.a, l: distance(before, ball), w: TAIL_RANGE }, player, 0)) {
        this.tailMs = 1000;
        this.hurt(250, "air");
      }
      return there;
    };
  }

  private *leap(ball: Ball): Generator<Step, void> {
    yield* this.spearRun(ball, 2);
    const a = angleTo(ball, this.at());
    this.spear = { a, stuck: false };
    const far = Math.max(60, Math.min(330, this.toEdge(ball, a, 30)));
    this.warn({ shape: "lane", x: ball.x, y: ball.y, a, l: far + 20, w: 24 }, 700, null, "spear");
    yield 700;
    yield this.rush(ball, a, far, 950, 24, { damage: 650, element: "air" });
    this.spear = { a, stuck: true };
    yield 1200;
    this.spear = { a, stuck: false };
  }

  /** The places where most wires are close by, not at the edge. */
  private tightPlaces(): Point[] {
    const places: (Point & { worth: number })[] = [];
    for (let y = -130; y <= 130; y += 26) {
      for (let x = -240; x <= 240; x += 30) {
        const at = { x: ARENA_MIDDLE.x + x, y: ARENA_MIDDLE.y + y };
        places.push({ ...at, worth: this.wires.filter((w) => nearOnWire(w, at).away < 75).length - Math.hypot(x, y) / 900 });
      }
    }
    const best: Point[] = [];
    for (const place of places.sort((a, b) => b.worth - a.worth)) if (best.length < 3 && best.every((b) => distance(b, place) > 110)) best.push(place);
    return best;
  }

  private *burn(ball: Ball): Generator<Step, void> {
    const places = this.tightPlaces().filter((p) => distance(p, ball) > 40);
    const to = this.pick(places);
    yield this.walk(ball, () => to, 95, 4, 3500);
    for (let i = 0; i < 6; i++) {
      const close = distance(ball, this.at()) <= PLASMA_NEAR + 8;
      if (close && i % 2 === 0) {
        this.warn({ shape: "disc", x: ball.x, y: ball.y, r: 88 }, 1000, { damage: 800, element: "fire" }, "flare");
        yield 1900;
      } else if (close) yield 1100;
      else {
        this.warn({ shape: "disc", x: this.at().x, y: this.at().y, r: 34 }, 800, { damage: 400, element: "fire" }, "arc");
        yield 850;
      }
    }
  }

  /** With all three there: burning lines between them. */
  private shortCircuit(dtMs: number, player: Ball): void {
    if (this.parts.length < 3) return;
    if (this.short === null) {
      this.shortMs += dtMs;
      if (this.shortMs < SHORT_EVERY_MS) return;
      this.shortMs = 0;
      this.short = { at: this.now + 1000, until: this.now + 5000 };
      return;
    }
    if (this.now >= this.short.until) {
      this.short = null;
      return;
    }
    this.shortHitMs = Math.max(0, this.shortHitMs - dtMs);
    if (this.now < this.short.at || this.shortHitMs > 0) return;
    const hit = this.parts.some(({ ball }, i) => {
      const other = this.parts[(i + 1) % this.parts.length].ball;
      return covers({ shape: "lane", x: ball.x, y: ball.y, a: angleTo(ball, other), l: distance(ball, other), w: 5 }, player, player.radius * 0.5);
    });
    if (!hit) return;
    this.shortHitMs = 1500;
    this.hurt(600, "fire");
  }

  protected nextSting() {
    return this.asleep === 0 && this.parts.length > 0 ? { from: this.pick(this.parts).ball, damage: STING_DAMAGE, element: "air" as const } : null;
  }

  protected bar(): BossBar {
    const now = this.parts.map(({ ball }) => ({ element: ball.element, style: ball.style }));
    return { name: this.name, level: WIRE_LEVEL, left: Math.max(0, this.health) / ALL_HEALTH, parts: NEXT_AT.map((health) => health / ALL_HEALTH), now };
  }

  protected more(): Partial<BossScene> {
    const building = this.buildMs > 0 && this.left > 0;
    // The first web can take as long as the player wants.
    const until = this.asleep > 0 ? {} : { until: Math.round(this.now + this.buildMs) };
    const count = this.wires.length + this.laid.length;
    return {
      quiet: [...this.parts.map((p) => p.ball.id), ...this.posts.map((p) => p.id)],
      wire: {
        wires: this.wires,
        laid: this.laid,
        ...(building ? { building: { ...until, left: this.left, from: this.from } } : {}),
        ...(this.asleep > 0 ? { asleep: this.asleep } : {}),
        gaps: this.gaps,
        bonus: count > 0 ? webBonus(this.open.r, count) : 0,
        ...(count > 0 ? { open: this.open } : {}),
        orbs: this.orbs.map(({ id, x, y }) => ({ id, x, y })),
        bodies: Object.fromEntries(this.parts.map((p) => [p.ball.id, p.kind])),
        angry: this.parts.filter((p) => this.isAngry(p)).map((p) => p.ball.id),
        ...(this.parts.length > 1 ? { spear: this.spear } : {}),
        ...(this.short ? { short: this.short } : {}),
      },
    };
  }
}

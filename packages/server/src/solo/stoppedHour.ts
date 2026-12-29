import { ARENA_MIDDLE, PROJECTILES, arenaDepth, midnightDark, type BossBar, type BossScene, type CombatStyle, type Element, type HourScene, type ShootingStyle } from "@prymoris/shared";
import type { Ball } from "../ball";
import { Script, type Step } from "./script";
import { SoloFight, angleTo, covers, distance, type Point } from "./soloFight";

/**
 * The Stopped Hour (see Solo bosses in docs/DESIGN.md): a duel with somebody who stops the time for all that flies, turns
 * it back, and lets his own past fight along. All shots of this fight fly here, not in the world: they have a time of
 * their own.
 */

export const HOUR_LEVEL = 100;
export const PART_HEALTH = 16_000;
export const LAST_HEALTH = 6000;
const ALL_HEALTH = PART_HEALTH * 3 + LAST_HEALTH;
/** What is left of him at the end of each part. */
const ENDS = [LAST_HEALTH + PART_HEALTH * 2, LAST_HEALTH + PART_HEALTH, LAST_HEALTH];

/** The time stops again after so long, in each part (ms). */
export const STOP_EVERY_MS = [15_000, 15_000, 12_000] as const;
const STROKE_MS = 1000;
export const LAST_STOP_MS = 10_000;
/** He lifts his hand before he stops the time. */
const LIFT_MS = 700;
/** The shots are this much faster in the second after a stop. */
const LET_GO = 1.25;
/** Every hit within a second makes the next one this much stronger (%). */
export const VOLLEY_STEP = 5;
export const VOLLEY_MOST = 100;
const VOLLEY_MS = 1000;

export const ECHO_MS = 3000;
const BACK_EVERY_MS = 25_000;
const BACK_SPEED = 1.15;
/** This part of the damage of their own shots hits players when they come home. */
const HOME_PART = 0.1;

const DARK_SPEED = 0.12;
const LIGHT_SPEED = 1.2;
const HAND_TURN = 0.26;
const BELL_EVERY_MS = 26_000;
export const BELL_STROKES = 12;
const BELL_STROKE_MS = 500;

const SWING = { r: 150, half: 0.8, ms: 700, damage: 700 };
const THROW = { l: 330, w: 16, ms: 700, damage: 500 };
const SPLINTER = { speed: 260, damage: 250, radius: 6 };
const THAW = { r: 95, ms: 3600, damage: 200 };
const BODY = 32;
/** A ball of magic takes the splinters with it that are this close to its way. */
const SWEEP = 22;

interface Shot extends Point {
  id: number;
  a: number;
  mine: boolean;
  element: Element;
  style?: ShootingStyle;
  speed: number;
  damage: number;
  radius: number;
  from: Point;
  firedAt: number;
  /** How far it has come, and how far it goes. */
  far: number;
  reach: number;
  /** It flies home. */
  back?: boolean;
  /** How fast it moves now. */
  v: number;
}

/** What a grain of time does (see the stings of SoloFight). */
const STING_DAMAGE = 15;

export class StoppedHour extends SoloFight {
  private he!: Ball;
  private faces = Math.PI;
  private script = new Script(this.begin());
  private form: "pendulum" | "splinters" = "pendulum";
  private done = 0;
  private part = 0;
  private shots: Shot[] = [];
  /** Shots that flew out of the hall a moment ago: they can still come back. */
  private gone: Shot[] = [];
  private stop: HourScene["stop"] | null = null;
  private stopMs = 0;
  private freshMs = 0;
  private rounds = 0;
  private backUntil: number | null = null;
  private backMs = 0;
  private echoes: { at: number; run: (from: Point) => void }[] = [];
  private past: (Point & { at: number; faces: number })[] = [];
  private hand = -1.2;
  private bell: { from: number } | null = null;
  private bellMs = BELL_EVERY_MS * 0.6;
  private strokes = 0;
  private pool: (Point & { r: number; from: number }) | null = null;
  private hits: number[] = [];

  prepare(): void {
    this.he = this.body(this.name, { x: ARENA_MIDDLE.x + 130, y: ARENA_MIDDLE.y - 20 }, BODY, "ice", "melee", HOUR_LEVEL, ALL_HEALTH);
    // Only the last volley finishes him: until then the thirteenth stroke is still to come.
    this.he.ward = { factor: (hit) => (this.part < 3 && this.he.health <= LAST_HEALTH ? 0 : this.bonus(hit, this.he)) };
    this.world.catchShots((shooter, style, at, firedAt, damage) => this.catchShot(shooter, style, at, firedAt, damage));
  }

  defeated(npc: Ball): void {
    if (npc.id !== this.he.id) return;
    this.shots = [];
    this.gone = [];
    this.stop = null;
    this.bell = null;
    this.pool = null;
    this.win("The clock goes on. Whatever kept the time here lets go of it.");
  }

  // The shots.

  private catchShot(shooter: Ball, style: ShootingStyle, at: Point, firedAt: number, damage: number): void {
    if (this.stage !== "fight") return;
    const to = angleTo(shooter, at);
    // What waits for the tick does not hang on one heap.
    const [out, aside] = this.stop ? [22 + this.random(0, 16), this.random(-11, 11)] : [22, 0];
    const from = { x: shooter.x + Math.cos(to) * out - Math.sin(to) * aside, y: shooter.y + Math.sin(to) * out + Math.cos(to) * aside };
    const a = angleTo(from, at);
    this.add({ ...from, a, mine: true, element: shooter.element, style, speed: PROJECTILES[style].speed, damage, radius: PROJECTILES[style].radius, from, firedAt, reach: 640 });
  }

  private add(shot: Omit<Shot, "id" | "far" | "v">): void {
    this.shots.push({ ...shot, id: this.newId(), far: 0, v: this.stop ? 0 : shot.speed });
  }

  /** Splinters in a fan, from here in this direction. */
  private splinters(from: Point, a: number, count: number, spread: number, element: Element): void {
    for (let i = 0; i < count; i++) {
      const b = a + (i - (count - 1) / 2) * spread;
      const start = { x: from.x + Math.cos(b) * 40, y: from.y + Math.sin(b) * 40 };
      this.add({ ...start, a: b, mine: false, element, speed: SPLINTER.speed, damage: SPLINTER.damage, radius: SPLINTER.radius, from: start, firedAt: this.now, reach: 560 });
    }
  }

  /** How fast the time goes for a shot here. */
  private pace(shot: Shot): number {
    if (this.stop) return 0;
    if (shot.back) return -BACK_SPEED;
    if (this.part === 2) return midnightDark(this.hand, shot) ? DARK_SPEED : LIGHT_SPEED;
    return this.freshMs > 0 ? LET_GO : 1;
  }

  private moveShots(dtMs: number, player: Ball): void {
    const swept = new Set<number>();
    const over = new Set<number>();
    for (const shot of this.shots) {
      shot.v = shot.speed * this.pace(shot);
      if (shot.v === 0) continue;
      const step = (shot.v * dtMs) / 1000;
      const way = { shape: "lane" as const, x: shot.x, y: shot.y, a: step < 0 ? shot.a + Math.PI : shot.a, l: Math.abs(step), w: shot.radius };
      shot.far += step;
      shot.x = shot.from.x + Math.cos(shot.a) * shot.far;
      shot.y = shot.from.y + Math.sin(shot.a) * shot.far;
      if (shot.mine) {
        if (covers(way, this.he, this.he.radius)) {
          this.hitHim(shot);
          over.add(shot.id);
          continue;
        }
        if (shot.style === "magic") for (const other of this.shots) if (!other.mine && covers({ ...way, w: SWEEP }, other, 0)) swept.add(other.id);
        if (shot.back && shot.far <= 0 && distance(shot, player) < player.radius + 16) this.hurt(shot.damage * HOME_PART, shot.element);
      } else if (covers(way, player, player.radius * 0.5)) {
        this.hurt(shot.damage, shot.element);
        over.add(shot.id);
        continue;
      }
      if (shot.back ? shot.far <= 0 : shot.far >= shot.reach || arenaDepth(this.boss, shot.x, shot.y) > 1.12) {
        over.add(shot.id);
        if (!shot.back) this.gone.push(shot);
      }
    }
    this.shots = this.shots.filter((s) => !over.has(s.id) && !swept.has(s.id));
    this.gone = this.gone.filter((s) => this.now - s.firedAt < ECHO_MS);
  }

  private hitHim(shot: Shot): void {
    this.hits = this.hits.filter((at) => this.now - at < VOLLEY_MS);
    const more = Math.min(VOLLEY_MOST, this.hits.length * VOLLEY_STEP);
    this.hits.push(this.now);
    this.world.strike(this.playerId, this.he.id, { style: shot.style!, element: shot.element, from: shot.from, firedAt: shot.firedAt }, shot.damage * (1 + more / 100));
  }

  // The time.

  protected fight(dtMs: number, player: Ball): void {
    while (this.part < 3 && this.he.health <= ENDS[this.part]) this.nextPart();
    this.stopMs += dtMs;
    this.freshMs = Math.max(0, this.freshMs - dtMs);
    this.backMs += dtMs;
    if (!this.script.tick(dtMs)) this.script = new Script(this.part === 3 ? this.thirteenth() : this.duel());
    this.past.push({ x: this.he.x, y: this.he.y, faces: this.faces, at: this.now });
    while (this.past.length > 1 && this.past[1].at <= this.now - ECHO_MS) this.past.shift();
    this.runEcho();
    this.turnHand(dtMs, player);
    this.moveShots(dtMs, player);
    this.warmPool(dtMs, player);
    if (this.backUntil !== null && this.now >= this.backUntil) this.backUntil = null;
  }

  private nextPart(): void {
    this.part++;
    this.done = 0;
    this.stopMs = this.part === 3 ? 0 : 7000;
    this.backMs = BACK_EVERY_MS - 11_000;
    if (this.part < 3) return;
    this.bell = null;
    this.pool = null;
    this.stop = null;
    this.marks = [];
    this.script = new Script(this.thirteenth());
  }

  private at(): Point {
    return this.player() ?? this.he;
  }

  private look(): void {
    this.faces = angleTo(this.he, this.at());
  }

  private get hasEcho(): boolean {
    return this.part >= 1 && this.stage === "fight";
  }

  /** What he does now, his echo does again in three seconds, on the same place. */
  private again(run: (from: Point) => void): void {
    const from = { x: this.he.x, y: this.he.y };
    if (this.hasEcho) this.echoes.push({ at: this.now + ECHO_MS, run: () => run(from) });
  }

  private runEcho(): void {
    const due = this.echoes.filter((e) => e.at <= this.now);
    this.echoes = this.echoes.filter((e) => e.at > this.now);
    for (const { run } of due) run(this.past[0]);
  }

  /** Midnight: the hands turn over the floor, and sometimes the bell counts to twelve. */
  private turnHand(dtMs: number, player: Ball): void {
    if (this.part !== 2) return;
    this.hand += (HAND_TURN * dtMs) / 1000;
    if (this.bell === null) {
      this.bellMs += dtMs;
      if (this.bellMs >= BELL_EVERY_MS && !this.stop) {
        this.bellMs = 0;
        this.bell = { from: this.now };
      }
      return;
    }
    this.strokes = Math.min(BELL_STROKES, 1 + Math.floor((this.now - this.bell.from) / BELL_STROKE_MS));
    if (this.now - this.bell.from < BELL_STROKES * BELL_STROKE_MS) return;
    this.bell = null;
    this.strokes = 0;
    if (midnightDark(this.hand, player)) this.hurt(1500, "ice");
  }

  private warmPool(dtMs: number, player: Ball): void {
    if (!this.pool) return;
    const age = this.now - this.pool.from;
    if (age > THAW.ms) {
      this.pool = null;
      return;
    }
    this.pool.r = THAW.r * Math.min(1, 0.3 + age / 1100);
    if (age > 600 && distance(this.pool, player) < this.pool.r) this.scald((THAW.damage * dtMs) / 1000, "water");
  }

  private setForm(form: "pendulum" | "splinters"): void {
    this.form = form;
    const style: CombatStyle = form === "pendulum" ? "melee" : "magic";
    this.he.style = style;
  }

  // What he does.

  private *begin(): Generator<Step, void> {
    yield 900;
  }

  private *duel(): Generator<Step, void> {
    if (this.stopMs >= STOP_EVERY_MS[Math.min(2, this.part)]) return yield* this.stopTime(Math.floor(this.random(3, 6.99)) * STROKE_MS, 3);
    if (this.hasEcho && this.backMs >= BACK_EVERY_MS && this.stopMs > 3500) return yield* this.turnBack();
    if (this.done >= 3) {
      this.done = 0;
      this.setForm(this.form === "pendulum" ? "splinters" : "pendulum");
    }
    this.done++;
    yield* this.act();
  }

  private *act(): Generator<Step, void> {
    if (this.form === "pendulum") {
      yield this.follow(105, 185, 1100);
      if (distance(this.he, this.at()) > 190 || this.world.random() < 0.3) yield* this.fling();
      else yield* this.swing();
      return;
    }
    if (this.he.element === "water" && !this.pool && this.world.random() < 0.6) this.pool = { x: this.he.x, y: this.he.y, r: 0, from: this.now };
    yield this.follow(235, 150, 650);
    for (let i = 0; i < 2; i++) {
      this.look();
      this.shootFan(5, 0.25);
      yield 620;
    }
    yield 700;
  }

  /** He keeps this far from the player, and looks at it. */
  private follow(near: number, speed: number, ms: number): Step {
    const turn = this.pick([-0.5, 0.5]);
    const walk = this.walk(this.he, () => {
      const player = this.at();
      const a = angleTo(player, this.he) + turn * 0.4;
      return { x: player.x + Math.cos(a) * near, y: player.y + Math.sin(a) * near };
    }, speed, 6, ms);
    return (dtMs) => {
      this.look();
      return walk(dtMs);
    };
  }

  private shootFan(count: number, spread: number): void {
    const [a, element] = [this.faces, this.he.element];
    this.splinters(this.he, a, count, spread, element);
    // The echo is weaker: three at most.
    this.again((from) => this.splinters(from, a, Math.min(3, count), spread * 1.3, element));
  }

  private *swing(): Generator<Step, void> {
    this.look();
    const [a, element] = [this.faces, this.he.element];
    const hit = (from: Point, look: string) => {
      const area = { shape: "fan" as const, x: from.x, y: from.y, r: SWING.r, a, half: SWING.half };
      this.warn(area, SWING.ms, { damage: SWING.damage, element, landed: () => (this.shots = this.shots.filter((s) => !s.mine || !covers(area, s, 0))) }, look);
    };
    hit(this.he, "swing");
    this.again((from) => hit(from, "echo"));
    yield SWING.ms + 350;
  }

  /** He throws the pendulum out, and pulls it back. */
  private *fling(): Generator<Step, void> {
    this.look();
    const [a, element] = [this.faces, this.he.element];
    const hit = (from: Point, ms: number, look: string) => this.warn({ shape: "lane", x: from.x, y: from.y, a, l: THROW.l, w: THROW.w }, ms, { damage: THROW.damage, element }, look);
    hit(this.he, THROW.ms, "throw");
    this.again((from) => hit(from, THROW.ms, "throw"));
    yield THROW.ms + 80;
    hit(this.he, 520, "pull");
    yield 850;
  }

  /** All that flies hangs still, his and the player's. He goes on, and is at the hand of the clock when it ticks. */
  private *stopTime(ms: number, count: number, last = false): Generator<Step, void> {
    this.strokes = 0;
    yield LIFT_MS;
    const until = this.now + ms;
    const place = last ? { ...ARENA_MIDDLE } : this.placeAtTick();
    // From the second part on he is something else at every tick.
    const element: Element = this.part === 0 || last ? "ice" : this.he.element === "ice" ? "water" : "ice";
    this.stop = { from: this.now, until, x: place.x, y: place.y, element, ...(last ? { last: true } : {}) };
    this.backUntil = null;
    let left = ms;
    const tail = 1500;
    const timed = (step: Step): Step => (dtMs) => {
      left = until - this.now;
      return left <= tail || (typeof step === "number" ? true : step(dtMs));
    };
    while (until - this.now > tail + 300) {
      yield timed(this.follow(this.world.random() < 0.5 ? 115 : 190, 190, 550));
      if (until - this.now <= tail + 300) break;
      if (distance(this.he, this.at()) < 145 && until - this.now > tail + 1000) yield* this.swing();
      else {
        this.look();
        this.shootFan(count, 0.24);
        yield 420;
      }
    }
    const speed = Math.max(160, (distance(this.he, place) / Math.max(200, until - this.now - 250)) * 1000);
    yield this.walk(this.he, () => place, speed, 3, Math.max(0, until - this.now));
    while (this.now < until) {
      this.look();
      yield 50;
    }
    this.he.element = element;
    this.stop = null;
    this.stopMs = 0;
    this.freshMs = 1600;
    this.hits = [];
    yield last ? 1700 : 950;
  }

  /** Not too close to the player, and not at the edge. */
  private placeAtTick(): Point {
    let best = { x: ARENA_MIDDLE.x, y: ARENA_MIDDLE.y };
    for (let i = 0; i < 12; i++) {
      const at = { x: ARENA_MIDDLE.x + this.random(-190, 190), y: ARENA_MIDDLE.y + this.random(-115, 115) };
      if (Math.abs(distance(at, this.at()) - 210) < Math.abs(distance(best, this.at()) - 210)) best = at;
    }
    return best;
  }

  /** What was shot in the last three seconds flies back the way it came. */
  private *turnBack(): Generator<Step, void> {
    this.backMs = 0;
    for (const shot of [...this.shots, ...this.gone]) {
      if (shot.mine && this.now - shot.firedAt < ECHO_MS) this.warn({ shape: "disc", x: shot.from.x, y: shot.from.y, r: 18 }, LIFT_MS + (shot.far / shot.speed / BACK_SPEED) * 1000, null, "home");
    }
    yield LIFT_MS;
    this.backUntil = this.now + ECHO_MS;
    const back = this.gone.map((s) => ({ ...s, id: this.newId() }));
    this.gone = [];
    this.shots = [...this.shots, ...back].map((s) => ({ ...s, back: true }));
    yield this.follow(200, 170, 900);
    yield 500;
  }

  /** One last stop: what hangs in the air at the tick has to finish him. If not, he does it again, with more. */
  private *thirteenth(): Generator<Step, void> {
    this.setForm("splinters");
    yield* this.stopTime(LAST_STOP_MS, 3 + Math.min(4, this.rounds * 2), true);
    this.rounds++;
  }

  protected nextSting() {
    return { from: this.he, damage: STING_DAMAGE, element: this.he.element };
  }

  protected override hangs(): boolean {
    return this.stop !== null;
  }

  protected bar(): BossBar {
    const left = this.stage === "won" || this.stage === "over" ? 0 : this.he.health / ALL_HEALTH;
    return { name: this.name, level: HOUR_LEVEL, left, parts: ENDS.map((end) => end / ALL_HEALTH), now: [{ element: this.stop?.element ?? this.he.element, style: this.stop ? "magic" : this.he.style }] };
  }

  protected more(): Partial<BossScene> {
    const echo = this.past[0];
    return {
      faces: this.faces,
      quiet: [this.he.id],
      hour: {
        part: this.part,
        form: this.form,
        shots: this.shots.map(({ id, x, y, a, mine, element, style, v }) => ({ id, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, a, mine, element, ...(style ? { style } : {}), v })),
        ...(this.stop ? { stop: this.stop } : {}),
        ...(this.backUntil !== null ? { back: { until: this.backUntil } } : {}),
        ...(this.hasEcho && echo ? { echo: { x: echo.x, y: echo.y, faces: echo.faces } } : {}),
        ...(this.part === 2 ? { midnight: { angle: this.hand } } : {}),
        ...(this.bell ? { bell: { strokes: this.strokes, of: BELL_STROKES, at: this.bell.from + BELL_STROKES * BELL_STROKE_MS } } : {}),
        ...(this.pool ? { thaw: { x: this.pool.x, y: this.pool.y, r: Math.round(this.pool.r) } } : {}),
        ...(this.hits.length > 0 && this.now - this.hits.at(-1)! < VOLLEY_MS ? { volley: { hits: this.hits.length, at: this.hits.at(-1)! } } : {}),
      },
    };
  }
}

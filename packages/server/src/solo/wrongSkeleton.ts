import {
  APART_MS,
  ARENA_MIDDLE,
  BONES,
  BONE_SPOTS,
  SKELETON_SCALE,
  WHEEL_TURN,
  WRONG_SPOTS,
  arenaDepth,
  insideArena,
  scaledDamage,
  skeletonDamage,
  skeletonHealth,
  skeletonLevel,
  type BoneKind,
  type BossBar,
  type BossScene,
  type Element,
} from "@prymoris/shared";
import type { Ball, SoloChoice } from "../ball";
import { SKELETON_DROPS } from "../bossDrops";
import type { QuestWorld } from "../quests";
import { Script, type Step } from "./script";
import { SKELETONS } from "./skeletons";
import { SoloFight, angleTo, distance, spot, turnTo, type Point } from "./soloFight";

/**
 * The Wrong Skeleton (see Solo bosses in docs/DESIGN.md): four bones, each a ball with its own health and its own attack.
 * With two of them broken it falls apart, and gets up with its bones in the wrong places. At last only its skull is left,
 * in a ring of all the bones.
 */

/** The parts of the health: of every bone, and of the last skull. */
export const BONE_PART = 0.17;
export const SKULL_PART = 0.15;
/** A bone that comes back has this part of its health. */
const BACK_PART = 0.5;
const DAZED_MS = 1500;
const WALK = 85;
/** The pause between two attacks, for each of the skeletons (ms). */
const PAUSES = [900, 900, 350, 250, 900] as const;
const RING_BONES = 8;
const RING_REACH = [104, 138] as const;
const ROCK = 20;
const THORN_MS = 6000;
const POISON_MS = 7000;

type Attack = Generator<Step>;
/** Head, front, hind and tail. */
type Socket = 0 | 1 | 2 | 3;
const HEAD = 0;
const FRONT = 1;
const HIND = 2;
const TAIL = 3;

/** What a splinter of bone does (see the stings of SoloFight), for each skeleton: less in the fights that take long. */
const STING_DAMAGE = [14, 9, 12, 14, 6];

export class WrongSkeleton extends SoloFight {
  readonly level: number;
  private kinds: readonly BoneKind[];
  private skeleton: number;
  private health: number;
  /** The balls of the bones that are whole. */
  private bones: (Ball | null)[] = [null, null, null, null];
  /** The middle of the skeleton. */
  private mid = { ...spot(530, 215), radius: 40 };
  private faces = Math.PI;
  private part: 0 | 1 | 2 | 3 = 0;
  private since = 0;
  private script: Script | null = null;
  /** The tail of the Crawler fights on its own. */
  private second: Script | null = null;
  private turnNumber = 0;
  /** Skulls that follow the player, and the bones of the ring. */
  private skulls: { ball: Ball; until: number }[] = [];
  private ringBones: { ball: Ball; kind: BoneKind; angle: number; out: boolean; flies: boolean }[] = [];
  private poison: (Point & { until: number })[] = [];
  private thorns: (Point & { until: number })[] = [];
  private rocks: Point[] = [];
  private poisonMs = 0;
  private dropMs = 0;
  private bumpMs = 0;
  private white = false;
  private dazed = false;
  private leaps = false;
  private headAt: Point | null = null;

  constructor(world: QuestWorld, playerId: string, choice: Extract<SoloChoice, { boss: "bones" }>) {
    super(world, playerId, "bones");
    this.skeleton = choice.skeleton;
    this.kinds = SKELETONS[choice.skeleton].bones;
    this.level = skeletonLevel(choice.levels);
    this.health = skeletonHealth(this.level);
  }

  prepare(): void {
    for (const socket of [0, 1, 2, 3] as Socket[]) this.addBone(socket, 1);
    this.arrange();
  }

  private addBone(socket: Socket, part: number): void {
    const { element, style } = BONES[this.kinds[socket]];
    const ball = this.bone(element, style, socket === HEAD ? 25 : 23, this.health * BONE_PART);
    ball.health = ball.maxHealth * part;
    this.bones[socket] = ball;
  }

  private bone(element: Element, style: Ball["style"], radius: number, health: number, at: Point = this.mid): Ball {
    return this.body("Bone", at, radius, element, style, this.level, Math.max(1, Math.round(health)));
  }

  /** Every bone goes to its place in the skeleton. */
  private arrange(): void {
    const spots = this.part === 2 ? WRONG_SPOTS[this.skeleton] : BONE_SPOTS;
    const [cos, sin] = [Math.cos(this.faces) * SKELETON_SCALE, Math.sin(this.faces) * SKELETON_SCALE];
    this.bones.forEach((ball, socket) => {
      if (!ball) return;
      const [x, y] = spots[socket];
      Object.assign(ball, socket === HEAD && this.headAt ? { x: this.headAt.x, y: this.headAt.y } : { x: this.mid.x + x * cos - y * sin, y: this.mid.y + x * sin + y * cos });
    });
  }

  private has(socket: Socket): boolean {
    return this.bones[socket] !== null;
  }
  private get broken(): number {
    return this.bones.filter((b) => !b).length;
  }
  private get wheel(): boolean {
    return this.part === 2 && this.skeleton === 4;
  }

  defeated(npc: Ball): void {
    this.skulls = this.skulls.filter((s) => s.ball.id !== npc.id);
    this.ringBones = this.ringBones.filter((r) => r.ball.id !== npc.id);
    const socket = this.bones.findIndex((b) => b?.id === npc.id);
    if (socket < 0) return;
    this.bones[socket] = null;
    if (this.part === 3) return this.end();
    this.headAt = socket === HEAD ? null : this.headAt;
    if (this.part === 0 && this.broken >= 2) this.fallApart();
    else if (this.part === 2 && this.broken === 4) this.lastSkull();
  }

  protected get drop() {
    return SKELETON_DROPS[this.skeleton];
  }
  protected get loserName() {
    return SKELETONS[this.skeleton].name;
  }

  private end(): void {
    for (const { ball } of [...this.skulls, ...this.ringBones]) this.world.remove(ball.id);
    this.skulls = [];
    this.ringBones = [];
    this.win(`${SKELETONS[this.skeleton].name} is a heap of bones again.`);
  }

  private calm(): void {
    this.marks = [];
    this.white = this.dazed = this.leaps = false;
    this.headAt = null;
    this.script = this.second = null;
    this.turnNumber = 0;
    this.since = this.now;
  }

  private fallApart(): void {
    this.calm();
    this.part = 1;
    for (const ball of this.bones) if (ball) ball.ward!.untouchable = true;
  }

  private getUp(): void {
    this.part = 2;
    this.since = this.now;
    for (const socket of [0, 1, 2, 3] as Socket[]) {
      const ball = this.bones[socket];
      if (ball) delete ball.ward!.untouchable;
      else this.addBone(socket, BACK_PART);
    }
  }

  private lastSkull(): void {
    this.calm();
    this.part = 3;
    const { element, style } = BONES[this.kinds[HEAD]];
    this.bones[HEAD] = this.bone(element, style, 30, this.health * SKULL_PART);
    for (let i = 0; i < RING_BONES; i++) {
      const kind = this.kinds[i % 4];
      const made = BONES[kind];
      this.ringBones.push({ ball: this.bone(made.element, made.style, 13, this.health * 0.012), kind, angle: (i / RING_BONES) * Math.PI * 2, out: false, flies: false });
    }
  }

  protected fight(dtMs: number, player: Ball): void {
    if (this.part === 1) {
      if (this.now - this.since >= APART_MS) this.getUp();
      return;
    }
    if (!this.script?.tick(dtMs)) this.script = new Script(this.part === 3 ? this.storm() : this.next());
    if (this.second && !this.second.tick(dtMs)) this.second = null;
    if (this.part === 3) this.spin(dtMs);
    else if (this.wheel) this.faces += (WHEEL_TURN * dtMs) / 1000;
    this.onGround(player, dtMs);
    this.follow(player, dtMs);
    this.arrange();
  }

  private strike(damage: number, element: Element) {
    return { damage: skeletonDamage(damage, this.level), element };
  }
  /** Nothing flies through a rock. */
  private stopsAtRock = (at: Point) => this.rocks.some((rock) => distance(rock, at) < ROCK);

  /** What lies on the ground: poison, thorns and rocks. */
  private onGround(player: Ball, dtMs: number): void {
    this.poison = this.poison.filter((p) => p.until > this.now);
    this.poisonMs = this.poison.some((p) => distance(p, player) < 24) ? this.poisonMs + dtMs : 0;
    if (this.poisonMs >= 500) {
      this.poisonMs -= 500;
      this.hurt(skeletonDamage(30, this.level), "nature");
    }
    this.thorns = this.thorns.filter((thorn) => {
      if (thorn.until <= this.now) return false;
      if (distance(thorn, player) > 15) return true;
      this.hurt(skeletonDamage(80, this.level), "ice");
      return false;
    });
    this.rocks = this.rocks.filter((rock) => distance(rock, this.mid) > 60);
    // Eight legs leave poison wherever they go.
    this.dropMs += dtMs;
    if (this.kinds[HIND] === "many" && this.has(HIND) && this.dropMs >= 1100 && this.part !== 3) {
      this.dropMs = 0;
      this.poison.push({ x: this.mid.x, y: this.mid.y, until: this.now + POISON_MS });
    }
  }

  private follow(player: Ball, dtMs: number): void {
    for (const skull of [...this.skulls]) {
      const { ball } = skull;
      const a = angleTo(ball, player);
      ball.x += (Math.cos(a) * 118 * dtMs) / 1000;
      ball.y += (Math.sin(a) * 118 * dtMs) / 1000;
      const hit = distance(ball, player) < ball.radius + player.radius * 0.6;
      if (hit) this.hurt(skeletonDamage(220, this.level), "ice");
      if (!hit && this.now < skull.until && !this.stopsAtRock(ball)) continue;
      this.world.remove(ball.id);
      this.skulls = this.skulls.filter((s) => s !== skull);
    }
  }

  private at(): Point {
    return this.player() ?? this.mid;
  }
  private get toPlayer(): number {
    return angleTo(this.mid, this.at());
  }

  /** Turns to the player and walks, until it is this far away or the time is over. */
  private *come(near: number, ms: number): Attack {
    const speed = WALK * (this.kinds[HIND] === "hooves" && this.has(HIND) ? 1.2 : 1) * (this.has(HIND) ? 1 : 0.7);
    const go = this.steps(this.mid, () => {
      const a = angleTo(this.at(), this.mid);
      const side = this.kinds[HIND] === "many" ? 0.7 : 0; // sideways
      return { x: this.at().x + Math.cos(a + side) * near, y: this.at().y + Math.sin(a + side) * near };
    }, speed, 6);
    let left = ms;
    yield (dtMs) => {
      left -= dtMs;
      this.look(this.toPlayer, dtMs, 2.6);
      go(dtMs);
      return left <= 0;
    };
  }

  /** The same as walk, but it goes on beside something else. */
  private steps(...how: Parameters<WrongSkeleton["walk"]>): (dtMs: number) => boolean {
    return this.walk(...how) as (dtMs: number) => boolean;
  }

  private look(to: number, dtMs: number, speed: number): void {
    if (this.wheel) return;
    const most = (speed * dtMs) / 1000;
    this.faces += Math.max(-most, Math.min(most, turnTo(this.faces, to)));
  }
  /** Turns this way before an attack shows. */
  private *face(to: () => number): Attack {
    let left = 500;
    yield (dtMs) => {
      left -= dtMs;
      this.look(to(), dtMs, 7);
      return left <= 0 || Math.abs(turnTo(this.faces, to())) < 0.05;
    };
  }

  /** The next attack: the bones in turns, and after every round the one of its name. */
  private *next(): Attack {
    const wrong = this.part === 2;
    yield* this.come(this.kinds[FRONT] === "wings" ? 130 : 95, PAUSES[this.skeleton] * (wrong ? 0.8 : 1) + 200 * (3 - Math.min(3, this.broken)));
    const round = this.turnNumber++;
    if (wrong) return yield* this.wrongAttack(round);
    const able = ([0, 1, 2, 3] as Socket[]).filter((s) => this.has(s));
    const turn = round % (able.length + 1);
    if (turn === able.length) yield* this.signature();
    else yield* this.attackOf(able[turn]);
  }

  private *attackOf(socket: Socket): Attack {
    const kind = this.kinds[socket];
    const attacks: Record<BoneKind, () => Attack> = {
      ram: () => this.charge(1200, DAZED_MS),
      jaw: () => this.snap(),
      beak: () => this.splinters(),
      crown: () => this.coldHeads(),
      hooves: () => (socket === HIND ? this.backKick() : this.stomp()),
      claws: () => this.swipes(),
      wings: () => this.feathers(),
      arms: () => this.rock(),
      spring: () => this.leap(),
      many: () => this.scuttle(),
      club: () => this.sweep(Math.PI),
      thorn: () => this.thornFan(),
      worm: () => this.below(3),
    };
    yield* attacks[kind]();
  }

  private *signature(): Attack {
    if (this.skeleton === 0) {
      for (let i = 0; i < 3; i++) yield* this.charge(i === 0 ? 1100 : 800, i === 2 ? DAZED_MS : 0);
    } else if (this.skeleton === 1) yield* this.breath();
    else if (this.skeleton === 2) yield* this.decree();
    else if (this.skeleton === 3) yield* this.around();
    else yield* this.whiteout();
  }

  private *charge(warnMs: number, dazedMs: number, back = false): Attack {
    yield* this.face(() => this.toPlayer + (back ? Math.PI : 0));
    const a = this.toPlayer;
    if (!this.wheel) this.faces = a + (back ? Math.PI : 0);
    const far = this.toEdge(this.mid, a, 48);
    this.warn({ shape: "lane", x: this.mid.x, y: this.mid.y, a, l: far + 60, w: 42 }, warnMs, null);
    yield warnMs;
    yield this.rush(this.mid, a, far, 720, 42, this.strike(350, "earth"));
    if (dazedMs === 0) return yield 250;
    this.dazed = true;
    yield dazedMs;
    this.dazed = false;
  }

  private *snap(): Attack {
    yield* this.come(120, 500);
    yield* this.face(() => this.toPlayer);
    this.warn({ shape: "lane", x: this.mid.x, y: this.mid.y, a: this.faces, l: 235, w: 34 }, 700, this.strike(300, "nature"));
    yield 600;
    yield this.rush(this.mid, this.faces, 110, 1100, 0, null);
    yield 700;
  }

  private *splinters(): Attack {
    yield* this.face(() => this.toPlayer);
    const a = this.toPlayer;
    this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: 260, a, half: 0.66 }, 650, null);
    yield 650;
    for (let i = -3; i <= 3; i++) {
      this.shoot(this.mouth(a), a + i * 0.2, 330, 6, "splinter", this.strike(90, "ice"), 900, this.stopsAtRock);
      yield 130;
    }
  }
  private mouth(a: number): Point {
    return { x: this.mid.x + Math.cos(a) * 95, y: this.mid.y + Math.sin(a) * 95 };
  }

  private *coldHeads(): Attack {
    yield* this.face(() => this.toPlayer);
    for (let i = -1; i <= 1; i++) {
      const a = this.toPlayer + i * 0.9;
      const ball = this.bone("ice", "magic", 14, this.health * 0.012, insideArena(this.boss, this.mid.x + Math.cos(a) * 85, this.mid.y + Math.sin(a) * 85, 14));
      this.skulls.push({ ball, until: this.now + 6500 });
      yield 350;
    }
    yield 900;
  }

  private *stomp(): Attack {
    this.warn({ shape: "disc", x: this.mid.x, y: this.mid.y, r: 140 }, 950, this.strike(250, "earth"), "stomp");
    yield 1250;
  }

  private *swipes(): Attack {
    yield* this.come(80, 400);
    for (const [aside, half, ms] of [[-0.55, 0.6, 600], [0.55, 0.6, 450], [0, 1, 700]] as const) {
      if (aside === 0) yield this.walk(this.mid, () => this.at(), 260, 60, 280);
      yield* this.face(() => this.toPlayer);
      this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: aside === 0 ? 145 : 125, a: this.toPlayer + aside, half }, ms, this.strike(180, "nature"), "claw");
      yield ms + 60;
    }
    yield 500;
  }

  private *feathers(): Attack {
    const a = this.toPlayer;
    yield this.rush(this.mid, a + Math.PI, 200, 620, 0, null);
    yield* this.face(() => this.toPlayer);
    for (let volley = 0; volley < (this.part === 2 ? 2 : 1); volley++) {
      const to = this.toPlayer;
      this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: 240, a: to, half: 0.85 }, 600, null);
      yield 600;
      for (let i = 0; i < 10; i++) this.shoot(this.mid, to + (i - 4.5) * 0.18, 340, 6, "feather", this.strike(120, "ice"), 900, this.stopsAtRock);
      yield 350;
    }
    yield 1100; // the wings hang low
  }

  private *rock(): Attack {
    yield* this.face(() => this.toPlayer);
    const player = this.player();
    const before = { ...this.at() };
    yield 200;
    const now = this.at();
    // Where the player will be when it lands.
    const goal = insideArena(this.boss, now.x + (player ? (now.x - before.x) * 3 : 0), now.y + (player ? (now.y - before.y) * 3 : 0), 24);
    this.warn({ shape: "disc", ...goal, r: 46 }, 900, {
      ...this.strike(300, "earth"),
      landed: () => {
        if (distance(goal, this.mid) > 70) this.rocks = [...this.rocks, goal].slice(-4);
      },
    }, "rock");
    yield 1300;
  }

  private *backKick(): Attack {
    const behind = Math.abs(turnTo(this.faces, this.toPlayer)) > 1.6;
    if (!behind && distance(this.mid, this.at()) < 150) yield* this.face(() => this.toPlayer + Math.PI); // it turns its back
    this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: 150, a: this.faces + Math.PI, half: 0.7 }, 750, this.strike(250, "earth"));
    yield 1100;
  }

  private *leap(): Attack {
    const goal = insideArena(this.boss, this.at().x, this.at().y, 40);
    const from = { x: this.mid.x, y: this.mid.y };
    this.warn({ shape: "disc", ...goal, r: 66 }, 950, this.strike(300, "nature"), "stomp");
    yield 350;
    this.leaps = true;
    let gone = 0;
    yield (dtMs) => {
      gone = Math.min(1, gone + dtMs / 600);
      this.put(this.mid, from.x + (goal.x - from.x) * gone, from.y + (goal.y - from.y) * gone);
      return gone >= 1;
    };
    this.leaps = false;
    yield 800;
  }

  private *scuttle(): Attack {
    const way = this.pick([-1, 1]);
    let a = angleTo(this.at(), this.mid);
    let left = 1800;
    yield (dtMs) => {
      left -= dtMs;
      a += (way * 1.2 * dtMs) / 1000;
      const at = this.at();
      const goal = { x: at.x + Math.cos(a) * 130, y: at.y + Math.sin(a) * 130 };
      const away = distance(this.mid, goal);
      const step = Math.min(away, (190 * dtMs) / 1000);
      if (away > 0) this.put(this.mid, this.mid.x + ((goal.x - this.mid.x) / away) * step, this.mid.y + ((goal.y - this.mid.y) / away) * step);
      this.look(this.toPlayer, dtMs, 4);
      return left <= 0;
    };
  }

  /** The club: half a circle on this side of the skeleton. */
  private *sweep(side: number, reach = 165): Attack {
    if (distance(this.mid, this.at()) < reach) yield* this.face(() => this.toPlayer + side);
    this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: reach, a: this.faces + side, half: Math.PI / 2 }, 900, this.strike(280, "earth"), "sweep");
    yield 1350;
  }

  private *thornFan(): Attack {
    yield* this.face(() => this.toPlayer + Math.PI);
    const a = this.toPlayer;
    this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: 280, a, half: 0.5 }, 650, null);
    yield 650;
    this.flingThorns(this.mid, [-2, -1, 0, 1, 2].map((i) => a + i * 0.23), this.random(230, 330));
    yield 900;
  }
  private flingThorns(from: Point, angles: readonly number[], reach: number): void {
    for (const a of angles) {
      const far = Math.min(reach, this.toEdge(from, a, 12));
      this.shoot(from, a, 400, 6, "thorn", this.strike(120, "ice"), far, this.stopsAtRock);
      this.thorns.push({ x: from.x + Math.cos(a) * far, y: from.y + Math.sin(a) * far, until: this.now + (far / 400) * 1000 + THORN_MS });
    }
  }

  private *below(times: number): Attack {
    for (let i = 0; i < times; i++) {
      const { x, y } = this.at();
      this.warn({ shape: "disc", x, y, r: 46 }, 900, this.strike(260, "nature"), "worm");
      yield 750;
    }
    yield 500;
  }

  /** A cone of splinters that turns with the player: run around it. */
  private *breath(): Attack {
    yield* this.face(() => this.toPlayer);
    let a = this.toPlayer;
    this.warn({ shape: "fan", x: this.mid.x, y: this.mid.y, r: 300, a, half: 0.36 }, 800, null);
    yield 800;
    for (let ms = 0; ms < 3000; ms += 150) {
      const off = turnTo(a, this.toPlayer);
      a += Math.max(-0.1, Math.min(0.1, off));
      this.faces = a;
      this.shoot(this.mouth(a), a + this.random(-0.3, 0.3), 330, 6, "splinter", this.strike(60, "ice"), 420, this.stopsAtRock);
      yield 150;
    }
    yield 900;
  }

  private *decree(): Attack {
    const blow = this.strike(260, "ice");
    for (let i = 0; i < 3; i++) {
      const a = this.random(0, Math.PI * 2);
      const at = insideArena(this.boss, this.at().x + Math.cos(a) * 110, this.at().y + Math.sin(a) * 110, 30);
      this.warn({ shape: "disc", ...at, r: 72 }, 1100 + i * 150, blow, "decree");
    }
    this.warn({ shape: "disc", x: this.at().x, y: this.at().y, r: 72 }, 1900, blow, "decree");
    yield 2300;
  }

  /** Around the player, closer and closer, and then the jaw. */
  private *around(): Attack {
    let a = angleTo(this.at(), this.mid);
    let left = 2600;
    yield (dtMs) => {
      left -= dtMs;
      a += (2.2 * dtMs) / 1000;
      const far = 100 + (left / 2600) * 110;
      const goal = { x: this.at().x + Math.cos(a) * far, y: this.at().y + Math.sin(a) * far };
      const away = distance(this.mid, goal);
      const step = Math.min(away, (300 * dtMs) / 1000);
      if (away > 0) this.put(this.mid, this.mid.x + ((goal.x - this.mid.x) / away) * step, this.mid.y + ((goal.y - this.mid.y) / away) * step);
      this.look(this.toPlayer, dtMs, 6);
      return left <= 0;
    };
    if (this.has(HEAD)) yield* this.snap();
  }

  private *whiteout(): Attack {
    this.white = true;
    yield 400;
    for (let i = 0; i < 2; i++) {
      const goal = spot(this.random(160, 560), this.random(120, 340));
      yield this.walk(this.mid, () => goal, 330, 8, 1200);
      yield* this.splinters();
    }
    this.white = false;
    yield 600;
  }

  // The wrong way.

  private *wrongAttack(round: number): Attack {
    if (this.skeleton === 4) return yield* this.roll();
    // What it can still do, with the bone that does it.
    const lists: readonly (readonly [Socket, () => Attack])[][] = [
      [[TAIL, () => this.sweep(0, 185)], [HEAD, () => this.charge(1000, DAZED_MS, true)], [FRONT, () => this.stomp()], [TAIL, () => this.sweep(0, 185)], [HIND, () => this.stomp()]],
      [[TAIL, () => this.lash()], [FRONT, () => this.feathers()], [HIND, () => this.leap()], [TAIL, () => this.lash()], [HEAD, () => this.lash()]],
      [[HEAD, () => this.throwHead()], [TAIL, () => this.sweep(Math.PI)], [FRONT, () => this.rock()], [HEAD, () => this.throwHead()], [HIND, () => this.stomp()]],
      [[FRONT, () => this.driven()], [HIND, () => this.scuttle()], [HEAD, () => this.below(4)], [TAIL, () => this.below(4)]],
    ];
    const able = lists[this.skeleton].filter(([socket]) => this.has(socket));
    yield* able[round % able.length][1]();
  }

  /** The Rag Dragon: the jaw is at the end of its tail now. The wings blow the player towards it. */
  private *lash(): Attack {
    yield* this.face(() => this.toPlayer + Math.PI);
    const a = this.toPlayer;
    const far = Math.min(250, Math.max(120, distance(this.mid, this.at())));
    const end = insideArena(this.boss, this.mid.x + Math.cos(a) * far, this.mid.y + Math.sin(a) * far, 20);
    this.warn({ shape: "lane", x: this.mid.x, y: this.mid.y, a, l: 250, w: 26 }, 850, this.strike(200, "ice"));
    if (this.has(HEAD)) this.warn({ shape: "disc", ...end, r: 62 }, 1350, this.strike(300, "nature"), "bite");
    let left = 1350;
    yield (dtMs) => {
      left -= dtMs;
      const player = this.player();
      if (player && this.has(FRONT)) {
        const pull = (42 * dtMs) / 1000;
        const to = angleTo(player, this.mid);
        if (distance(player, this.mid) > 90) Object.assign(player, insideArena(this.boss, player.x + Math.cos(to) * pull, player.y + Math.sin(to) * pull, player.radius));
      }
      return left <= 0;
    };
    yield 700;
  }

  /** The Old King throws his own head. It lies there for a moment, and flies back. */
  private *throwHead(): Attack {
    yield* this.face(() => this.toPlayer);
    const goal = insideArena(this.boss, this.at().x, this.at().y, 26);
    const head = this.bones[HEAD]!;
    const from = { x: head.x, y: head.y };
    this.warn({ shape: "disc", ...goal, r: 58 }, 900, this.strike(280, "ice"), "bite");
    yield 500;
    yield* this.flyHead(from, goal, 400);
    if (!this.has(HEAD)) return;
    yield 1500;
    if (!this.has(HEAD)) return;
    const back = angleTo(goal, this.mid);
    this.warn({ shape: "lane", ...goal, a: back, l: distance(goal, this.mid), w: 26 }, 650, this.strike(220, "ice"));
    yield 650;
    yield* this.flyHead(goal, this.mid, 250);
    this.headAt = null;
    yield 400;
  }
  private *flyHead(from: Point, to: Point, ms: number): Attack {
    let part = 0;
    yield (dtMs) => {
      part = Math.min(1, part + dtMs / ms);
      if (!this.has(HEAD)) return true;
      this.headAt = { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
      return part >= 1;
    };
  }

  /** The Crawler: its claws drive the player to where the jaw comes out of the ground. */
  private *driven(): Attack {
    if (this.has(HEAD) || this.has(TAIL)) {
      this.second = new Script(this.below(3));
    }
    yield* this.swipes();
  }

  /** The Winter Bird has no front any more: it rolls, and bounces off the edge. */
  private *roll(): Attack {
    let a = this.toPlayer + this.random(-0.3, 0.3);
    this.warn({ shape: "lane", x: this.mid.x, y: this.mid.y, a, l: this.toEdge(this.mid, a, 60) + 40, w: 62 }, 900, null);
    yield 900;
    let left = 5200;
    let thornMs = 0;
    yield (dtMs) => {
      left -= dtMs;
      thornMs += dtMs;
      this.bumpMs = Math.max(0, this.bumpMs - dtMs);
      const step = (260 * dtMs) / 1000;
      const next = { x: this.mid.x + Math.cos(a) * step, y: this.mid.y + Math.sin(a) * step };
      if (arenaDepth(this.boss, next.x, next.y) > 0.76) {
        // It bounces towards the side the player is on.
        const inside = angleTo(next, ARENA_MIDDLE);
        a = inside + Math.max(-0.9, Math.min(0.9, turnTo(inside, angleTo(next, this.at()))));
        this.put(this.mid, this.mid.x + Math.cos(inside) * 4, this.mid.y + Math.sin(inside) * 4);
      } else this.put(this.mid, next.x, next.y);
      const player = this.player();
      if (player && this.bumpMs === 0 && distance(player, this.mid) < 66) {
        this.bumpMs = 1200;
        this.hurt(skeletonDamage(160, this.level), "earth");
      }
      if (thornMs >= 1150 && (this.has(TAIL) || this.has(FRONT))) {
        thornMs = 0;
        this.flingThorns(this.mid, [0, 1, 2].map((i) => this.faces + (i * Math.PI * 2) / 3), 210);
      }
      return left <= 0;
    };
    this.dazed = true;
    yield 2300;
    this.dazed = false;
    if (this.has(HEAD)) yield* this.splinters();
  }

  // The last skull.

  private spin(dtMs: number): void {
    const t = (this.now - this.since) / 1000;
    const a = t * 0.9;
    const goal = { x: ARENA_MIDDLE.x + Math.sin(a) * 150, y: ARENA_MIDDLE.y + Math.sin(a * 1.7) * 60 };
    const away = distance(this.mid, goal);
    const step = Math.min(away, (140 * dtMs) / 1000);
    if (away > 0) this.put(this.mid, this.mid.x + ((goal.x - this.mid.x) / away) * step, this.mid.y + ((goal.y - this.mid.y) / away) * step);
    this.look(this.toPlayer, dtMs, 4);
    this.headAt = { x: this.mid.x, y: this.mid.y };
    this.ringBones.forEach((r, i) => {
      if (r.out) return;
      const angle = r.angle + t * 1.3;
      const far = RING_REACH[i % 2];
      Object.assign(r.ball, { x: this.mid.x + Math.cos(angle) * far, y: this.mid.y + Math.sin(angle) * far * 0.86 });
    });
  }

  /** The bones of the ring fly at the player, one by one, and go back to their place. */
  private *storm(): Attack {
    yield 350;
    const ready = this.ringBones.filter((r) => !r.out);
    if (ready.length === 0) {
      yield* this.splinters();
      return;
    }
    // The one that is closest to the player.
    const player = this.at();
    const r = ready.reduce((a, b) => (distance(a.ball, player) <= distance(b.ball, player) ? a : b));
    r.out = true;
    const from = { x: r.ball.x, y: r.ball.y };
    const a = angleTo(from, player);
    this.warn({ shape: "lane", ...from, a, l: 330, w: 13 }, 600, null);
    yield 600;
    if (!this.ringBones.includes(r)) return; // shot down in time
    r.flies = r.ball.ward!.untouchable = true;
    this.shoot(from, a, 560, 12, `bone ${r.kind}`, this.strike(170, BONES[r.kind].element), 330);
    yield 700;
    delete r.ball.ward!.untouchable;
    r.out = r.flies = false;
  }

  protected nextSting() {
    // Not while it falls apart.
    return this.part === 1 ? null : { from: this.mid, damage: scaledDamage(STING_DAMAGE[this.skeleton], this.level), element: "earth" as const };
  }

  protected bar(): BossBar {
    const whole = this.bones.reduce((sum, b) => sum + (b?.health ?? 0), 0);
    const skull = this.part === 3 ? 0 : this.health * SKULL_PART;
    // The two that break first come back.
    const back = this.part <= 1 ? this.health * BONE_PART * (this.part === 0 ? 2 : this.broken) * BACK_PART : 0;
    const { name } = SKELETONS[this.skeleton];
    const now = new Map(this.bones.flatMap((b) => (b ? [[`${b.element} ${b.style}`, { element: b.element, style: b.style }] as const] : [])));
    const left = this.stage === "won" || this.stage === "over" ? 0 : (whole + back + skull) / this.health;
    return { name: this.part === 3 ? "The last skull" : this.part === 2 ? `${name}, the wrong way` : name, level: this.level, left, parts: [SKULL_PART, 1 - 2 * BONE_PART], now: [...now.values()] };
  }

  protected more(): Partial<BossScene> {
    const own = [...this.bones, ...this.skulls.map((s) => s.ball), ...this.ringBones.map((r) => r.ball)].flatMap((b) => (b ? [b.id] : []));
    const flat = ({ x, y }: Point) => ({ x, y });
    return {
      faces: this.faces,
      quiet: own,
      bones: {
        skeleton: this.skeleton,
        kinds: this.kinds,
        stage: this.part,
        since: this.since,
        ...flat(this.mid),
        bones: this.bones.map((b) => b?.id ?? null),
        loose: Object.fromEntries([...this.skulls.map((s) => [s.ball.id, "crown"] as const), ...this.ringBones.filter((r) => !r.flies).map((r) => [r.ball.id, r.kind] as const)]),
        poison: this.poison.map(flat),
        thorns: this.thorns.map(flat),
        rocks: this.rocks.map(flat),
        ...(this.white ? { white: true } : {}),
        ...(this.dazed ? { dazed: true } : {}),
        ...(this.leaps ? { leaps: true } : {}),
        ...(this.headAt && this.part === 2 ? { head: flat(this.headAt) } : {}),
      },
    };
  }
}

import {
  ARENA_MAPS,
  ARENA_MIDDLE,
  COMBAT_STYLES,
  ELEMENTS,
  PROJECTILES,
  SOLO_BOSS_NAMES,
  SOLO_PLACES,
  WIRE_POSTS,
  TICK_MS,
  allStyles,
  arenaDepth,
  elementDamageMultiplier,
  midnightDark,
  onWire,
  emptyInventory,
  perElement,
  styleDamageMultiplier,
  tideLevel,
  waterline,
  xpForLevel,
  type BoneBank,
  type BossScene,
  type CombatStyle,
  type Element,
  type SoloBoss,
  type WireBody,
} from "@prymoris/shared";
import type { Ball, SoloChoice } from "../ball";
import { Game } from "../game";
import type { SavedProgress } from "../progress";
import { holdKeys } from "../testKeys";
import { World } from "../world";
import { createSoloFight } from "./fights";
import { covers, turnTo, type Point, type SoloFight } from "./soloFight";

/** Shared setup for the tests of the solo bosses: an arena with one player, and a simple player that plays a fight out. */

/** Random numbers that are the same every time. */
export function seeded(seed: number): () => number {
  let state = (seed * 7919 + 17) % 2147483647;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** The progress of a player with this level in everything, and all spells. */
export function soloProgress(level: number, bones?: BoneBank): SavedProgress {
  return { styleXp: allStyles(perElement(xpForLevel(level))), unlockedSpells: [...ELEMENTS], element: "fire", mapId: "town", position: null, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false, ...(bones ? { bones } : {}) };
}

/** Puts a player of this level next to the place of a solo boss in the whole game. */
export function gameAt(boss: SoloBoss, options: { level?: number; bones?: BoneBank } = {}): Game {
  const game = new Game(seeded(1));
  game.addPlayer("a", "Player a", { progress: soloProgress(options.level ?? 50, options.bones) });
  Object.assign(game.worldOf("a")!.player("a")!, standBy(game, SOLO_PLACES[boss]));
  return game;
}

/** Only the arena, with one player in it: the fight has begun. */
export class SoloArena {
  readonly id = "a";
  readonly world: World;
  readonly battle: SoloFight;
  ms = 0;

  constructor(choice: SoloChoice, options: { level?: number; seed?: number; potions?: number } = {}) {
    let battle!: SoloFight;
    this.world = new World(seeded(options.seed ?? 1), ARENA_MAPS[choice.boss], "town", (questWorld) => [(battle = createSoloFight(questWorld, "a", choice))]);
    this.battle = battle;
    this.world.addPlayer("a", "Player a", { progress: soloProgress(options.level ?? 50) });
    this.player!.inventory!.fill("healthPotion", 0, options.potions ?? 0);
    battle.prepare();
    battle.start();
  }

  get player(): Ball | undefined {
    return this.world.player(this.id);
  }

  get scene(): BossScene {
    return this.battle.scene();
  }

  /** The other balls around the player. */
  get bodies(): Ball[] {
    return (this.world.places() as readonly Ball[]).filter((b) => b.isNpc);
  }

  run(ms: number, each?: () => void): void {
    for (let t = 0; t < ms; t += TICK_MS) {
      each?.();
      this.world.tick(TICK_MS);
      this.ms += TICK_MS;
    }
  }

  /** Goes on, with a player that nothing kills. */
  watch(ms: number, each?: () => void): void {
    this.run(ms, () => {
      if (this.player) this.player.health = this.player.maxHealth;
      each?.();
    });
  }

  fight(element: Element, style: CombatStyle, at: Point | null, move: Point = { x: 0, y: 0 }): void {
    this.world.setElement(this.id, element);
    this.world.setStyle(this.id, style);
    this.world.aim(this.id, at);
    holdKeys(this.world, this.id, { left: move.x < -0.38, right: move.x > 0.38, up: move.y < -0.38, down: move.y > 0.38 });
  }

  /** Plays until somebody has won, or for this long. */
  play(bot: Bot, most = 720_000): { won: boolean; seconds: number; health: number; left: number } {
    let left = 1;
    while (this.player && !this.won && this.ms < most) {
      left = this.scene.bar.left;
      this.run(TICK_MS, bot.act);
    }
    return { won: this.won, seconds: Math.round(this.ms / 1000), health: Math.round(((this.player?.health ?? 0) / (this.player?.maxHealth ?? 1)) * 100), left: Math.round(left * 100) };
  }

  get won(): boolean {
    return this.battle.isWon;
  }
}

/** A place next to this where a player can stand. */
function standBy(game: Game, place: Point & { radius: number }): Point {
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const at = { x: place.x + Math.cos(a) * (place.radius + 14), y: place.y + Math.sin(a) * (place.radius + 14) };
    if (game.worlds.town.isValidPlayerPosition(at.x, at.y)) return at;
  }
  throw new Error("no room");
}

/** The best attack against this ball. */
export function bestAgainst(ball: Pick<Ball, "element" | "style">): { element: Element; style: CombatStyle } {
  const best = <T>(list: readonly T[], worth: (v: T) => number) => [...list].sort((a, b) => worth(b) - worth(a))[0];
  return { element: best(ELEMENTS, (e) => elementDamageMultiplier(e, ball.element)), style: best(COMBAT_STYLES, (s) => styleDamageMultiplier(s, ball.style)) };
}

const DIRECTIONS: Point[] = [{ x: 0, y: 0 }, ...Array.from({ length: 8 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 4), y: Math.sin((i * Math.PI) / 4) }))];

/** The player, at this time; what it sees is this late (ms). */
type Me = Ball & { now: number; late: number };

export interface Plan {
  target: Ball | null;
  element?: Element;
  style?: CombatStyle;
  /** How far it wants to be from the target; nothing: by its style. */
  range?: number;
  /** Extra danger of a place, `ms` from now. */
  danger?: (at: Point, ms: number) => number;
}

/**
 * A player that plays reasonably, not perfectly: it goes on hitting its target with the right combination, and walks out
 * of what it sees coming. It sees everything `reaction` ms late, and drinks its potions when it has less than half of its health.
 */
export class Bot {
  private seen: { at: number; scene: BossScene }[] = [];
  private move: Point = { x: 0, y: 0 };
  private thought = -Infinity;

  constructor(
    private solo: SoloArena,
    private plan: (bodies: Ball[], scene: BossScene, me: Me) => Plan,
    private reaction = 250,
  ) {}

  act = (): void => {
    const { solo } = this;
    const me = solo.player;
    const now = solo.world.time;
    const scene = solo.scene;
    if (!me) return;
    if (me.health < me.maxHealth * 0.45) solo.world.items.drinkPotion(solo.id);
    this.seen.push({ at: now, scene });
    while (this.seen.length > 1 && this.seen[1].at <= now - this.reaction) this.seen.shift();
    const known = this.seen[0].scene;
    const plan = this.plan(solo.bodies, known, { ...me, now, late: now - this.seen[0].at });
    const target = plan.target;
    if (!target) return solo.fight(me.element, me.style, null, this.choose(me, known, now, null, 0, plan));
    const best = bestAgainst(target);
    const style = plan.style ?? best.style;
    const element = plan.element ?? best.element;
    const reach = style === "melee" ? target.radius + 22 : Math.min(180, PROJECTILES[style].range * 0.75);
    if (now - this.thought >= 100) {
      this.thought = now;
      this.move = this.choose(me, known, now, target, plan.range ?? reach, plan);
    }
    solo.fight(element, style, { x: target.x, y: target.y }, this.move);
  };

  /** The direction with the least danger, that keeps it near its distance. */
  private choose(me: Ball, scene: BossScene, now: number, target: Point | null, range: number, plan: Plan): Point {
    let best = { cost: Infinity, dir: DIRECTIONS[0] };
    for (const dir of DIRECTIONS) {
      let cost = 0;
      for (const ms of [100, 250, 450, 700, 1000]) {
        const at = { x: me.x + (dir.x * 190 * (me.footing ?? 1) * ms) / 1000, y: me.y + (dir.y * 190 * (me.footing ?? 1) * ms) / 1000 };
        if (arenaDepth(scene.boss, at.x, at.y) > 0.94) cost += 6;
        cost += danger(scene, at, now, ms) + (plan.danger?.(at, ms) ?? 0);
        if (target) cost += Math.abs(Math.hypot(at.x - target.x, at.y - target.y) - range) / 120;
      }
      cost += Math.hypot(me.x + dir.x * 100 - ARENA_MIDDLE.x, me.y + dir.y * 100 - ARENA_MIDDLE.y) / 900;
      if (cost < best.cost - 0.01) best = { cost, dir };
    }
    return best.dir;
  }
}

/** How a player that dodges plays the fight with the Tide Hermit. */
export function hermitPlan(bodies: Ball[], scene: BossScene, me?: Me): Plan {
  const crab = bodies.find((b) => b.name === SOLO_BOSS_NAMES.hermit) ?? null;
  if (!crab) return { target: null };
  const { wears, under } = scene.hermit!;
  const house = bodies.filter((b) => b.name === "Empty House").sort((a, b) => Math.hypot(a.x - crab.x, a.y - crab.y) - Math.hypot(b.x - crab.x, b.y - crab.y))[0];
  const target = wears ? house : crab;
  // It goes around to the side of the claws, and stays out of the powder.
  const faces = scene.faces ?? 0;
  const front = (at: Point) => (wears && scene.hermit!.guards && Math.abs(turnTo(faces, Math.atan2(at.y - crab.y, at.x - crab.x))) < 1.1 ? 1 : 0);
  // The water is no way out.
  const wet = (at: Point, ms: number) => (me && at.y + me.radius > waterline(at.x, tideLevel(scene.hermit!.tide, me.now + ms)) ? 4 : 0);
  return { target: target ?? null, ...(under ? { range: 150 } : {}), danger: (at, ms) => wet(at, ms) + front(at) + (wears === "cannon" && Math.hypot(at.x - crab.x, at.y - crab.y) < 122 ? 5 : 0) };
}

/** How a player that dodges plays the fight with the Wrong Skeleton: always at the weakest bone, and not into what lies on the ground. */
export function bonesPlan(bodies: Ball[], scene: BossScene, me: Ball): Plan {
  const { bones, loose, poison, thorns, white, skeleton, stage, dazed } = scene.bones!;
  // The Winter Bird that rolls: out of its way until it lies dazed.
  const rolls = skeleton === 4 && stage === 2 && !dazed;
  const near = (b: Ball) => Math.hypot(b.x - me.x, b.y - me.y);
  const skull = bodies.find((b) => loose[b.id] === "crown" && scene.bones!.stage !== 3 && near(b) < 130);
  const whole = bodies.filter((b) => bones.includes(b.id) && !b.ward?.untouchable);
  const target = skull ?? whole.sort((a, b) => a.health + near(a) * 2 - b.health - near(b) * 2)[0] ?? null;
  const lies = (at: Point) => [...poison, ...thorns].some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 26);
  const close = (at: Point) => bodies.some((b) => (loose[b.id] === "crown" ? Math.hypot(b.x - at.x, b.y - at.y) < 50 : false));
  const wheel = (at: Point) => rolls && Math.hypot(at.x - scene.bones!.x, at.y - scene.bones!.y) < 115;
  return { target, ...(white || rolls ? { range: 170 } : {}), danger: (at) => (lies(at) ? 6 : 0) + (close(at) ? 6 : 0) + (wheel(at) ? 9 : 0) };
}

/** A web that lets the player get everywhere, and leaves no big open place: the posts in the order they are hit. */
export const GOOD_WEB = [0, 9, 6, 8, 2, 5, 7, 1, 4, 3];

/** Hits this post with a shot of the player. */
export function hitWirePost(solo: SoloArena, i: number): void {
  const post = solo.bodies.find((b) => b.name === "Wire Post" && b.x === WIRE_POSTS[i].x && b.y === WIRE_POSTS[i].y)!;
  if (!post.ward!.untouchable) post.ward!.factor({ element: "earth", style: "ranged", from: post, firedAt: 0 });
}

/** Lays the first web of the Living Wire, and wakes it. */
export function wakeWire(solo: SoloArena): void {
  for (const i of GOOD_WEB.slice(0, 4)) hitWirePost(solo, i);
  const ball = solo.bodies.find((b) => solo.scene.wire!.bodies[b.id] === "ball")!;
  while (solo.scene.wire!.asleep) ball.ward!.factor({ element: "earth", style: "ranged", from: ball, firedAt: 0 });
}

/** How a player plays the fight with the Living Wire: it lays a good web, stays off the wires, and takes the bodies in turns. */
export function wirePlan(bodies: Ball[], scene: BossScene, me: Me): Plan {
  const { building, wires, gaps, angry, spear, short, bodies: kinds, orbs } = scene.wire!;
  const of = (kind: WireBody) => bodies.find((b) => kinds[b.id] === kind);
  const all = (["ball", "spear", "plasma"] as const).flatMap((kind) => of(kind) ?? []);
  const danger = (at: Point, ms: number) => {
    const far = gaps.far + ((me.now + ms - gaps.at) * gaps.speed) / 1000;
    let sum = wires.some((wire, i) => onWire(wire, i, far, gaps.width - 14, at, 18)) ? 10 : 0;
    if (orbs.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < 42)) sum += 5;
    if (short) for (const [i, a] of all.entries()) if (nearLine(a, all[(i + 1) % all.length], at) < 26) sum += 9;
    return sum;
  };
  if (building) {
    const next = building.from === null ? GOOD_WEB[0] : GOOD_WEB[(GOOD_WEB.indexOf(building.from) + 1) % GOOD_WEB.length];
    const post = bodies.find((b) => b.name === "Wire Post" && Math.hypot(b.x - WIRE_POSTS[next].x, b.y - WIRE_POSTS[next].y) < 2);
    return { target: post ?? null, style: "ranged", danger };
  }
  const [ball, lance, plasma] = [of("ball"), of("spear"), of("plasma")];
  const target = lance && (spear?.stuck || angry.includes(lance.id)) ? lance : plasma && (angry.includes(plasma.id) || !ball) ? plasma : ball;
  const close = target === plasma && plasma && Math.hypot(plasma.x - me.x, plasma.y - me.y) < 75;
  return { target: target ?? null, ...(target === plasma && !close ? { style: "ranged" as const } : {}), danger };
}

/** How a player plays the duel with the Stopped Hour: at him, or at the place where he will be; and out of the way of all that flies or will fly. */
export function hourPlan(bodies: Ball[], scene: BossScene, me: Me): Plan {
  const he = bodies.find((b) => b.name === SOLO_BOSS_NAMES.hour);
  if (!he) return { target: null };
  const { stop, shots, thaw, bell, midnight } = scene.hour!;
  const splinters = shots.filter((s) => !s.mine);
  const danger = (at: Point, ms: number) => {
    let sum = 0;
    for (const s of splinters) {
      // What hangs still flies when the clock ticks.
      const wait = stop ? stop.until - me.now : 0;
      if (wait > 1200) continue;
      const far = (Math.max(0, ms - wait) / 1000) * (stop ? 325 : s.v) + (stop ? 0 : (s.v * me.late) / 1000);
      if (Math.hypot(s.x + Math.cos(s.a) * far - at.x, s.y + Math.sin(s.a) * far - at.y) < 28) sum += 8;
    }
    if (thaw && Math.hypot(thaw.x - at.x, thaw.y - at.y) < 108) sum += 6;
    if (bell && midnight && midnightDark(midnight.angle + 0.26 * ((bell.at - me.now) / 1000), at)) sum += bell.at - me.now < 3500 ? 7 : 2;
    return sum;
  };
  if (!stop) return { target: he, range: he.style === "melee" ? 185 : 200, danger };
  const goal = { ...he, x: stop.x, y: stop.y, element: stop.element, style: "magic" as const };
  return { target: goal, range: 200, danger };
}

function nearLine(a: Point, b: Point, p: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y);
}

/** How dangerous this place is `ms` from now. */
function danger(scene: BossScene, at: Point, now: number, ms: number): number {
  let sum = 0;
  const then = now + ms;
  for (const mark of scene.marks) if (mark.at > now - 50 && mark.at < then + 300 && covers(mark, at, 14)) sum += 12;
  for (const bolt of scene.bolts) {
    const far = ((then - bolt.from) * bolt.v) / 1000;
    if (far > 0 && Math.hypot(bolt.x + Math.cos(bolt.a) * far - at.x, bolt.y + Math.sin(bolt.a) * far - at.y) < bolt.r + 26) sum += 8;
  }
  for (const ring of scene.rings) {
    const far = ((then - ring.from) * ring.v) / 1000;
    const dist = Math.hypot(at.x - ring.x, at.y - ring.y);
    const a = Math.atan2(at.y - ring.y, at.x - ring.x);
    if (far > dist - 60 && far < dist + 25 && !ring.gaps.some((g) => Math.abs(turnTo(g, a)) < ring.half * 0.8)) sum += 9;
  }
  return sum;
}

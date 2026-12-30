import { BREAKER_LOW, BREAKER_SPEED, HERMIT_HOUSES, HERMIT_HOUSE_IDS, TIDE_MOVES_MS, insideArena, tideLevel, waterline, type BossBar, type BossScene, type HermitHouse, type Tide } from "@prymoris/shared";
import type { Ball } from "../ball";
import { Script, type Step } from "./script";
import { SoloFight, angleTo, distance, spot, turnTo, type Point } from "./soloFight";

/**
 * The Tide Hermit (see Solo bosses in docs/DESIGN.md): a hermit crab that fights in what the sea brought in. Its house
 * takes the damage and decides how it fights. When it breaks, the naked crab comes for the player, on its way to the next.
 */

export const HERMIT_LEVEL = 50;
export const HOUSE_HEALTH = 2000;
export const CRAB_HEALTH = 4000;
/** Naked it takes this many times the damage. */
export const NAKED_FACTOR = 2;
/** The part of its health that is left at least while it still has a house to go to. */
const LAST_PART = 0.12;
/** From the front its claws let this part of the damage through. */
export const CLAWS_FACTOR = 0.5;
const CLAWS_HALF = 1.1;
/** The pause between two attacks, by how many houses are broken (ms). */
const PAUSES = [1600, 1300, 1000, 500] as const;
export const TIDE_EVERY_MS = 40_000;
export const TIDE_HIGH_MS = 15_000;
/** How fast a player walks in the water. */
export const WATER_FOOTING = 0.7;
/** The sea that comes up pushes a player ahead of it at most this fast (units per second): faster than the sea itself and than anybody walks. */
const TIDE_PUSH = 320;
const TURN = 1.7;
const POWDER_RANGE = 110;

const PLACES: Record<HermitHouse, Point> = { hull: spot(500, 215), cannon: spot(590, 105), conch: spot(125, 105), whale: spot(365, 82) };
const KNOCK = "earth";

/** What a bubble of brine does (see the stings of SoloFight). */
const STING_DAMAGE = 15;

export class TideHermit extends SoloFight {
  private crab!: Ball;
  private houses = new Map<HermitHouse, Ball>();
  private worn: HermitHouse | null = "hull";
  private broken = 0;
  private faces = Math.PI;
  private script = new Script(this.hull());
  private guards = true;
  private stuck = false;
  private under = false;
  private tide: Tide = { high: false, from: -10_000 };
  private tideMs = 0;
  private waves: { id: number; from: number; low: number; passed: boolean }[] = [];
  private behindMs = 0;
  private powderMs = 0;

  prepare(): void {
    for (const kind of HERMIT_HOUSE_IDS) {
      const { element, style, radius } = HERMIT_HOUSES[kind];
      // Nothing hurts a house that it does not wear: attacks go through it.
      const house = this.body("Empty House", PLACES[kind], radius, element, style, HERMIT_LEVEL, HOUSE_HEALTH);
      house.ward = { untouchable: this.worn !== kind, factor: (hit) => (this.worn === kind && this.fromFront(hit.from) ? CLAWS_FACTOR * this.bonus(hit, house) : undefined) };
      this.houses.set(kind, house);
    }
    this.crab = this.body(this.name, PLACES.hull, 38, "water", "ranged", HERMIT_LEVEL, CRAB_HEALTH);
    this.crab.ward = {
      untouchable: true,
      factor: (hit) => (this.houses.size > 0 && this.crab.health <= CRAB_HEALTH * LAST_PART ? 0 : NAKED_FACTOR * this.bonus(hit, this.crab)),
    };
  }

  private fromFront(from: Point): boolean {
    return this.guards && Math.abs(turnTo(this.faces, angleTo(this.crab, from))) < CLAWS_HALF;
  }

  defeated(npc: Ball): void {
    if (npc.id === this.crab.id) {
      for (const house of this.houses.values()) this.world.remove(house.id);
      this.houses.clear();
      this.win("The Tide Hermit lies still. The sea takes back what it wore.");
      return;
    }
    if (!this.worn || this.houses.get(this.worn)?.id !== npc.id) return;
    this.houses.delete(this.worn);
    this.broken++;
    this.worn = null;
    this.guards = this.stuck = false;
    this.marks = [];
    delete this.crab.ward!.untouchable;
    this.script = new Script(this.naked());
  }

  protected fight(dtMs: number, player: Ball): void {
    this.moveTide(dtMs, player);
    if (!this.script.tick(dtMs)) this.script = new Script(this.worn ? this[this.worn]() : this.naked());
    if (!this.stuck && !this.under) this.turn(player, dtMs);
    this.powder(player, dtMs);
    this.moveWaves(player);
    const house = this.worn && this.houses.get(this.worn);
    if (house) Object.assign(house, { x: this.crab.x, y: this.crab.y });
  }

  private turn(player: Ball, dtMs: number): void {
    const to = turnTo(this.faces, angleTo(this.crab, player));
    const most = ((this.worn ? TURN : TURN * 3) * dtMs) / 1000;
    this.faces += Math.max(-most, Math.min(most, to));
    const close = distance(this.crab, player) < 140;
    this.behindMs = close && Math.abs(to) > 1.5 ? this.behindMs + dtMs : Math.max(0, this.behindMs - dtMs / 2);
  }

  private moveTide(dtMs: number, player: Ball): void {
    this.tideMs += dtMs;
    const always = this.worn === "whale" || this.houses.size === 0;
    const high = always || this.tideMs % TIDE_EVERY_MS >= TIDE_EVERY_MS - TIDE_HIGH_MS;
    if (high !== this.tide.high) this.tide = { high, from: this.now };
    const water = waterline(player.x, tideLevel(this.tide, this.now));
    if (high && this.now - this.tide.from < TIDE_MOVES_MS) this.pushAshore(player, water, dtMs);
    player.footing = player.y > water ? WATER_FOOTING : 1;
  }

  /** The sea that comes up takes the player along, up the beach: nobody stays behind in the water. */
  private pushAshore(player: Ball, water: number, dtMs: number): void {
    const wet = player.y + player.radius - water;
    if (wet <= 0) return;
    Object.assign(player, insideArena(this.boss, player.x, player.y - Math.min(wet, (TIDE_PUSH * dtMs) / 1000), player.radius));
  }

  /** Who stays close to the cannon gets the powder. */
  private powder(player: Ball, dtMs: number): void {
    if (this.worn !== "cannon") return;
    this.powderMs = Math.max(0, this.powderMs - dtMs);
    if (this.powderMs > 0 || distance(this.crab, player) > POWDER_RANGE) return;
    this.powderMs = 1300;
    this.warn({ shape: "disc", x: this.crab.x, y: this.crab.y, r: POWDER_RANGE }, 900, { damage: 400, element: "fire" }, "powder");
  }

  private moveWaves(player: Ball): void {
    const bottom = spot(0, 480).y;
    this.waves = this.waves.filter((wave) => {
      const y = bottom - ((this.now - wave.from) * BREAKER_SPEED) / 1000;
      if (!wave.passed && y <= player.y) {
        wave.passed = true;
        if (Math.abs(player.x - wave.low) > BREAKER_LOW) this.hurt(220, "water");
      }
      return y > spot(0, -20).y;
    });
  }

  private pause(): number {
    return PAUSES[Math.min(this.broken, PAUSES.length - 1)];
  }

  private at(): Point {
    return this.player() ?? this.crab;
  }

  /** Walks towards the player, or away from it, until it is this far. */
  private keep(near: number, speed: number, ms: number): Step {
    return this.walk(this.crab, () => {
      const player = this.at();
      const a = angleTo(player, this.crab);
      return { x: player.x + Math.cos(a) * near, y: player.y + Math.sin(a) * near };
    }, speed, 4, ms);
  }

  /** A ram along a lane that shows first; it looks where it goes. */
  private *ram(wide: number, warnMs: number, stuckMs: number): Generator<Step> {
    const a = angleTo(this.crab, this.at());
    this.faces = a;
    this.stuck = true; // it does not turn any more
    const far = Math.max(140, Math.min(480, this.toEdge(this.crab, a, 40)));
    this.warn({ shape: "lane", x: this.crab.x, y: this.crab.y, a, l: far + 40, w: wide }, warnMs, null);
    yield warnMs;
    yield this.rush(this.crab, a, far, 720, wide, { damage: 350, element: KNOCK });
    this.guards = stuckMs === 0;
    if (stuckMs > 0) yield stuckMs;
    this.guards = true;
    this.stuck = false;
  }

  private *hull(): Generator<Step> {
    yield this.keep(70, 105, this.pause());
    const far = distance(this.crab, this.at());
    if (this.behindMs > 1400) {
      this.behindMs = 0;
      this.warn({ shape: "disc", x: this.crab.x, y: this.crab.y, r: 110 }, 900, { damage: 300, element: KNOCK });
      this.stuck = true;
      this.guards = false;
      yield 1700;
      this.guards = true;
      this.stuck = false;
    } else if (far < 135 && this.world.random() < 0.7) {
      this.warn({ shape: "fan", x: this.crab.x, y: this.crab.y, r: 130, a: this.faces, half: Math.PI / 2 }, 900, { damage: 250, element: "water" });
      yield 1000;
    } else yield* this.ram(45, 1300, 2000);
  }

  private *cannon(): Generator<Step> {
    yield this.keep(260, 90, this.pause());
    if (this.world.random() < 0.4) {
      const a = angleTo(this.crab, this.at());
      this.faces = a;
      this.warn({ shape: "fan", x: this.crab.x, y: this.crab.y, r: 330, a, half: 0.62 }, 700, null);
      yield 700;
      for (let i = -3; i <= 3; i++) this.shoot(this.muzzle(a), a + i * 0.19, 380, 7, "shot", { damage: 120, element: "fire" });
      return;
    }
    for (let i = 0; i < 4; i++) {
      const a = angleTo(this.crab, this.at());
      this.faces = a;
      this.warn({ shape: "lane", x: this.crab.x, y: this.crab.y, a, l: 620, w: 14 }, 600, null);
      yield 600;
      this.shoot(this.muzzle(a), a, 460, 13, "ball", { damage: 300, element: "fire" });
      yield 150;
    }
    // It loads: its claws are at the barrel, not in front.
    this.guards = false;
    yield 2000;
    this.guards = true;
  }

  private muzzle(a: number): Point {
    return { x: this.crab.x + Math.cos(a) * 52, y: this.crab.y + Math.sin(a) * 52 };
  }

  private *conch(): Generator<Step> {
    yield this.keep(200, 80, this.pause());
    if (this.world.random() < 0.4) {
      this.waves.push({ id: this.newId(), from: this.now + 500, low: this.at().x + this.pick([-1, 1]) * this.random(40, 120), passed: false });
      yield 1500;
      return;
    }
    const close = distance(this.crab, this.at()) < 120;
    for (let i = 0; i < (close ? 3 : 2); i++) {
      const gap = angleTo(this.crab, this.at()) + this.pick([-1, 1]) * this.random(0.25, 0.65);
      this.ring(this.crab, 180, [gap], 0.28, "sound", { damage: 200, element: "water" });
      yield close ? 750 : 1300;
    }
    this.guards = false;
    yield 900;
    this.guards = true;
  }

  private *whale(): Generator<Step> {
    yield this.keep(170, 95, this.pause());
    yield* this.ram(58, 1100, 0);
    yield* this.ram(58, 900, 0);
    for (let i = 0; i < 5; i++) {
      const at = this.at();
      const off = i % 2 === 0 ? 0 : 75;
      const a = this.random(0, Math.PI * 2);
      this.warn({ shape: "disc", x: at.x + Math.cos(a) * off, y: at.y + Math.sin(a) * off, r: 54 }, 850, { damage: 200, element: "water" }, "spout");
      yield 330;
    }
    this.guards = false;
    yield 1200;
    this.guards = true;
  }

  /** Without a house it digs and pinches, and then runs for the next one: the nearest, and the whale skull last. */
  private *naked(): Generator<Step> {
    yield 500;
    yield* this.dig();
    yield* this.pinch();
    if (this.houses.size === 0) return;
    yield* this.pinch();
    const others = [...this.houses].filter(([kind]) => kind !== "whale");
    const [next] = (others.length > 0 ? others : [...this.houses]).sort(([, a], [, b]) => distance(a, this.crab) - distance(b, this.crab));
    yield this.walk(this.crab, () => next[1], 200, 4, 2500);
    yield 500;
    this.worn = next[0];
    delete next[1].ward!.untouchable;
    this.guards = true;
    this.crab.ward!.untouchable = true;
    this.powderMs = 1500;
  }

  private *dig(): Generator<Step> {
    this.under = true;
    this.crab.ward!.untouchable = true;
    yield 300;
    yield this.walk(this.crab, () => this.at(), 270, 4, 900);
    this.warn({ shape: "disc", x: this.crab.x, y: this.crab.y, r: 62 }, 900, { damage: 300, element: KNOCK }, "dig");
    yield 900;
    this.under = false;
    delete this.crab.ward!.untouchable;
    this.stuck = true;
    yield 1000;
    this.stuck = false;
  }

  private *pinch(): Generator<Step> {
    yield this.keep(45, 190, 900);
    for (let i = 0; i < 2; i++) {
      this.faces = angleTo(this.crab, this.at());
      this.warn({ shape: "fan", x: this.crab.x, y: this.crab.y, r: 82, a: this.faces, half: 0.6 }, 600, { damage: 180, element: KNOCK });
      this.stuck = true;
      yield 700;
      this.stuck = false;
    }
    yield 500;
  }

  protected nextSting() {
    return { from: this.crab, damage: STING_DAMAGE, element: "water" as const };
  }

  protected bar(): BossBar {
    const houses = [...this.houses.values()].reduce((sum, h) => sum + h.health, 0);
    const all = HERMIT_HOUSE_IDS.length * HOUSE_HEALTH + CRAB_HEALTH;
    const target = (this.worn && this.houses.get(this.worn)) || this.crab;
    const crab = this.stage === "fight" || this.stage === "wait" ? this.crab.health : 0;
    return { name: this.name, level: HERMIT_LEVEL, left: (houses + crab) / all, parts: [], now: [{ element: target.element, style: target.style }] };
  }

  protected more(): Partial<BossScene> {
    const empty = Object.fromEntries([...this.houses].filter(([kind]) => kind !== this.worn).map(([kind, ball]) => [ball.id, kind]));
    return {
      faces: this.faces,
      quiet: [this.crab.id, ...[...this.houses.values()].map((h) => h.id)],
      hermit: {
        tide: this.tide,
        wears: this.worn,
        empty,
        ...(this.under ? { under: true } : {}),
        ...(this.guards && this.worn ? { guards: true } : {}),
        ...(this.stuck ? { stuck: true } : {}),
        waves: this.waves.map(({ id, from, low }) => ({ id, from, low })),
      },
    };
  }
}

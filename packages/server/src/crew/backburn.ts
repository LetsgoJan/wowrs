import { FAN_HALF, FAN_REACH, FIELD_CELL, type BackburnScene, type CrewPoint } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, far, tenth, towards, turn } from "./crewJob";

/** What a piece of the field is; the first three are grass. The letters are in BackburnScene. */
const [YOUNG, DRY, RIPE, FIRE, BURNT, BARE] = [0, 1, 2, 3, 4, 5];
const LETTERS = "ydrfbn";
/** The fire spreads in steps of so long (ms). */
const STEP_MS = 100;
/** How long a piece burns, and how easily fire goes to it in a step, by the grass. */
const BURN_MS = [900, 1400, 1900];
const CATCH = [0.055, 0.12, 0.2];
const HUT = "Hut";
const HUT_RADIUS = 20;
/** Fire this close heats a hut: a hut with heat 1 burns down. */
const HUT_REACH = 62;
const HEAT_PER_PIECE = 0.03;
const COOLING = 0.22;
/** A fan puts out a fire of at most so many pieces. */
const SMALL_FIRE = 5;
const TORCH_REACH = 17;
const HAND_OVER = 48;
/** The field is done with this part of the grass left. */
const LEFT = 0.06;
/** The full pay is for this time (seconds), and halves (or doubles, up to MOST_PAY) every HALF seconds. */
const PAR = 60;
const HALF = 30;
const MOST_PAY = 1.5;
/** From this tempo sparks fly over a path with the wind, with this chance per burning piece in a step for every tempo above it. */
const SPARKS_FROM = 4;
const SPARKS = 0.0005;
const NEXT_FIELD_MS = 4000;
const WIND_WARNING_MS = 8000;

/** The part of the full pay for a field that took so long, with so many huts lost. */
export const backburnPay = (seconds: number, lost: number) => Math.min(MOST_PAY, 2 ** ((PAR - seconds) / HALF)) * 0.5 ** lost;

interface Hut extends CrewPoint {
  heat: number;
  burnt: boolean;
  id: string;
}

/** The Backburn (see Crew jobs in docs/DESIGN.md): one torch and fans burn a field between huts, against the clock. */
export class Backburn extends CrewJob<"backburn"> {
  readonly cols: number;
  readonly rows: number;
  field: Uint8Array;
  huts: Hut[] = [];
  torch: string | null = null;
  wind = 0;
  /** When the first grass was lit (0: not yet). */
  since = 0;
  done: BackburnScene["done"] = null;
  private middles: CrewPoint[];
  private fuel: Uint8Array;
  private burning: Float32Array;
  /** The direction a fan drives this piece in, until when. */
  private driven: { a: number; until: number }[] = [];
  private grass = 0;
  private lighting = false;
  private fans = new Map<string, number>();
  private nextWind: { a: number; at: number } | null = null;
  private windAt = 0;
  private stepMs = 0;

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "backburn", ids);
    this.cols = this.size.width / FIELD_CELL;
    this.rows = this.size.height / FIELD_CELL;
    this.field = new Uint8Array(this.cols * this.rows);
    this.fuel = new Uint8Array(this.field.length);
    this.burning = new Float32Array(this.field.length);
    this.middles = Array.from(this.field, (_, i) => ({ x: ((i % this.cols) + 0.5) * FIELD_CELL, y: (Math.floor(i / this.cols) + 0.5) * FIELD_CELL }));
  }

  override prepare(): void {
    super.prepare();
    this.sow();
  }

  middle(i: number): CrewPoint {
    return this.middles[i];
  }
  isGrass(i: number): boolean {
    return this.field[i] <= RIPE;
  }
  isFire(i: number): boolean {
    return this.field[i] === FIRE;
  }

  override key(id: string, pressed: boolean): void {
    if (id === this.torch) {
      this.lighting = pressed;
      return;
    }
    const crew = this.crew;
    const [me, holder] = [crew.find((p) => p.id === id), crew.find((p) => p.id === this.torch)];
    if (!pressed || !me || (holder && far(me, holder) > HAND_OVER)) return;
    this.torch = id;
    this.lighting = false;
    this.fans.delete(id);
  }

  override aim(id: string, at: CrewPoint | null): void {
    const me = this.crew.find((p) => p.id === id);
    if (!at || !me || id === this.torch) this.fans.delete(id);
    else this.fans.set(id, towards(me, at));
  }

  protected run(dtMs: number, crew: Ball[]): void {
    if (!crew.some((p) => p.id === this.torch)) this.torch = crew[0].id;
    if (this.done) {
      if (this.now - this.done.at > NEXT_FIELD_MS) this.sow();
      return;
    }
    this.blowWind();
    for (this.stepMs += dtMs; this.stepMs >= STEP_MS; this.stepMs -= STEP_MS) this.spread(crew);
    const left = this.field.reduce((n, v) => n + (v <= RIPE ? 1 : 0), 0);
    if (this.since > 0 && left <= this.grass * LEFT && !this.field.includes(FIRE)) this.finish();
  }

  private spread(crew: Ball[]): void {
    const carrier = crew.find((p) => p.id === this.torch);
    if (carrier && this.lighting) this.light(carrier);
    this.blow(crew);
    const caught: number[] = [];
    const strong = 1.1 + 0.08 * this.tempo;
    const dry = 0.8 + 0.05 * this.tempo;
    this.field.forEach((v, i) => {
      if (v !== FIRE) return;
      const fan = this.driven[i]?.until > this.now ? this.driven[i].a : null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [x, y] = [(i % this.cols) + dx, Math.floor(i / this.cols) + dy];
        const to = y * this.cols + x;
        if (x < 0 || y < 0 || x >= this.cols || y >= this.rows || !this.isGrass(to)) continue;
        const along = fan === null ? dx * Math.cos(this.wind) + dy * Math.sin(this.wind) : dx * Math.cos(fan) + dy * Math.sin(fan);
        const help = fan === null ? (along > 0 ? 1 + along * strong : 1 + along * 0.6) : along > 0.3 ? 4 : 0.1;
        if (this.world.random() < CATCH[this.field[to]] * dry * help) caught.push(to);
      }
      if (this.world.random() < (this.tempo - SPARKS_FROM) * SPARKS) {
        const over = this.random(2, 4) * FIELD_CELL;
        const at = this.middle(i);
        const [x, y] = [Math.floor((at.x + Math.cos(this.wind) * over) / FIELD_CELL), Math.floor((at.y + Math.sin(this.wind) * over) / FIELD_CELL)];
        if (x >= 0 && y >= 0 && x < this.cols && y < this.rows) caught.push(y * this.cols + x);
      }
      this.burning[i] -= STEP_MS;
      if (this.burning[i] <= 0) this.field[i] = BURNT;
    });
    for (const i of caught) this.ignite(i);
    for (const hut of this.huts) this.heat(hut);
  }

  private ignite(i: number): void {
    if (!this.isGrass(i)) return;
    this.burning[i] = BURN_MS[this.fuel[i]];
    this.field[i] = FIRE;
    this.since ||= this.now;
  }

  private light(p: CrewPoint): void {
    const reach = Math.ceil(TORCH_REACH / FIELD_CELL);
    const [cx, cy] = [Math.floor(p.x / FIELD_CELL), Math.floor(p.y / FIELD_CELL)];
    for (let y = Math.max(0, cy - reach); y <= Math.min(this.rows - 1, cy + reach); y++) {
      for (let x = Math.max(0, cx - reach); x <= Math.min(this.cols - 1, cx + reach); x++) {
        const i = y * this.cols + x;
        if (far(this.middle(i), p) <= TORCH_REACH) this.ignite(i);
      }
    }
  }

  /** The fans drive the fire in front of them away, and put it out when it is small. */
  private blow(crew: Ball[]): void {
    for (const [id, a] of this.fans) {
      const p = crew.find((o) => o.id === id);
      if (!p) {
        this.fans.delete(id);
        continue;
      }
      const hit: number[] = [];
      this.field.forEach((v, i) => {
        if (v !== FIRE) return;
        const at = this.middle(i);
        if (far(at, p) <= FAN_REACH && Math.abs(turn(a, towards(p, at))) <= FAN_HALF) hit.push(i);
      });
      if (hit.length <= SMALL_FIRE) for (const i of hit) this.field[i] = BURNT;
      else for (const i of hit) this.driven[i] = { a, until: this.now + 300 };
    }
  }

  private heat(hut: Hut): void {
    if (hut.burnt) return;
    let fire = 0;
    this.field.forEach((v, i) => {
      if (v !== FIRE) return;
      const at = this.middle(i);
      if (far(at, hut) > HUT_REACH) return;
      const fan = this.driven[i]?.until > this.now ? this.driven[i].a : null;
      // Flames that a fan drives away from the hut do not reach it.
      fire += fan !== null && Math.abs(turn(fan, towards(at, hut))) > Math.PI / 3 ? 0.1 : 1;
    });
    hut.heat = Math.max(0, hut.heat + ((fire * HEAT_PER_PIECE * 10 - COOLING) * STEP_MS) / 1000);
    if (hut.heat < 1) return;
    hut.burnt = true;
    this.raise(-1);
    this.tell("A hut burns down", false);
  }

  private blowWind(): void {
    if (this.nextWind && this.now >= this.nextWind.at) {
      this.wind = this.nextWind.a;
      this.nextWind = null;
      this.windAt = this.now + this.random(12_000, 22_000);
    } else if (!this.nextWind && this.now >= this.windAt) {
      this.nextWind = { a: this.wind + this.random(0.8, 2.4) * (this.world.random() < 0.5 ? -1 : 1), at: this.now + WIND_WARNING_MS };
    }
  }

  private finish(): void {
    const seconds = (this.now - this.since) / 1000;
    const lost = this.huts.filter((h) => h.burnt).length;
    const part = backburnPay(seconds, lost);
    this.done = { at: this.now, pay: Math.round(part * 100) / 100 };
    const xp = this.pay(part);
    this.raise(part >= 1 ? 2 : part >= 0.7 ? 1.3 : part >= 0.4 ? 0.6 : part < 0.2 ? -0.5 : 0);
    this.tell(`Field clear in ${Math.round(seconds)} seconds${lost > 0 ? `, ${lost} ${lost === 1 ? "hut" : "huts"} lost` : ""}: +${xp} XP`, part >= 0.5);
  }

  /** A new field: the grass in big patches, more huts than players, and the torch for the next one. */
  private sow(): void {
    for (const hut of this.huts) this.world.remove(hut.id);
    const crew = this.crew;
    this.huts = [];
    const taken: (CrewPoint & { r?: number })[] = crew.map((p) => ({ x: p.x, y: p.y, r: 15 }));
    for (let i = 0; i < crew.length + 3 + Math.max(0, crew.length - 2); i++) {
      const at = this.spot([...taken, ...this.huts.map((h) => ({ x: h.x, y: h.y, r: 170 }))], 90, 30);
      this.huts.push({ ...at, heat: 0, burnt: false, id: this.block(HUT, at, HUT_RADIUS) });
    }
    const waves = Array.from({ length: 5 }, () => ({ a: this.random(0, Math.PI * 2), l: this.random(0.006, 0.016), p: this.random(0, 6) }));
    // Trodden paths cut the field in parts: fire does not cross them by itself. Every hut has a part, and some parts have none.
    const parts: CrewPoint[] = this.huts.map((h) => ({ x: h.x + this.random(-50, 50), y: h.y + this.random(-50, 50) }));
    for (let i = 0; i < 3; i++) parts.push(this.spot(parts, 80, 260));
    const ripe = 0.75 - 0.08 * this.tempo;
    this.grass = 0;
    for (let i = 0; i < this.field.length; i++) {
      const at = this.middle(i);
      const height = waves.reduce((sum, w) => sum + Math.sin((at.x * Math.cos(w.a) + at.y * Math.sin(w.a)) * w.l * 2 + w.p), 0) / 2;
      const kind = height > ripe ? RIPE : height > -0.75 ? DRY : YOUNG;
      // Paths, that wind a bit, lie as far from the two nearest of the parts of the field.
      const bent = { x: at.x + 26 * Math.sin(at.y / 47 + waves[0].p) + 12 * Math.sin(at.y / 19), y: at.y + 26 * Math.sin(at.x / 53 + waves[1].p) + 12 * Math.sin(at.x / 23) };
      const [near, next] = parts.map((p) => far(p, bent)).sort((a, b) => a - b);
      const bare = next - near < FIELD_CELL * 1.7 || this.huts.some((h) => far(h, at) < HUT_RADIUS + 10);
      this.field[i] = this.fuel[i] = bare ? BARE : kind;
      if (!bare) this.grass++;
    }
    this.driven = [];
    this.fans.clear();
    this.lighting = false;
    this.since = 0;
    this.done = null;
    this.wind = this.random(-Math.PI, Math.PI);
    this.nextWind = null;
    this.windAt = this.now + this.random(12_000, 22_000);
    this.torch = crew[(crew.findIndex((p) => p.id === this.torch) + 1) % crew.length]?.id ?? null;
  }

  protected view() {
    let field = "";
    for (const v of this.field) field += LETTERS[v];
    return {
      field,
      huts: this.huts.map(({ x, y, heat, burnt }) => ({ x: tenth(x), y: tenth(y), heat: tenth(heat), burnt })),
      torch: this.torch,
      wind: Math.round(this.wind * 100) / 100,
      nextWind: this.nextWind,
      since: this.since,
      done: this.done,
      fans: [...this.fans].map(([player, a]) => ({ player, a: Math.round(a * 10) / 10, at: 0 })),
    };
  }
}

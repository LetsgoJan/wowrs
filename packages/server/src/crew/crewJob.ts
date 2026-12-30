import { crewFeat, CREW_INFO, CREW_MAPS, CREW_RULES_MS, MAX_TEMPO, MIN_TEMPO, worldSize, type CrewJobId, type CrewPoint, type SceneOf } from "@prymoris/shared";
import { addXp, type Ball } from "../ball";
import type { Quest, QuestWorld } from "../quests";

/** The tempo at which a point gives the XP of XP_PER_POINT. */
const NORMAL_TEMPO = 5;
const FIRST_TEMPO = 3;
/** By itself the tempo sinks a step in so much time (ms) divided by the tempo: only work with a risk keeps a high tempo up. */
const SINK_MS = 160_000;

/**
 * The XP of one point at tempo 5. Every job counts its own points; these numbers make them worth the same time. They follow
 * from the bots in bots/, that play every job well and lazily (see measure.ts and crewXp.test.ts).
 */
export const XP_PER_POINT: Record<CrewJobId, number> = { net: 250, tusker: 200, waves: 80, hammers: 14, backburn: 4000, whip: 400, lanterns: 35 };

export const between = (v: number, from: number, to: number) => Math.max(from, Math.min(to, v));
export const far = (a: CrewPoint, b: CrewPoint) => Math.hypot(b.x - a.x, b.y - a.y);
export const towards = (from: CrewPoint, to: CrewPoint) => Math.atan2(to.y - from.y, to.x - from.x);
export const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const tenth = (v: number) => Math.round(v * 10) / 10;

/** What all crew jobs share (see Crew jobs in docs/DESIGN.md): the crew, its tempo and its XP. */
export abstract class CrewJob<J extends CrewJobId = CrewJobId> implements Quest {
  readonly size: { width: number; height: number };
  protected tempo = FIRST_TEMPO;
  /** The XP that the crew earned: every player gets this much, up to the limit of XpLimit. */
  xp = 0;
  /** How much of this XP a player gets, see XpLimit. */
  limit: (name: string, xp: number) => number = (_name, xp) => xp;
  /** What every player really got, by id, and how long it was there. */
  readonly got = new Map<string, { name: string; xp: number; durationMs: number; full?: boolean }>();
  /** For the results that are kept (see CrewStore). */
  readonly stats = { durationMs: 0, tempoMs: 0, topTempo: 0, good: 0, bad: 0 };
  protected news: SceneOf<J>["news"] = null;
  private lastId = 0;
  /** When the work begins: not before everybody sees the field and read the rules. */
  private startsAt: number | null = null;

  constructor(
    protected world: QuestWorld,
    readonly kind: J,
    /** The players, in the order of the job. */
    protected ids: string[],
  ) {
    this.size = worldSize(CREW_MAPS[kind]);
  }

  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }
  defeated(): void {}

  /** The players come on the field; their screens are still black. */
  prepare(): void {
    this.crew.forEach((p, i, all) => this.place(p, i, all.length));
  }

  tick(dtMs: number): void {
    const crew = this.crew;
    if (crew.length < 2) return;
    if (this.startsAt === null) {
      if (crew.some((p) => p.crossing)) return;
      this.startsAt = this.now + this.rulesMs;
    }
    if (this.now < this.startsAt) return;
    this.starting?.();
    this.starting = undefined;
    this.tempo = Math.max(MIN_TEMPO, this.tempo - (dtMs * this.tempo) / SINK_MS);
    this.stats.durationMs += dtMs;
    this.stats.tempoMs += this.tempo * dtMs;
    this.stats.topTempo = Math.max(this.stats.topTempo, this.tempo);
    for (const p of crew) this.gotBy(p).durationMs += dtMs;
    this.run(dtMs, crew);
  }

  /** Has the work begun? Before that no key does anything. */
  get going(): boolean {
    return this.startsAt !== null && this.now >= this.startsAt;
  }

  /** For the tests: no time to read. */
  rulesMs = CREW_RULES_MS;
  /** What a job does when the work begins: its clock starts there. */
  protected starting?: () => void;

  /** The action key of a player was pressed or released. */
  key(_id: string, _pressed: boolean): void {}
  /** A player holds the mouse button at this place, or let it go (null). */
  aim(_id: string, _at: CrewPoint | null): void {}
  /** Two Hammers: a blow. */
  hit(_id: string, _lane: number, _at: number): void {}

  scene(): SceneOf<J> {
    return { job: this.kind, crew: this.crew.map((p) => p.id), tempo: tenth(this.tempo), xp: this.xp, startsAt: this.startsAt, news: this.news, ...this.view() } as unknown as SceneOf<J>;
  }

  /** Where a player begins. */
  protected place(p: Ball, i: number, of: number): void {
    p.x = this.size.width / 2 + (i - (of - 1) / 2) * 60;
    p.y = this.size.height / 2;
  }

  protected abstract run(dtMs: number, crew: Ball[]): void;
  protected abstract view(): Omit<SceneOf<J>, "job" | "crew" | "tempo" | "xp" | "startsAt" | "news">;

  /** The players that are there. */
  get crew(): Ball[] {
    return this.ids.flatMap((id) => this.world.ball(id) ?? []);
  }

  /** Everybody gets the XP of so many points: it is not divided. */
  protected pay(points: number): number {
    const xp = Math.round((points * XP_PER_POINT[this.kind] * this.tempo) / NORMAL_TEMPO);
    if (xp <= 0) return 0;
    this.xp += xp;
    this.noteTempo();
    for (const p of this.crew) {
      const got = this.gotBy(p);
      const part = this.limit(p.name, xp);
      got.xp += part;
      addXp(p, CREW_INFO[this.kind].element, part);
      if (part < xp && !got.full) this.world.tell(p.id, { type: "notice", text: "You have all the XP that crew jobs give in an hour. More comes when the hour is over." });
      got.full = part < xp;
    }
    return xp;
  }

  private gotBy(p: Ball): { name: string; xp: number; durationMs: number; full?: boolean } {
    let got = this.got.get(p.id);
    if (!got) this.got.set(p.id, (got = { name: p.name, xp: 0, durationMs: 0 }));
    return got;
  }

  protected raise(steps: number): void {
    this.tempo = between(this.tempo + steps, MIN_TEMPO, MAX_TEMPO);
    if (steps > 0 && this.xp > 0) this.noteTempo();
  }

  /** Everybody that is there reached this tempo with its crew, for the progression board. */
  private noteTempo(): void {
    const feat = crewFeat(this.kind);
    for (const p of this.crew) {
      const feats = (p.feats ??= {});
      feats[feat] = Math.max(feats[feat] ?? 0, Math.floor(this.tempo));
    }
  }

  protected tell(text: string, good = true): void {
    this.news = { id: this.newId(), text, good };
    this.stats[good ? "good" : "bad"]++;
  }

  protected newId(): number {
    return ++this.lastId;
  }
  protected get now(): number {
    return this.world.time();
  }
  protected random(from: number, to: number): number {
    return from + this.world.random() * (to - from);
  }
  protected pick<T>(list: readonly T[]): T {
    return list[Math.min(list.length - 1, Math.floor(this.world.random() * list.length))];
  }

  /** Something on the field that stands in the way of the players. */
  protected block(name: string, at: CrewPoint, radius: number): string {
    const id = this.world.callNpc({ name, radius, element: CREW_INFO[this.kind].element, style: "melee", stats: { maxHealth: 1, regenPercent: 0, armour: 0, attack: 0, elementXp: { ...NO_XP }, level: 1 }, speed: 0, aggroRange: 0, leashRange: 0 }, at.x, at.y);
    const ball = this.world.ball(id)!;
    delete ball.brain;
    ball.friendly = true;
    return id;
  }

  /** Keeps something on the field, this far from its edge. */
  protected inside(at: CrewPoint, margin: number): CrewPoint {
    return { x: between(at.x, margin, this.size.width - margin), y: between(at.y, margin, this.size.height - margin) };
  }

  /** A place at least `apart` from all of these; the best of many tries when there is none. */
  protected spot(taken: readonly (CrewPoint & { r?: number })[], margin: number, apart: number): CrewPoint {
    let best: CrewPoint = { x: 0, y: 0 };
    let room = -Infinity;
    for (let i = 0; i < 60 && room < 0; i++) {
      const at = { x: this.random(margin, this.size.width - margin), y: this.random(margin, this.size.height - margin) };
      const free = Math.min(Infinity, ...taken.map((o) => far(o, at) - (o.r ?? 0) - apart));
      if (free > room) [best, room] = [at, free];
    }
    return best;
  }
}

const NO_XP = { fire: 0, lava: 0, earth: 0, nature: 0, ice: 0, water: 0, air: 0 };

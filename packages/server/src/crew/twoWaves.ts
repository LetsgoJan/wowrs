import { FUSE_SPEED, WAVE_SPEED, waveTime, type CrewPoint, type RockLayer } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, far, tenth } from "./crewJob";

const HOLES = 6;
/** The action key loads a hole from this distance. */
const LOAD_REACH = 38;
/** The time between the last cut and the lighting (ms), and how long the result shows. */
const SIGNAL_MS = 900;
const SHOW_MS = 2800;
/** At most and at least so many pieces of ore, and how far they lie from the middle of the seam. */
const MOST_ORE = 34;
const LEAST_ORE = 18;
const SEAM_REACH = 215;

interface Fuse {
  hole: number;
  line: number[];
  length: number;
  cut: boolean;
}

/** How far from the ore the rock splits when two waves come with this difference (units). */
const off = (first: number, second: number) => (Math.abs(second - first) * WAVE_SPEED) / 2;

/**
 * Two Waves (see Crew jobs in docs/DESIGN.md): every player loads a hole and lays a fuse. The rock splits where two waves
 * arrive at the same moment, and that has to be along the seam of ore.
 */
export class TwoWaves extends CrewJob<"waves"> {
  holes: CrewPoint[] = [];
  layers: RockLayer[] = [];
  ore: CrewPoint[] = [];
  fuses = new Map<string, Fuse>();
  lit: number | null = null;
  until = 0;
  private split: { part: number; split: boolean[]; at: number } | null = null;
  private signalAt: number | null = null;

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "waves", ids);
  }

  override prepare(): void {
    super.prepare();
    this.newSeam();
    this.starting = () => {
      this.until = this.now + (31 - this.tempo) * 1000;
    };
  }

  /** The split must be this close to a piece of ore (units). */
  get slack(): number {
    return 17 - 0.7 * this.tempo;
  }

  override key(id: string, pressed: boolean): void {
    const me = this.crew.find((p) => p.id === id);
    if (!pressed || !me || this.lit !== null || this.signalAt !== null) return;
    const fuse = this.fuses.get(id);
    if (fuse) {
      fuse.cut = true;
      return;
    }
    const taken = new Set([...this.fuses.values()].map((f) => f.hole));
    const hole = this.holes.map((h, i) => ({ i, far: far(h, me) })).filter((h) => !taken.has(h.i) && h.far <= LOAD_REACH).sort((a, b) => a.far - b.far)[0];
    if (!hole) return;
    const at = this.holes[hole.i];
    this.fuses.set(id, { hole: hole.i, line: [at.x, at.y, tenth(me.x), tenth(me.y)], length: far(at, me), cut: false });
  }

  protected run(_dtMs: number, crew: Ball[]): void {
    if (this.lit !== null) {
      if (this.now >= this.split!.at + SHOW_MS) this.newSeam();
      else if (this.now >= this.split!.at && this.news?.id !== this.told) this.finish();
      return;
    }
    for (const p of crew) this.lay(p);
    for (const id of this.fuses.keys()) if (!crew.some((p) => p.id === id)) this.fuses.delete(id);
    const late = this.now >= this.until;
    if (this.signalAt === null && (late || (this.fuses.size === crew.length && [...this.fuses.values()].every((f) => f.cut)))) this.signalAt = this.now + SIGNAL_MS;
    if (this.signalAt === null || this.now < this.signalAt) return;
    this.signalAt = null;
    if (this.fuses.size < 2) {
      this.tell("Too late: there are no two charges", false);
      this.raise(-1);
      this.newSeam();
      return;
    }
    for (const fuse of this.fuses.values()) fuse.cut = true;
    this.lit = this.now;
    const arrivals = this.ore.map((piece) => this.arrivals(piece));
    const split = arrivals.map(([a, b]) => off(a, b) <= this.slack);
    this.split = { split, part: split.filter(Boolean).length / split.length, at: this.now + Math.max(...arrivals.map(([, b]) => b)) * 1000 };
    this.told = -1;
  }

  private told = 0;

  /** The fuse grows with the walk of its player. */
  private lay(p: Ball): void {
    const fuse = this.fuses.get(p.id);
    if (!fuse || fuse.cut || fuse.line.length > 1200) return;
    const [x, y] = fuse.line.slice(-2);
    const step = far({ x, y }, p);
    if (step < 3) return;
    fuse.length += step;
    fuse.line.push(tenth(p.x), tenth(p.y));
  }

  /** When the waves of these charges come at a place (seconds after the lighting), the first two. */
  arrivals(at: CrewPoint, charges: readonly { hole: number; seconds: number }[] = [...this.fuses.values()].map((f) => ({ hole: f.hole, seconds: f.length / FUSE_SPEED }))): number[] {
    return charges.map((c) => c.seconds + waveTime(this.layers, this.holes[c.hole], at)).sort((a, b) => a - b).slice(0, 2);
  }

  private finish(): void {
    const { part } = this.split!;
    const xp = this.pay(10 * part ** 1.5);
    this.raise(part >= 0.75 ? 0.9 : part >= 0.5 ? 0.25 : part < 0.3 ? -1 : -0.3);
    this.tell(`${Math.round(part * 100)}% of the ore splits${xp > 0 ? `: +${xp} XP` : ""}`, part >= 0.5);
    this.told = this.news!.id;
  }

  /** A new seam: made from two holes (or more, with more players) and a difference in fuses that nobody is told, so it can always be done. */
  private newSeam(): void {
    this.fuses.clear();
    this.lit = null;
    this.split = null;
    this.until = this.now + (31 - this.tempo) * 1000;
    const crew = Math.max(2, this.crew.length);
    for (let tries = 0; tries < 60; tries++) {
      this.holes = [];
      while (this.holes.length < HOLES) this.holes.push(this.spot(this.holes, 70, 170));
      const layers = this.tempo < 2.5 ? 0 : this.tempo < 6 ? 1 : 2;
      this.layers = Array.from({ length: layers }, () => {
        const a = this.random(-Math.PI, Math.PI);
        const middle = (this.size.width / 2) * Math.cos(a) + (this.size.height / 2) * Math.sin(a);
        return { a, from: middle + this.random(-90, 160), slow: this.world.random() < 0.5 ? this.random(0.65, 0.8) : this.random(1.25, 1.6) };
      });
      const secret = this.holes.map((_, hole) => ({ hole, seconds: this.random(0, 1.3) })).sort(() => this.world.random() - 0.5).slice(0, crew);
      if (Math.abs(secret[0].seconds - secret[1].seconds) < 0.35) continue;
      this.ore = this.seam(secret);
      if (this.ore.length >= LEAST_ORE) return;
    }
  }

  private seam(secret: readonly { hole: number; seconds: number }[]): CrewPoint[] {
    const line: CrewPoint[] = [];
    for (let x = 35; x < this.size.width - 30; x += 9) {
      for (let y = 35; y < this.size.height - 30; y += 9) {
        const at = { x, y };
        if (this.holes.some((h) => far(h, at) < 34)) continue;
        const [a, b] = this.arrivals(at, secret);
        if (off(a, b) < 4) line.push(at);
      }
    }
    if (line.length === 0) return [];
    const middle = this.pick(line);
    const seam: CrewPoint[] = [];
    for (const at of line.sort((a, b) => far(a, middle) - far(b, middle))) {
      if (far(at, middle) > SEAM_REACH || seam.length >= MOST_ORE) break;
      if (seam.every((o) => far(o, at) >= 11)) seam.push(at);
    }
    return seam;
  }

  protected view() {
    const shown = this.split && this.now >= this.split.at;
    return {
      holes: this.holes,
      layers: this.layers,
      ore: this.ore,
      fuses: [...this.fuses].map(([player, f]) => ({ player, hole: f.hole, line: f.line, seconds: Math.round((f.length / FUSE_SPEED) * 100) / 100, cut: f.cut })),
      until: this.until,
      lit: this.lit,
      result: shown ? { part: this.split!.part, split: this.split!.split } : null,
    };
  }
}

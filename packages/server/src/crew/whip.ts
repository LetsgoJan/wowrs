import { CUT_PIECES, CUT_SPEED, type CrewPoint, type IceLine } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, far, tenth } from "./crewJob";

/** A skater pushes itself this hard (units per second, every second) and glides like this: alone it goes no faster than PUSH / GLIDE. */
const PUSH = 205;
const GLIDE = 0.66;
const SPIKES_GRIP = 7;
/** Spikes hold this many times better against the rope. */
const SPIKES_HOLD = 14;
export const ROPE_LONG = 250;
export const ROPE_SHORT = 80;
/** How fast the rope is pulled in and let out (units per second). */
const ROPE_SPEED = 130;
const FALL_SPEED = 270;
const DOWN_MS = 1500;
const EDGE = 14;
/** How far a skater can be from the line to cut it: closer at a higher tempo. */
const cutWidth = (tempo: number) => 28 - 1.4 * tempo;
const STEPS = 5;
/** A line that is not done freezes again so long after the last cut in it (ms); sooner at a higher tempo. */
const freezeMs = (tempo: number) => 24_000 - 1700 * tempo;

export interface Skater extends CrewPoint {
  id: string;
  vx: number;
  vy: number;
  spikes: boolean;
  pulls: boolean;
  downMs: number;
}

/**
 * The Whip (see Crew jobs in docs/DESIGN.md): skaters on a rope swing each other around, to be fast enough to cut the lines on
 * the ice.
 */
export class Whip extends CrewJob<"whip"> {
  skaters: Skater[] = [];
  /** `worth`: what the cut pieces are worth, more for a faster blade. */
  lines: (IceLine & { worth: number })[] = [];
  ropes: number[] = [];
  /** When lines were last cut, by id. */
  private cutAt = new Map<number, number>();

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "whip", ids);
  }

  override prepare(): void {
    super.prepare();
    this.skaters = this.crew.map((p) => ({ id: p.id, x: p.x, y: p.y, vx: 0, vy: 0, spikes: false, pulls: false, downMs: 0 }));
    this.ropes = this.skaters.slice(1).map(() => ROPE_LONG);
    while (this.lines.length < this.skaters.length + 2) this.lines.push(this.newLine());
  }

  override key(id: string, pressed: boolean): void {
    const s = this.skaters.find((o) => o.id === id);
    if (s) s.spikes = pressed;
  }

  override aim(id: string, at: CrewPoint | null): void {
    const s = this.skaters.find((o) => o.id === id);
    if (s) s.pulls = at !== null;
  }

  protected run(dtMs: number, crew: Ball[]): void {
    if (crew.length < this.skaters.length) {
      this.skaters = this.skaters.filter((s) => crew.some((p) => p.id === s.id));
      this.ropes = this.skaters.slice(1).map(() => ROPE_LONG);
    }
    for (const l of this.lines) {
      if (this.now - (this.cutAt.get(l.id) ?? this.now) < freezeMs(this.tempo)) continue;
      this.cutAt.delete(l.id);
      l.cut = "0".repeat(CUT_PIECES);
      l.worth = 0;
      l.worth = 0;
      this.raise(-0.3);
      this.tell("A cut froze again", false);
    }
    const dt = dtMs / 1000 / STEPS;
    for (let i = 0; i < STEPS; i++) {
      for (const s of this.skaters) this.glide(s, crew.find((p) => p.id === s.id)!, dt);
      this.ropes.forEach((_, r) => this.tug(r, dt));
      for (const s of this.skaters) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        this.edge(s);
      }
      this.bump();
      for (const s of this.skaters) this.cut(s);
    }
    for (const s of this.skaters) {
      const p = crew.find((o) => o.id === s.id)!;
      p.footing = 0;
      Object.assign(p, { x: s.x, y: s.y, vx: 0, vy: 0 });
      s.downMs = Math.max(0, s.downMs - dtMs);
    }
  }

  private glide(s: Skater, p: Ball, dt: number): void {
    const { up, down, left, right } = p.input;
    const [dx, dy] = [Number(right) - Number(left), Number(down) - Number(up)];
    const grip = s.downMs > 0 ? 2.2 : s.spikes ? SPIKES_GRIP : GLIDE;
    s.vx -= s.vx * grip * dt;
    s.vy -= s.vy * grip * dt;
    if ((!dx && !dy) || s.spikes || s.downMs > 0) return;
    const long = Math.hypot(dx, dy);
    s.vx += (dx / long) * PUSH * dt;
    s.vy += (dy / long) * PUSH * dt;
  }

  /** The rope between two skaters: it cannot stretch, and who pulls it in makes the swing faster. */
  private tug(r: number, dt: number): void {
    const [a, b] = [this.skaters[r], this.skaters[r + 1]];
    const pulled = (a.pulls && a.downMs <= 0) || (b.pulls && b.downMs <= 0);
    const apart = far(a, b) || 1;
    const before = this.ropes[r];
    // A slack rope is pulled in as far as it is slack right away.
    this.ropes[r] = pulled ? Math.max(ROPE_SHORT, Math.min(before, apart + 20) - ROPE_SPEED * dt) : Math.min(ROPE_LONG, before + ROPE_SPEED * dt);
    const over = apart - this.ropes[r];
    if (over <= 0) return;
    const [nx, ny] = [(b.x - a.x) / apart, (b.y - a.y) / apart];
    const [wa, wb] = [a.spikes ? 1 / SPIKES_HOLD : 1, b.spikes ? 1 / SPIKES_HOLD : 1];
    const out = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    const reel = pulled && before > ROPE_SHORT ? ROPE_SPEED : 0;
    const change = Math.max(0, out + reel) / (wa + wb);
    a.vx += nx * change * wa;
    a.vy += ny * change * wa;
    b.vx -= nx * change * wb;
    b.vy -= ny * change * wb;
    const move = Math.min(over, 3) / (wa + wb);
    a.x += nx * move * wa;
    a.y += ny * move * wa;
    b.x -= nx * move * wb;
    b.y -= ny * move * wb;
  }

  private edge(s: Skater): void {
    const at = this.inside(s, EDGE);
    if (at.x === s.x && at.y === s.y) return;
    const speed = Math.hypot(s.vx, s.vy);
    if (at.x !== s.x) s.vx *= -0.3;
    if (at.y !== s.y) s.vy *= -0.3;
    Object.assign(s, at);
    if (speed > FALL_SPEED) this.fall(s, "Into the snow");
  }

  private bump(): void {
    this.skaters.forEach((a, i) => {
      for (const b of this.skaters.slice(i + 1)) {
        const apart = far(a, b) || 1;
        if (apart > 20) continue;
        const [nx, ny] = [(b.x - a.x) / apart, (b.y - a.y) / apart];
        const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (into <= 0) continue;
        a.vx -= nx * into * 0.6;
        a.vy -= ny * into * 0.6;
        b.vx += nx * into * 0.6;
        b.vy += ny * into * 0.6;
        if (into < 180) continue;
        this.fall(a, "Into each other");
        this.fall(b, "Into each other");
      }
    });
  }

  private fall(s: Skater, text: string): void {
    if (s.downMs > 0) return;
    s.downMs = DOWN_MS;
    this.raise(-0.5);
    this.tell(text, false);
  }

  /** The blade cuts the piece of a line that it goes along, when it is fast enough. */
  private cut(s: Skater): void {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < CUT_SPEED || s.spikes || s.downMs > 0) return;
    for (const l of this.lines) {
      const out = far(l, s);
      if (Math.abs(out - l.r) > cutWidth(this.tempo)) continue;
      const a = Math.atan2(s.y - l.y, s.x - l.x);
      const part = (((a - l.from) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (l.to - l.from);
      if (part >= 1) continue;
      if (Math.abs(-s.vx * Math.sin(a) + s.vy * Math.cos(a)) / speed < 0.87) continue;
      const piece = Math.floor(part * CUT_PIECES);
      if (l.cut[piece] === "1") continue;
      this.cutAt.set(l.id, this.now);
      this.raise(0.03);
      l.cut = l.cut.slice(0, piece) + "1" + l.cut.slice(piece + 1);
      const worth = ((speed / CUT_SPEED) ** 2 * l.r * (l.to - l.from)) / 100;
      l.worth += worth;
      this.pay(worth / CUT_PIECES);
      if (l.cut.includes("0")) continue;
      const xp = this.pay((2 * l.worth) / CUT_PIECES);
      this.cutAt.delete(l.id);
      this.raise(0.8);
      this.tell(`The block is loose: +${xp} XP`);
      this.lines = this.lines.map((o) => (o === l ? this.newLine() : o));
    }
  }

  /** A part of a circle that fits on the ice, away from the other lines. */
  private newLine(): Whip["lines"][number] {
    let best: IceLine | null = null;
    let room = -Infinity;
    for (let i = 0; i < 80; i++) {
      const r = this.random(110, 145 + 6 * this.tempo);
      const from = this.random(-Math.PI, Math.PI);
      const line = { id: 0, x: this.random(r + 40, this.size.width - r - 40), y: this.random(r + 40, this.size.height - r - 40), r, from, to: from + this.random(1.1, 2.7), cut: "0".repeat(CUT_PIECES) };
      const points = Array.from({ length: 7 }, (_, k) => {
        const a = line.from + ((line.to - line.from) * k) / 6;
        return { x: line.x + Math.cos(a) * r, y: line.y + Math.sin(a) * r };
      });
      if ([...points, line].some((p) => p.x < 60 || p.y < 60 || p.x > this.size.width - 60 || p.y > this.size.height - 60)) continue;
      const free = Math.min(400, ...this.lines.map((l) => far(l, line)));
      if (free > room) [best, room] = [line, free];
    }
    return { ...(best ?? { x: this.size.width / 2, y: this.size.height / 2, r: 150, from: 0, to: 2, cut: "0".repeat(CUT_PIECES) }), id: this.newId(), worth: 0 };
  }

  protected view() {
    return {
      lines: this.lines.map(({ worth: _, ...l }) => ({ ...l, x: tenth(l.x), y: tenth(l.y), r: tenth(l.r), from: Math.round(l.from * 100) / 100, to: Math.round(l.to * 100) / 100 })),
      skaters: this.skaters.map((s) => ({ player: s.id, x: tenth(s.x), y: tenth(s.y), v: Math.round(Math.hypot(s.vx, s.vy)), a: Math.round(Math.atan2(s.vy, s.vx) * 100) / 100, spikes: s.spikes, down: s.downMs > 0 })),
      ropes: this.ropes.map(Math.round),
    };
  }
}

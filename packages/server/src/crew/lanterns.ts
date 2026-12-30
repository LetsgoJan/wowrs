import { FULL_HOLD_MS, LANTERN_GRAVITY, LANTERN_REACH, LANTERN_REACH_UP, LANTERN_SPEED, lanternLift, type CrewPoint } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, far, tenth, towards } from "./crewJob";

/** How fast a player is thrown back by its own gust (units per second, at first). */
const KICK = 420;
/** Lanterns this close to each other burn. */
const TOUCH = 24;
const RELIGHT_MS = 2500;
const BURNT_MS = 1800;
/** A flight shorter than this pays nothing. */
const SHORT = 90;

export interface Lantern extends CrewPoint {
  id: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  look: number;
  /** Who hit it last, and where. */
  last: string | null;
  from: CrewPoint;
}

/**
 * Lantern Keepers (see Crew jobs in docs/DESIGN.md): gusts keep paper lanterns in the air. A gust drives a lantern away from
 * who gives it, the wind takes it along, and turns all the time.
 */
export class LanternKeepers extends CrewJob<"lanterns"> {
  lanterns: Lantern[] = [];
  windAngle: number;
  private windTurn = 0;
  private windAim = 0;
  private windMs = 0;
  private holds = new Map<string, number>();
  private burnt: { id: number; x: number; y: number; at: number }[] = [];
  private gusts: { id: number; x: number; y: number; a: number; at: number }[] = [];
  private relight: number[] = [];

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "lanterns", ids);
    this.windAngle = this.random(-Math.PI, Math.PI);
  }

  protected override place(p: Ball, i: number, of: number): void {
    p.x = this.size.width * (0.25 + (0.5 * i) / Math.max(1, of - 1));
    p.y = this.size.height / 2 + (i % 2 ? 60 : -60) * (of > 2 ? 1 : 0);
  }

  get windSpeed(): number {
    return 20 + 4.5 * this.tempo;
  }

  protected run(dtMs: number, crew: Ball[]): void {
    const dt = dtMs / 1000;
    this.turnWind(dtMs);
    const wanted = crew.length + Math.floor((this.tempo - 1) / 3);
    this.relight = this.relight.filter((at) => at > this.now);
    if (this.lanterns.length + this.relight.length < wanted) {
      this.light();
      if (this.lanterns.length < wanted) this.relight.push(this.now + 900); // not all at once
    }
    for (const l of this.lanterns) this.move(l, dt);
    const lost = new Set<Lantern>();
    for (const l of this.lanterns) {
      if (l.z <= 0 || l.x < 0 || l.y < 0 || l.x > this.size.width || l.y > this.size.height) lost.add(l);
      for (const o of this.lanterns) if (o.id > l.id && Math.hypot(o.x - l.x, o.y - l.y, o.z - l.z) < TOUCH) lost.add(l).add(o);
    }
    if (lost.size > 0) {
      this.lanterns = this.lanterns.filter((l) => !lost.has(l));
      for (const l of lost) {
        this.burnt.push({ id: l.id, x: tenth(l.x), y: tenth(l.y), at: this.now });
        this.relight.push(this.now + RELIGHT_MS);
        this.raise(-0.5);
      }
      this.tell(lost.size > 1 ? "Two lanterns burn each other" : "A lantern burns", false);
    }
    this.burnt = this.burnt.filter((b) => this.now - b.at < BURNT_MS);
    this.gusts = this.gusts.filter((g) => this.now - g.at < 400);
  }

  /** One step of a flight; bots use it to see where a lantern comes down. */
  move(l: Pick<Lantern, "x" | "y" | "z" | "vx" | "vy" | "vz">, dt: number): void {
    l.x += (l.vx + Math.cos(this.windAngle) * this.windSpeed) * dt;
    l.y += (l.vy + Math.sin(this.windAngle) * this.windSpeed) * dt;
    l.vz -= LANTERN_GRAVITY * dt;
    // Paper falls slowly.
    l.vz = Math.max(-75, l.vz);
    l.z += l.vz * dt;
  }

  override key(id: string, pressed: boolean): void {
    if (pressed) {
      if (!this.holds.has(id)) this.holds.set(id, this.now);
      return;
    }
    const since = this.holds.get(id);
    this.holds.delete(id);
    const player = this.crew.find((p) => p.id === id);
    if (since === undefined || !player) return;
    const lantern = this.lanterns.filter((l) => l.z < LANTERN_REACH_UP && far(l, player) < LANTERN_REACH).sort((a, b) => a.z - b.z)[0];
    if (lantern) this.gust(player, lantern, Math.min(FULL_HOLD_MS, this.now - since));
  }

  private gust(player: Ball, l: Lantern, heldMs: number): void {
    const a = towards(player, l);
    if (l.last !== null) {
      const flown = far(l.from, l);
      // Who hits its own lantern again gets little: it is made for two.
      this.pay((Math.max(0, flown - SHORT) / 100) * ((2 * this.lanterns.length) / this.crew.length) * (l.last === player.id ? 0.2 : 1));
      if (flown > 200 && l.last !== player.id) this.raise(0.2);
    }
    Object.assign(l, { vx: Math.cos(a) * LANTERN_SPEED, vy: Math.sin(a) * LANTERN_SPEED, vz: lanternLift(heldMs), last: player.id, from: { x: l.x, y: l.y } });
    player.vx -= Math.cos(a) * KICK;
    player.vy -= Math.sin(a) * KICK;
    this.gusts.push({ id: this.newId(), x: tenth(player.x), y: tenth(player.y), a: Math.round(a * 100) / 100, at: this.now });
  }

  private light(): void {
    const at = this.spot(this.lanterns, 220, 90);
    this.lanterns.push({ ...at, id: this.newId(), z: 170, vx: 0, vy: 0, vz: 0, look: Math.floor(this.random(0, 4)), last: null, from: at });
  }

  /** The wind turns towards another speed of turning every few seconds: slowly, to both sides, all the way around. */
  private turnWind(dtMs: number): void {
    this.windMs -= dtMs;
    if (this.windMs <= 0) {
      this.windMs = this.random(3000, 8000);
      this.windAim = this.random(-1, 1) * (0.2 + 0.03 * this.tempo);
    }
    this.windTurn += (this.windAim - this.windTurn) * Math.min(1, dtMs / 1500);
    this.windAngle += (this.windTurn * dtMs) / 1000;
  }

  protected view() {
    return {
      lanterns: this.lanterns.map(({ id, x, y, z, look }) => ({ id, x: tenth(x), y: tenth(y), z: tenth(z), look })),
      burnt: this.burnt,
      wind: { a: Math.round(this.windAngle * 100) / 100, v: Math.round(this.windSpeed) },
      holds: [...this.holds].map(([player, from]) => ({ player, from })),
      gusts: this.gusts,
    };
  }
}

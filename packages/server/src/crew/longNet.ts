import { FISH_KINDS, type CrewPoint, type FishKind, type NetScene } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, between, far, tenth, towards, turn } from "./crewJob";

const PIECES = 20;
/** The length of the net between two players (units); with more players every part is shorter. */
const NET_LENGTH = 560;
const NET_LENGTH_MORE = 380;
/** From this part of its length the net is tight. */
const TIGHT = 0.86;
/** The ends of the net this close: it closes, after it was open this far. */
const CLOSE = 42;
const OPEN = 200;
const ROCK = "Sea Rock";
const NUMBERS: Record<FishKind, number> = { silver: 20, gold: 6, eel: 6 };
const WORTH: Record<FishKind, number> = { silver: 1, gold: 2.2, eel: 2.2 };
const FRIGHT = 105;
const NET_FRIGHT = 42;
/** An eel at a slack net needs so long to get through (ms). */
const SLIP_MS = 900;

export interface Fish extends CrewPoint {
  id: number;
  kind: FishKind;
  a: number;
  v: number;
  /** How long it can still flee (1: rested). */
  breath: number;
  slipMs: number;
  /** It just jumped or slipped through: the net does not hold it now. */
  freeMs: number;
  school: number;
}

/** Is a point in this shape? */
export function insideShape(at: CrewPoint, shape: readonly CrewPoint[]): boolean {
  let inside = false;
  shape.forEach((a, i) => {
    const b = shape[(i + 1) % shape.length];
    if (a.y > at.y !== b.y > at.y && at.x < ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  });
  return inside;
}

/** The Long Net (see Crew jobs in docs/DESIGN.md): the players hold a net together and close it around the fish of the order. */
export class LongNet extends CrewJob<"net"> {
  fish: Fish[] = [];
  order: NetScene["order"] = { kind: "silver", count: 5, without: null };
  /** Per part of the net its pieces, from one player to the next. */
  nets: (CrewPoint & { ox: number; oy: number })[][] = [];
  private rocks: (CrewPoint & { r: number })[] = [];
  private schools: { a: number; ms: number }[] = [];
  private tide = 0;
  private opened = false;
  private tight: boolean[] = [];

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "net", ids);
  }

  override prepare(): void {
    super.prepare();
    const crew = this.crew;
    for (let i = 0; i < 5; i++) {
      const at = { ...this.spot([...this.rocks.map((r) => ({ ...r, r: 90 })), { x: this.size.width / 2, y: this.size.height / 2, r: 110 }], 110, 60), r: this.random(20, 32) };
      this.rocks.push(at);
      this.block(ROCK, at, at.r);
    }
    this.tide = this.random(-Math.PI, Math.PI);
    this.schools = Array.from({ length: 3 }, () => ({ a: this.random(-Math.PI, Math.PI), ms: 0 }));
    const homes = this.schools.map(() => this.spot([...this.rocks, { x: this.size.width / 2, y: this.size.height / 2, r: 120 }], 130, 60));
    for (const kind of FISH_KINDS) {
      for (let i = 0; i < NUMBERS[kind]; i++) {
        const school = i % this.schools.length;
        this.fish.push(this.newFish(kind, school, { x: homes[school].x + this.random(-45, 45), y: homes[school].y + this.random(-45, 45) }));
      }
    }
    this.weave(crew);
    this.newOrder();
  }

  /** How long every part of the net is. */
  netLength(players: number): number {
    return players > 2 ? NET_LENGTH_MORE : NET_LENGTH;
  }

  protected run(dtMs: number, crew: Ball[]): void {
    const dt = dtMs / 1000;
    if (this.nets.length !== crew.length - 1) this.weave(crew);
    this.tide += this.random(-0.02, 0.02);
    const length = this.netLength(crew.length);
    this.nets.forEach((net, i) => this.pullNet(net, crew[i], crew[i + 1], length));
    this.tight = this.nets.map((_, i) => far(crew[i], crew[i + 1]) > length * TIGHT);
    for (const s of this.schools) {
      s.ms -= dtMs;
      if (s.ms > 0) continue;
      s.ms = this.random(2500, 6000);
      s.a += this.random(-1.2, 1.2);
    }
    for (const f of this.fish) this.swim(f, dt, crew);
    const ends = far(crew[0], crew[crew.length - 1]);
    if (ends > OPEN) this.opened = true;
    else if (this.opened && ends < CLOSE) this.close();
  }

  private weave(crew: readonly CrewPoint[]): void {
    this.nets = crew.slice(1).map((to, i) =>
      Array.from({ length: PIECES + 1 }, (_, k) => {
        const [x, y] = [crew[i].x + ((to.x - crew[i].x) * k) / PIECES, crew[i].y + ((to.y - crew[i].y) * k) / PIECES + Math.sin((k / PIECES) * Math.PI) * 40];
        return { x, y, ox: x, oy: y };
      }),
    );
    this.opened = false;
  }

  /** The net follows its ends through the water; who goes further than it reaches is held back. */
  private pullNet(net: LongNet["nets"][number], from: Ball, to: Ball, length: number): void {
    const apart = far(from, to);
    if (apart > length) {
      const pull = (apart - length) / 2 / apart;
      const [dx, dy] = [(to.x - from.x) * pull, (to.y - from.y) * pull];
      from.x += dx;
      from.y += dy;
      to.x -= dx;
      to.y -= dy;
    }
    const drift = 0.6 + 0.06 * this.tempo;
    for (const n of net) {
      const [vx, vy] = [(n.x - n.ox) * 0.72, (n.y - n.oy) * 0.72];
      n.ox = n.x;
      n.oy = n.y;
      n.x += vx + Math.cos(this.tide) * drift;
      n.y += vy + Math.sin(this.tide) * drift;
    }
    const piece = length / PIECES;
    const last = net.length - 1;
    for (let pass = 0; pass < 14; pass++) {
      Object.assign(net[0], { x: from.x, y: from.y });
      Object.assign(net[last], { x: to.x, y: to.y });
      for (let i = 0; i < last; i++) {
        const [a, b] = [net[i], net[i + 1]];
        const d = far(a, b) || 1;
        if (d <= piece) continue; // a net can fold, but not stretch
        const k = (d - piece) / d / 2;
        const [dx, dy] = [(b.x - a.x) * k, (b.y - a.y) * k];
        a.x += dx;
        a.y += dy;
        b.x -= dx;
        b.y -= dy;
      }
      for (const n of net) for (const r of this.rocks) pushOut(n, r, r.r + 4);
    }
    Object.assign(net[0], { x: from.x, y: from.y });
    Object.assign(net[last], { x: to.x, y: to.y });
  }

  private swim(f: Fish, dt: number, crew: readonly CrewPoint[]): void {
    const school = this.fish.filter((o) => o.school === f.school && o !== f && far(o, f) < 160);
    const wish = { x: Math.cos(this.schools[f.school].a) * 0.6, y: Math.sin(this.schools[f.school].a) * 0.6 };
    const add = (a: number, k: number) => {
      wish.x += Math.cos(a) * k;
      wish.y += Math.sin(a) * k;
    };
    if (school.length > 0) {
      const middle = { x: school.reduce((s, o) => s + o.x, 0) / school.length, y: school.reduce((s, o) => s + o.y, 0) / school.length };
      add(towards(f, middle), Math.min(1, far(f, middle) / 60));
      for (const o of school) if (far(o, f) < 15) add(towards(o, f), 0.8);
    }
    let scared = false;
    for (const p of crew) {
      const d = far(p, f);
      if (d > FRIGHT) continue;
      add(towards(p, f), 3 * (1 - d / FRIGHT) + 1);
      scared = true;
    }
    for (const r of this.rocks) if (far(r, f) < r.r + 26) add(towards(r, f), 2);
    for (const n of this.nets.flat()) {
      const d = far(n, f);
      if (d < NET_FRIGHT) add(towards(n, f), 1.1 * (1 - d / NET_FRIGHT));
    }
    // Away from the edge of the bay.
    const margin = 60;
    if (f.x < margin) wish.x += 1.6;
    if (f.x > this.size.width - margin) wish.x -= 1.6;
    if (f.y < margin) wish.y += 1.6;
    if (f.y > this.size.height - margin) wish.y -= 1.6;

    f.breath = between(f.breath + dt * (scared ? -0.55 : 0.25), 0, 1);
    const quick = 0.88 + 0.035 * this.tempo;
    const speed = (scared ? (f.breath > 0 ? 250 : 125) : 55) * quick;
    f.v += (speed - f.v) * Math.min(1, dt * 6);
    f.a += between(turn(f.a, Math.atan2(wish.y, wish.x)), -7 * dt, 7 * dt);
    const before = { x: f.x, y: f.y };
    const next = this.inside({ x: f.x + (Math.cos(f.a) * f.v + Math.cos(this.tide) * 14) * dt, y: f.y + (Math.sin(f.a) * f.v + Math.sin(this.tide) * 14) * dt }, 14);
    f.x = next.x;
    f.y = next.y;
    for (const r of this.rocks) pushOut(f, r, r.r + 6);
    this.hold(f, before, dt);
  }

  /** The net holds a fish on the side where it was; gold jumps over it when it is tight, an eel slips through when it is slack. */
  private hold(f: Fish, before: CrewPoint, dt: number): void {
    f.freeMs = Math.max(0, f.freeMs - dt * 1000);
    if (f.freeMs > 0) return;
    let touches = false;
    this.nets.forEach((net, n) => {
      for (let i = 0; i < net.length - 1; i++) {
        const [a, b] = [net[i], net[i + 1]];
        const long = far(a, b);
        if (long < 0.5) continue;
        const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long];
        const along = (f.x - a.x) * ux + (f.y - a.y) * uy;
        if (along < -3 || along > long + 3) continue;
        // The side it was on, seen from where the net was.
        const was = Math.sign((b.ox - a.ox) * (before.y - a.oy) - (b.oy - a.oy) * (before.x - a.ox)) || 1;
        const side = (ux * (f.y - a.y) - uy * (f.x - a.x)) * was;
        if (side > 9 || side < -26) continue;
        touches = true;
        const passes = f.kind === "gold" ? this.tight[n] : f.kind === "eel" && !this.tight[n] && f.slipMs > SLIP_MS;
        if (passes) {
          f.freeMs = 700;
          f.slipMs = 0;
          const jump = 34 * -was;
          f.x += -uy * jump;
          f.y += ux * jump;
          return;
        }
        f.x += -uy * was * (9 - side);
        f.y += ux * was * (9 - side);
      }
    });
    f.slipMs = touches ? f.slipMs + dt * 1000 : Math.max(0, f.slipMs - dt * 400);
  }

  private close(): void {
    this.opened = false;
    const shape = this.nets.flat();
    const caught = this.fish.filter((f) => insideShape(f, shape));
    const { kind, count, without } = this.order;
    const got = caught.filter((f) => f.kind === kind).length;
    const wrong = without ? caught.filter((f) => f.kind === without).length : 0;
    const full = got >= count;
    const xp = this.pay(Math.min(got, count) * WORTH[kind] * (full ? 1.5 : 1) * Math.max(0, 1 - 0.4 * wrong));
    for (const f of caught) Object.assign(f, this.newFish(f.kind, f.school, this.fromSea()), { id: this.newId() });
    if (got === 0) {
      this.raise(-0.3);
      this.tell(caught.length === 0 ? "The net is empty" : `No ${kind} in the net`, false);
    } else {
      this.raise(wrong > 0 ? -0.5 : full ? 1 : 0.15);
      this.tell(`${got} of ${count} ${kind}${wrong > 0 ? `, but ${wrong} ${without} with it` : ""}: +${xp} XP`, full && wrong === 0);
    }
    // The same order goes on when nothing of it was caught.
    if (got > 0) this.newOrder();
  }

  private newOrder(): void {
    const kind = this.pick(FISH_KINDS);
    const count = kind === "silver" ? Math.round(this.random(3.5, 5 + this.tempo * 0.45)) : Math.round(this.random(1.6, 2.4 + this.tempo * 0.12));
    const others = FISH_KINDS.filter((k) => k !== kind);
    this.order = { kind, count, without: this.tempo < 2 ? null : this.pick(others) };
  }

  private fromSea(): CrewPoint {
    const along = this.world.random();
    return this.pick([{ x: 20, y: along * this.size.height }, { x: this.size.width - 20, y: along * this.size.height }, { x: along * this.size.width, y: 20 }, { x: along * this.size.width, y: this.size.height - 20 }]);
  }

  private newFish(kind: FishKind, school: number, at: CrewPoint): Fish {
    return { ...this.inside(at, 16), id: this.newId(), kind, school, a: this.random(-3, 3), v: 50, breath: 1, slipMs: 0, freeMs: 0 };
  }

  protected view() {
    return {
      nets: this.nets.map((net) => net.flatMap((n) => [tenth(n.x), tenth(n.y)])),
      tight: this.tight,
      fish: this.fish.map((f) => ({ id: f.id, x: tenth(f.x), y: tenth(f.y), a: Math.round(f.a * 10) / 10, kind: f.kind })),
      order: this.order,
      tide: tenth(this.tide),
    };
  }
}

function pushOut(at: CrewPoint, from: CrewPoint, room: number): void {
  const d = far(at, from);
  if (d >= room || d === 0) return;
  at.x = from.x + ((at.x - from.x) / d) * room;
  at.y = from.y + ((at.y - from.y) / d) * room;
}

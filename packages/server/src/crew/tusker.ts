import { SHOUT_CLOSE, SHOUT_FAR, type CrewPoint, type TuskerScene } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, between, far, tenth, towards, turn } from "./crewJob";

const BOAR_RADIUS = 18;
export const LIVING = "Living Tree";
export const DEAD = "Dead Tree";
const LIVING_RADIUS = 20;
const DEAD_RADIUS = 12;
const STUMP = "Fallen Tree";
const STUMP_RADIUS = 9;
const MUD_RADIUS = 48;
/** After a shout nobody can shout for so long (ms). */
const BREATH_MS = 700;
/** Without a tree for so long the boar loses interest, and the charge is lost. */
const BORED_MS = 9000;
const MUD_MS = 2200;
const DAZED_MS = 2200;

interface Boar extends CrewPoint {
  a: number;
}
interface Tree extends CrewPoint {
  id: string;
  alive: boolean;
}

/**
 * Tusker (see Crew jobs in docs/DESIGN.md): a boar charges at who shouted last. The crew leads it through dead trees, and into
 * the mud to be paid.
 */
export class Tusker extends CrewJob<"tusker"> {
  boar: Boar = { x: 0, y: 0, a: 0 };
  state: TuskerScene["boar"]["state"] = "calm";
  prey: string | null = null;
  trees: Tree[] = [];
  mud: { x: number; y: number; r: number }[] = [];
  /** Trees that fell in this charge. */
  felled = 0;
  private pot = 0;
  /** What a tree is worth now, by how late the last shout was: 0 to 1. */
  private nerve = 0;
  private fallen: { x: number; y: number; a: number }[] = [];
  private stumps: string[] = [];
  /** Who shouted last, the newest at the end: they have to wait for the others. */
  private shouted: string[] = [];
  private shoutAt = -Infinity;
  private treeAt = 0;
  private restMs = 0;
  private shouts: { id: number; x: number; y: number; at: number }[] = [];

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "tusker", ids);
  }

  override prepare(): void {
    super.prepare();
    this.boar = { x: 80, y: this.size.height - 90, a: -0.6 };
    this.grow();
  }

  get speed(): number {
    return 225 + 6 * this.tempo + 20 * this.felled;
  }
  /** Radians per second: a fast boar needs a wide turn. */
  get agility(): number {
    return Math.max(1.3, 3.6 - 0.2 * this.felled);
  }

  /** Who can shout now: who did not since all the others. */
  get ready(): string[] {
    if (this.state !== "calm" && this.state !== "charge") return [];
    const crew = this.crew.map((p) => p.id);
    const waiting = this.shouted.filter((id) => crew.includes(id)).slice(-(crew.length - 1));
    return crew.filter((id) => !waiting.includes(id));
  }

  override key(id: string, pressed: boolean): void {
    const player = this.crew.find((p) => p.id === id);
    if (!pressed || !player || !this.ready.includes(id) || this.now - this.shoutAt < BREATH_MS) return;
    const prey = this.crew.find((p) => p.id === this.prey);
    this.nerve = this.state === "charge" && prey ? between((SHOUT_FAR - far(this.boar, prey)) / (SHOUT_FAR - SHOUT_CLOSE), 0, 1) : 0.3;
    if (this.state === "calm") this.treeAt = this.now;
    this.state = "charge";
    this.prey = id;
    this.shoutAt = this.now;
    this.shouted = [...this.shouted.filter((other) => other !== id), id];
    this.shouts.push({ id: this.newId(), x: tenth(player.x), y: tenth(player.y), at: this.now });
  }

  protected run(dtMs: number, crew: Ball[]): void {
    this.shouts = this.shouts.filter((s) => this.now - s.at < 600);
    if (this.state === "mud" || this.state === "dazed") {
      this.restMs -= dtMs;
      if (this.restMs > 0) return;
      this.state = "calm";
      this.grow();
      return;
    }
    if (this.state !== "charge") return;
    const prey = crew.find((p) => p.id === this.prey);
    if (!prey) return this.lose("The boar has nobody to chase");
    this.step(this.boar, prey, dtMs / 1000);
    const hit = crew.find((p) => far(p, this.boar) < BOAR_RADIUS + p.radius - 3);
    if (hit) {
      hit.vx = Math.cos(this.boar.a) * 700;
      hit.vy = Math.sin(this.boar.a) * 700;
      return this.lose(`The boar got ${hit.name}`);
    }
    const tree = this.touched(this.boar, this.trees);
    if (tree?.alive) return this.lose("A living tree does not break");
    if (tree) this.fell(tree);
    if (this.mud.some((m) => far(m, this.boar) < m.r)) return this.wallow();
    if (this.now - this.treeAt > BORED_MS) this.lose("The boar loses interest");
  }

  /** The boar goes on after its prey. */
  private step(boar: Boar, prey: CrewPoint, dt: number): void {
    const most = this.agility * dt;
    boar.a += between(turn(boar.a, towards(boar, prey)), -most, most);
    const at = this.inside({ x: boar.x + Math.cos(boar.a) * this.speed * dt, y: boar.y + Math.sin(boar.a) * this.speed * dt }, BOAR_RADIUS);
    boar.x = at.x;
    boar.y = at.y;
  }

  private touched(boar: CrewPoint, trees: readonly Tree[]): Tree | undefined {
    return trees.find((t) => far(t, boar) < BOAR_RADIUS + (t.alive ? LIVING_RADIUS - 4 : DEAD_RADIUS));
  }

  /** What happens when the boar goes on after somebody who walks like this, for the bots: the trees that fall, and how it ends. */
  foresee(from: CrewPoint, walk: { vx: number; vy: number }, seconds: number): { felled: number; end: "tree" | "mud" | "hit" | null; after: number; closest: number } {
    const boar = { ...this.boar };
    const prey = { ...from };
    let left = this.trees;
    let felled = 0;
    let closest = Infinity;
    for (let t = 0; t < seconds; t += 0.05) {
      Object.assign(prey, this.inside({ x: prey.x + walk.vx * 0.05, y: prey.y + walk.vy * 0.05 }, 10));
      this.step(boar, prey, 0.05);
      closest = Math.min(closest, far(boar, prey));
      if (closest < BOAR_RADIUS + 10) return { felled, end: "hit", after: t, closest };
      const tree = this.touched(boar, left);
      if (tree?.alive) return { felled, end: "tree", after: t, closest };
      if (tree) {
        felled++;
        left = left.filter((o) => o !== tree);
      }
      if (this.mud.some((m) => far(m, boar) < m.r)) return { felled, end: "mud", after: t, closest };
    }
    return { felled, end: null, after: seconds, closest };
  }

  private fell(tree: Tree): void {
    this.felled++;
    this.treeAt = this.now;
    this.pot += this.felled * (0.1 + 0.9 * this.nerve);
    this.trees = this.trees.filter((t) => t !== tree);
    this.world.remove(tree.id);
    this.fallen.push({ x: tenth(tree.x), y: tenth(tree.y), a: tenth(this.boar.a) });
    this.stumps.push(this.block(STUMP, tree, STUMP_RADIUS));
  }

  private wallow(): void {
    // A bigger crew has more forest, and is not worth more for that.
    const xp = this.pay(this.pot * (1 - 0.15 * (this.crew.length - 2)));
    if (this.felled > 0) this.tell(`Into the mud with ${this.felled} ${this.felled === 1 ? "tree" : "trees"}: +${xp} XP`);
    if (this.felled >= 3) this.raise(Math.min(2, this.felled * 0.3));
    this.rest("mud", MUD_MS);
  }

  private lose(text: string): void {
    this.tell(text, false);
    this.raise(-0.6);
    this.rest("dazed", DAZED_MS);
  }

  private rest(state: "mud" | "dazed", ms: number): void {
    this.state = state;
    this.restMs = ms;
    this.prey = null;
    this.shouted = [];
    this.pot = 0;
  }

  /** Another forest, for the next charge. */
  private grow(): void {
    for (const id of [...this.trees.map((t) => t.id), ...this.stumps]) this.world.remove(id);
    this.trees = [];
    this.stumps = [];
    this.fallen = [];
    this.felled = 0;
    const crew = this.crew;
    const taken: (CrewPoint & { r?: number })[] = [{ ...this.boar, r: 50 }, ...crew.map((p) => ({ x: p.x, y: p.y, r: 10 }))];
    this.mud = [{ ...this.spot(taken, 130, 90), r: MUD_RADIUS }];
    taken.push(...this.mud);
    const plant = (alive: boolean) => {
      const at = this.spot(taken, alive ? 40 : 85, 62);
      taken.push({ ...at, r: alive ? 26 : 8 });
      this.trees.push({ ...at, alive, id: this.block(alive ? LIVING : DEAD, at, alive ? LIVING_RADIUS : DEAD_RADIUS) });
    };
    for (let i = 0; i < 8 + crew.length * 2; i++) plant(false);
    for (let i = 0; i < 5 + Math.round(this.tempo / 2); i++) plant(true);
  }

  protected view() {
    return {
      boar: { x: tenth(this.boar.x), y: tenth(this.boar.y), a: Math.round(this.boar.a * 100) / 100, state: this.state },
      prey: this.prey,
      ready: this.ready,
      mud: this.mud,
      fallen: this.fallen,
      pot: tenth(this.pot),
      trees: this.felled,
      shouts: this.shouts,
    };
  }
}

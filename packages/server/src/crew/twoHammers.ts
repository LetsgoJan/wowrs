import { HAMMER_HIT_MS, HAMMER_LANES, HAMMER_PERFECT_MS, type HammerNote } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { QuestWorld } from "../quests";
import { CrewJob, between, tenth } from "./crewJob";

/** So many bars of notes, then rest until the last smith played them, and the roles change. */
const PHRASE = 8;
const SLOTS = 16;
/** A blow can arrive this late (ms): the player saw the notes a bit in the past, and its message was on its way. */
const LATE_MS = 550;
/** So many pairs make a blade. */
const BLADE = 60;

/**
 * Two Hammers (see Crew jobs in docs/DESIGN.md): the game makes notes for the first smith, and what that one strikes are the
 * notes of the next, a bar later. Only what every smith strikes right counts.
 */
export class TwoHammers extends CrewJob<"hammers"> {
  notes: HammerNote[] = [];
  private bars: { at: number; ms: number }[] = [];
  /** The bar that is made next: its number in the phrase, and when it begins. */
  private bar = 0;
  private nextAt: number | null = null;
  private barMs = 0;
  private lastHit = new Map<string, number>();
  private row = 0;
  private best = 0;
  private made = 0;
  private rotate = false;

  constructor(world: QuestWorld, ids: string[]) {
    super(world, "hammers", ids);
  }

  protected override place(p: Ball, i: number, of: number): void {
    p.x = (this.size.width * (i + 0.5)) / of;
    p.y = this.size.height - 45;
  }

  protected run(_dtMs: number, crew: Ball[]): void {
    crew.forEach((p, i) => {
      p.footing = 0;
      this.place(p, i, crew.length);
    });
    // Who left is out of the row: the next phrase goes on without it.
    if (crew.length < this.ids.length) {
      this.ids = crew.map((p) => p.id);
      this.startPhrase();
    }
    this.nextAt ??= this.now + 2500;
    this.compose(crew.length);
    for (const note of this.notes) {
      if (note.done || this.now <= note.beat + HAMMER_HIT_MS + LATE_MS) continue;
      note.done = "miss";
      if (!note.spoiled) this.breakRow();
    }
    this.notes = this.notes.filter((n) => this.now < n.beat + (n.done === "hit" ? 100 : HAMMER_HIT_MS + LATE_MS + 300));
    this.bars = this.bars.filter((b) => this.now < b.at + b.ms * this.ids.length + 1000);
  }

  smithOf(id: string): number {
    return this.ids.indexOf(id);
  }

  override hit(id: string, lane: number, seen: number): void {
    const smith = this.ids.indexOf(id);
    const at = between(seen, this.now - LATE_MS, this.now + 100);
    if (smith < 0 || at < (this.lastHit.get(id) ?? 0)) return;
    this.lastHit.set(id, at);
    const near = this.notes.filter((n) => n.smith === smith && !n.done && Math.abs(n.beat - at) <= HAMMER_HIT_MS).sort((a, b) => Math.abs(a.beat - at) - Math.abs(b.beat - at));
    const note = near.find((n) => n.lane === lane) ?? near[0];
    if (!note) return this.breakRow(); // a blow in the air: who strikes all the time hits nothing
    note.done = "hit";
    const spoiled = note.spoiled === true || note.lane !== lane;
    if (note.lane !== lane && !note.spoiled) this.breakRow();
    if (smith < this.ids.length - 1) {
      this.notes.push({ id: this.newId(), smith: smith + 1, lane, at: at + this.barMs, beat: note.beat + this.barMs, ...(spoiled ? { spoiled: true as const } : {}) });
    } else if (!spoiled) {
      this.succeed(Math.abs(note.beat - at) <= HAMMER_PERFECT_MS ? 1 : 0.6);
    }
  }

  private succeed(quality: number): void {
    this.row++;
    this.best = Math.max(this.best, this.row);
    this.pay(quality * Math.min(4, 1 + this.row / 25));
    this.raise(0.015);
    if (++this.made % BLADE > 0) return;
    this.pay(20);
    this.raise(0.7);
    this.tell("The blade is done");
  }

  private breakRow(): void {
    if (this.row >= 10) this.tell(`The row breaks at ${this.row}`, false);
    this.row = 0;
    this.raise(-0.25);
  }

  private startPhrase(): void {
    this.bar = 0;
    this.nextAt = null;
    this.notes = [];
    this.bars = [];
    this.rotate = false;
  }

  /** Makes the bars that come near. The roles change when the first bar of a phrase is made: the last smith is done by then. */
  private compose(smiths: number): void {
    while (this.nextAt! < this.now + (this.bar === 0 ? 1.5 : 2.3) * (this.barMs || 1500)) {
      if (this.bar === 0) {
        // All bars of a phrase are as long: the smiths play them over each other.
        this.barMs = (4 * 60_000) / (84 + 8 * this.tempo);
        if (this.rotate) this.ids.push(this.ids.shift()!);
        this.rotate = true;
      }
      const at = this.nextAt!;
      this.bars.push({ at, ms: this.barMs });
      if (this.bar < PHRASE) this.write(at);
      this.nextAt = at + this.barMs;
      this.bar = (this.bar + 1) % (PHRASE + smiths + 1);
    }
  }

  /** A new pattern for a bar: more notes, also between the beats, and more at the same time when the tempo is higher. */
  private write(at: number): void {
    let lane = Math.floor(this.random(0, HAMMER_LANES));
    for (let slot = 0; slot < SLOTS; slot++) {
      const chance = slot % 4 === 0 ? 0.92 : slot % 2 === 0 ? 0.3 + 0.05 * this.tempo : Math.max(0, this.tempo - 4) * 0.06;
      if (this.world.random() >= chance) continue;
      lane = (lane + 1 + Math.floor(this.random(0, HAMMER_LANES - 1))) % HAMMER_LANES;
      const beat = at + (slot * this.barMs) / SLOTS;
      this.notes.push({ id: this.newId(), smith: 0, lane, at: beat, beat });
      if (slot % 4 === 0 && this.world.random() < (this.tempo - 3) * 0.05) this.notes.push({ id: this.newId(), smith: 0, lane: (lane + 2) % HAMMER_LANES, at: beat, beat });
    }
  }

  protected view() {
    return { notes: this.notes.map((n) => ({ ...n, at: tenth(n.at), beat: tenth(n.beat) })), bars: this.bars.map((b) => ({ at: tenth(b.at), ms: tenth(b.ms) })), row: this.row, best: this.best, blade: (this.made % BLADE) / BLADE };
  }
}

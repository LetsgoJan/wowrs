import { WOODCUTTING, woodRingRadius, type WoodcuttingView } from "@prymoris/shared";
import type { JobFactory, JobGame, JobOutcome, WorkSpot } from "./jobs";
import type { Random } from "./world";

/** Woodcutting: chop at the moment the shrinking ring reaches the trunk (see Jobs in docs/DESIGN.md). */

/** Whether the ring, this long after it started to shrink, was within the window of the trunk's edge in the last graceMs. */
export function isGoodChop(shrinkingMs: number, trunkRadius: number): boolean {
  for (let back = 0; back <= WOODCUTTING.graceMs; back += 5) {
    const radius = woodRingRadius(shrinkingMs - back);
    if (radius !== null && Math.abs(radius - trunkRadius) <= WOODCUTTING.window) return true;
  }
  return false;
}

export class ChoppingGame implements JobGame {
  /** Since this ring came: first it waits, then it shrinks. */
  private elapsed = 0;
  private waitMs: number;
  private ring = 0;
  /** The ring before this one shrank to nothing, without E: E may still be in time for it (the ping). */
  private afterMissedRing = false;
  private chops = 0;

  constructor(
    private tree: WorkSpot,
    private random: Random,
    private onEnd: (outcome: "success" | "fail" | "stopped") => void,
  ) {
    this.waitMs = this.newWait();
  }

  private newWait(): number {
    return Math.round(this.random() * WOODCUTTING.maxWaitMs);
  }

  private nextRing(elapsed: number, afterMissedRing: boolean): void {
    this.elapsed = elapsed;
    this.afterMissedRing = afterMissedRing;
    this.waitMs = this.newWait();
    this.ring++;
  }

  tick(dtMs: number): JobOutcome {
    this.elapsed += dtMs;
    while (this.elapsed > this.waitMs + WOODCUTTING.cycleMs) this.nextRing(this.elapsed - this.waitMs - WOODCUTTING.cycleMs, true);
    return null;
  }

  key(pressed: boolean): JobOutcome {
    if (!pressed) return null;
    const { radius } = this.tree;
    const good = isGoodChop(this.elapsed - this.waitMs, radius) || (this.afterMissedRing && isGoodChop(WOODCUTTING.cycleMs + this.elapsed, radius));
    // A new ring, so pressing fast does not chop more than once per ring.
    this.nextRing(0, false);
    this.chops = good ? this.chops + 1 : 0;
    return this.chops >= WOODCUTTING.chops ? "success" : null;
  }

  view(): WoodcuttingView {
    return { job: "woodcutting", x: this.tree.x, y: this.tree.y, radius: this.tree.radius, chops: this.chops, ring: this.ring, waitMs: this.waitMs };
  }

  end(outcome: "success" | "fail" | "stopped"): void {
    this.onEnd(outcome);
  }
}

const key = (spot: { x: number; y: number }) => `${spot.x},${spot.y}`;

/** The choppable trees of a map: one chopper per tree, and felled trees are stumps for a while. */
export class Forest {
  /** Felled trees: ms until they grow back. */
  private stumps = new Map<string, { x: number; y: number; msLeft: number }>();
  private busy = new Set<string>();

  constructor(private random: Random) {}

  tick(dtMs: number): void {
    for (const [k, s] of this.stumps) {
      s.msLeft -= dtMs;
      if (s.msLeft <= 0) this.stumps.delete(k);
    }
  }

  /** What everybody sees: the stumps. */
  state(): { x: number; y: number }[] {
    return [...this.stumps.values()].map(({ x, y }) => ({ x, y }));
  }

  /** Can a player start chopping this tree (no stump, and nobody is chopping it)? */
  isFree(spot: WorkSpot): boolean {
    return !this.stumps.has(key(spot)) && !this.busy.has(key(spot));
  }

  readonly factory: JobFactory = (spot) => {
    const k = key(spot);
    if (!this.isFree(spot)) return null;
    this.busy.add(k);
    return new ChoppingGame(spot, this.random, (outcome) => {
      this.busy.delete(k);
      if (outcome === "success") this.stumps.set(k, { x: spot.x, y: spot.y, msLeft: WOODCUTTING.stumpMs });
    });
  };
}

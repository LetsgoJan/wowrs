import { WOODCUTTING, woodRingRadius, type WoodcuttingView } from "@prymoris/shared";
import type { JobFactory, JobGame, JobOutcome, WorkSpot } from "./jobs";

/** Woodcutting: chop at the moment the shrinking ring reaches the trunk (see Jobs in docs/DESIGN.md). */

/** Whether the ring is within the window of the trunk's edge at some moment of the last graceMs. */
export function isGoodChop(elapsedMs: number, trunkRadius: number): boolean {
  for (let back = 0; back <= WOODCUTTING.graceMs; back += 5) {
    if (elapsedMs - back < 0) break;
    if (Math.abs(woodRingRadius(elapsedMs - back) - trunkRadius) <= WOODCUTTING.window) return true;
  }
  return false;
}

export class ChoppingGame implements JobGame {
  /** Since the ring started at its full size. */
  private elapsed = 0;
  private chops = 0;
  private swings = 0;

  constructor(
    private tree: WorkSpot,
    private onEnd: (outcome: "success" | "fail" | "stopped") => void,
  ) {}

  tick(dtMs: number): JobOutcome {
    this.elapsed += dtMs;
    return null;
  }

  key(pressed: boolean): JobOutcome {
    if (!pressed) return null;
    const good = isGoodChop(this.elapsed, this.tree.radius);
    // The ring starts again, so pressing fast does not chop more than once per ring.
    this.elapsed = 0;
    this.swings++;
    if (good) this.chops++;
    return this.chops >= WOODCUTTING.chops ? "success" : null;
  }

  view(): WoodcuttingView {
    return { job: "woodcutting", x: this.tree.x, y: this.tree.y, radius: this.tree.radius, chops: this.chops, swings: this.swings };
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
    return new ChoppingGame(spot, (outcome) => {
      this.busy.delete(k);
      if (outcome === "success") this.stumps.set(k, { x: spot.x, y: spot.y, msLeft: WOODCUTTING.stumpMs });
    });
  };
}

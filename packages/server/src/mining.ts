import { MINING, crackAngle, type CrackSide, type MiningView, type MoveInput } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { JobFactory, JobGame, JobOutcome, Jobs, WorkSpot } from "./jobs";
import type { Random } from "./world";

/** Mining: run into an ore rock on the side of its glowing crack (see Jobs in docs/DESIGN.md). */

/** The smallest difference between two angles (radians), 0 to PI. */
export function angleDifference(a: number, b: number): number {
  const d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

/** Whether a point of contact (angle from the rock's center) is on the side of the crack. */
export function hitsCrack(contactAngle: number, crack: CrackSide): boolean {
  return angleDifference(contactAngle, crackAngle(crack)) <= MINING.hitAngle;
}

interface Rock {
  spot: WorkSpot;
  /** The side of the crack; null while it is empty. */
  crack: CrackSide | null;
  emptyMsLeft: number;
  /** The player mining it. */
  miner: string | null;
}

export class MiningGame implements JobGame {
  private hits = 0;

  constructor(
    private rock: Rock,
    private random: Random,
    private onEnd: (outcome: "success" | "fail" | "stopped") => void,
  ) {}

  tick(): JobOutcome {
    return null;
  }

  key(): JobOutcome {
    return null;
  }

  bump(angle: number): JobOutcome {
    if (this.rock.crack === null || !hitsCrack(angle, this.rock.crack)) return null;
    this.hits++;
    if (this.hits >= MINING.hits) return "success";
    // The crack moves to another side.
    const others = ([0, 1, 2, 3] as const).filter((s) => s !== this.rock.crack);
    this.rock.crack = others[Math.min(2, Math.floor(this.random() * 3))];
    return null;
  }

  view(): MiningView {
    const { x, y, radius } = this.rock.spot;
    return { job: "mining", x, y, radius, hits: this.hits };
  }

  end(outcome: "success" | "fail" | "stopped"): void {
    this.onEnd(outcome);
  }
}

/** The ore rocks of a map: their cracks, who mines which, and which are empty. */
export class Quarry {
  private rocks: Rock[];
  /** Per player: the rock it touched after its last step, to see when it starts touching one. */
  private touching = new Map<string, Rock | null>();

  constructor(
    spots: readonly WorkSpot[],
    private random: Random,
  ) {
    this.rocks = spots.map((spot) => ({ spot, crack: this.randomSide(), emptyMsLeft: 0, miner: null }));
  }

  private randomSide(): CrackSide {
    return Math.min(3, Math.floor(this.random() * 4)) as CrackSide;
  }

  tick(dtMs: number): void {
    for (const r of this.rocks) {
      if (r.crack !== null) continue;
      r.emptyMsLeft -= dtMs;
      if (r.emptyMsLeft <= 0) r.crack = this.randomSide();
    }
  }

  /**
   * After a movement step of a player: when it starts touching an ore rock while moving towards
   * it, that is a bump for the jobs (it starts mining, or is a hit when it is on the crack).
   */
  moved(player: Ball, input: MoveInput, jobs: Jobs): void {
    const rock = this.rocks.find((r) => Math.hypot(player.x - r.spot.x, player.y - r.spot.y) <= player.radius + r.spot.radius + MINING.touchSlack) ?? null;
    const before = this.touching.get(player.id) ?? null;
    this.touching.set(player.id, rock);
    if (!rock || rock === before) return;
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const towards = dx * (rock.spot.x - player.x) + dy * (rock.spot.y - player.y) > 0;
    if (!towards) return;
    jobs.bump(player, rock.spot, Math.atan2(player.y - rock.spot.y, player.x - rock.spot.x));
  }

  /** Forgets a player that left the map. */
  forget(id: string): void {
    this.touching.delete(id);
  }

  /** What everybody sees: the cracks of the rocks, and which are empty. */
  state(): { x: number; y: number; crack: CrackSide | null }[] {
    return this.rocks.map((r) => ({ x: r.spot.x, y: r.spot.y, crack: r.crack }));
  }

  readonly factory: JobFactory = (spot, player) => {
    const rock = this.rocks.find((r) => r.spot.x === spot.x && r.spot.y === spot.y);
    if (!rock || rock.crack === null || rock.miner !== null) return null;
    rock.miner = player.id;
    return new MiningGame(rock, this.random, (outcome) => {
      rock.miner = null;
      if (outcome === "success") {
        rock.crack = null;
        rock.emptyMsLeft = MINING.emptyMs;
      }
    });
  };
}


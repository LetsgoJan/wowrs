import { COOKING, type CookingView } from "@prymoris/shared";
import type { JobFactory, JobGame, JobOutcome } from "./jobs";
import type { Random } from "./world";

/**
 * Cooking: a piece of meat on the fire turns golden brown for a moment; E then cooks it. E before that
 * takes the raw meat off again; no E before it is black burns it (see Jobs in docs/DESIGN.md).
 */
export class CookingGame implements JobGame {
  private elapsed = 0;

  constructor(
    private fire: { x: number; y: number },
    /** When the meat turns golden brown (ms after it went on the fire). */
    private goldenAt: number,
  ) {}

  tick(dtMs: number): JobOutcome {
    this.elapsed += dtMs;
    // No E before it is black: it burns.
    return this.elapsed > this.goldenAt + COOKING.goldenMs + COOKING.graceMs ? "fail" : null;
  }

  key(pressed: boolean): JobOutcome {
    if (!pressed) return null;
    if (this.elapsed < this.goldenAt) return "early";
    return this.elapsed <= this.goldenAt + COOKING.goldenMs + COOKING.graceMs ? "success" : "fail";
  }

  view(): CookingView {
    const golden = this.elapsed >= this.goldenAt;
    return {
      job: "cooking",
      x: this.fire.x,
      y: this.fire.y,
      stage: golden ? "golden" : "raw",
      progress: golden ? 1 : this.elapsed / this.goldenAt,
    };
  }
}

/** Puts a piece of raw meat on the fire of a fireplace: golden brown after a random time. */
export function cookingFactory(random: Random): JobFactory {
  return (spot) => new CookingGame(spot, COOKING.goldenMinMs + random() * (COOKING.goldenMaxMs - COOKING.goldenMinMs));
}

import { BALL_RADIUS, BREWING, brewingValves, type BrewingView, type GameMap } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { JobFactory, JobGame, JobOutcome, WorkSpot } from "./jobs";
import type { Random } from "./world";

/** Brewing: release the whistling valve before the pressure gauge is full (see Jobs in docs/DESIGN.md). */
export class BrewingGame implements JobGame {
  private pressureMs = 0;
  private releases = 0;
  private whistling: number;

  constructor(
    private kettle: { x: number; y: number },
    private valves: { x: number; y: number }[],
    private random: Random,
  ) {
    this.whistling = Math.min(valves.length - 1, Math.floor(random() * valves.length));
  }

  tick(dtMs: number): JobOutcome {
    this.pressureMs += dtMs;
    return this.pressureMs > BREWING.fillMs + BREWING.graceMs ? "fail" : null;
  }

  key(pressed: boolean, player: Ball): JobOutcome {
    if (!pressed) return null;
    const valve = this.valves[this.whistling];
    if (Math.hypot(player.x - valve.x, player.y - valve.y) > BALL_RADIUS + BREWING.touchSlack) return null;
    this.releases++;
    if (this.releases >= BREWING.releases) return "success";
    // The next valve whistles: one of the others.
    const others = this.valves.map((_, i) => i).filter((i) => i !== this.whistling);
    this.whistling = others[Math.min(others.length - 1, Math.floor(this.random() * others.length))];
    this.pressureMs = 0;
    return null;
  }

  view(): BrewingView {
    return {
      job: "brewing",
      x: this.kettle.x,
      y: this.kettle.y,
      valves: this.valves,
      whistling: this.whistling,
      pressure: Math.min(1, this.pressureMs / BREWING.fillMs),
      releases: this.releases,
    };
  }
}

/** Starts the brewing kettle: its valves sit where a ball can reach them. */
export function brewingFactory(map: GameMap, random: Random): JobFactory {
  const valves = new Map<string, { x: number; y: number }[]>();
  return (spot: WorkSpot) => {
    const key = `${spot.x},${spot.y}`;
    if (!valves.has(key)) valves.set(key, brewingValves(map, spot));
    return new BrewingGame(spot, valves.get(key)!, random);
  };
}

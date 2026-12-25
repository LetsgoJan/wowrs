import { SMELTING, type SmeltingView } from "@prymoris/shared";
import type { JobFactory, JobGame, JobOutcome } from "./jobs";

/** Smelting: keep the furnace in the green zone by holding and releasing E (see Jobs in docs/DESIGN.md). */
export class SmeltingGame implements JobGame {
  private temperature = 0;
  private heating = false;
  private greenMs = 0;

  constructor(private furnace: { x: number; y: number }) {}

  tick(dtMs: number): JobOutcome {
    const change = this.heating ? SMELTING.heatPerSecond : -SMELTING.coolPerSecond;
    this.temperature = Math.max(0, this.temperature + (change * dtMs) / 1000);
    if (this.temperature > SMELTING.slag) return "fail";
    if (this.temperature >= SMELTING.greenMin && this.temperature <= SMELTING.greenMax) this.greenMs += dtMs;
    return this.greenMs >= SMELTING.greenMs ? "success" : null;
  }

  key(pressed: boolean): JobOutcome {
    this.heating = pressed;
    return null;
  }

  view(): SmeltingView {
    return {
      job: "smelting",
      x: this.furnace.x,
      y: this.furnace.y,
      temperature: Math.round(this.temperature * 10) / 10,
      progress: Math.min(1, this.greenMs / SMELTING.greenMs),
    };
  }
}

/** Starts the furnace; E that started it does not heat yet (press and hold E again). */
export const smeltingFactory: JobFactory = (spot) => new SmeltingGame(spot);

import { crewFeat, type Feats } from "@prymoris/shared";
import { expect, it } from "vitest";
import type { QuestWorld } from "../quests";
import { testPlayer } from "../testBalls";
import { CrewJob } from "./crewJob";

class TestJob extends CrewJob<"net"> {
  protected run(): void {}
  protected view() {
    return {} as never;
  }
  work(points: number, steps: number): void {
    if (points > 0) this.pay(points);
    this.raise(steps);
  }
}

it("keeps the highest tempo of the crew for the progression board, from the first good work on", () => {
  const crew = [testPlayer("a", 0, 0), testPlayer("b", 0, 0)];
  const world = { ball: (id: string) => crew.find((p) => p.id === id), tell: () => {}, time: () => 0 } as unknown as QuestWorld;
  const job = new TestJob(world, "net", ["a", "b"]);
  const tempos = () => crew.map((p) => (p.feats as Feats | undefined)?.[crewFeat("net")]);
  job.work(0, 1); // the tempo alone is no work
  expect(tempos()).toEqual([undefined, undefined]);
  job.work(1, 2.5); // 6.5
  expect(tempos()).toEqual([6, 6]);
  job.work(1, -4);
  expect(tempos()).toEqual([6, 6]);
  job.work(1, 20);
  expect(tempos()).toEqual([10, 10]);
});

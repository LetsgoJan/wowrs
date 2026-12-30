import { CREW_JOBS, TICK_MS } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { Game } from "../game";
import { seeded } from "../solo/testSolo";
import { crewProgress } from "./testCrew";
import { CREW_XP_PER_HOUR } from "./xpLimit";

function gameWith(...ids: string[]): { game: Game; run: (ms: number) => void } {
  const game = new Game(seeded(1));
  for (const id of ids) game.addPlayer(id, `Player ${id}`, { progress: { ...crewProgress("whip") } });
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += TICK_MS) game.tick(TICK_MS);
  };
  return { game, run };
}

describe("crews", () => {
  it("begins when two wait and one says so, on a field of its own, and brings everybody back to where it stood", () => {
    const { game, run } = gameWith("a", "b", "c");
    const town = game.worldOf("a")!;
    const stood = (["a", "b"] as const).map((id) => ({ x: town.player(id)!.x, y: town.player(id)!.y }));
    game.crews.join("a", "whip");
    game.crews.join("b", "whip");
    run(3000);
    expect(game.crews.runs).toEqual([]);
    game.crews.join("a", "whip");
    run(3000);
    expect(game.crews.jobOf("a")).toBeDefined();
    expect(game.crews.jobOf("a")).toBe(game.crews.jobOf("b"));
    expect(game.worldOf("c")).toBe(town);
    // Who is saved meanwhile is saved at home.
    expect(game.worldOf("a")!.progress("a")).toMatchObject({ mapId: "town", position: stood[0] });
    const [[ids, state]] = [...game.takeCrewStates()];
    expect(ids).toEqual(["a", "b"]);
    expect(state).toMatchObject({ private: "whip", crew: { job: "whip" } });

    game.crews.leave("a");
    run(4000);
    // One player is no crew: the other goes home too.
    expect(game.crews.runs).toEqual([]);
    for (const [i, id] of (["a", "b"] as const).entries()) {
      expect(game.worldOf(id)).toBe(town);
      expect(town.player(id)).toMatchObject(stood[i]);
      expect(town.player(id)!.footing).toBeUndefined();
    }
  });

  it("refuses who has another element, and forgets who left the game", () => {
    const { game, run } = gameWith("a", "b");
    game.crews.join("a", "net");
    game.crews.join("a", "net", true);
    run(3000);
    expect(game.crews.runs).toEqual([]);
    game.crews.join("a", "whip");
    game.removePlayer("a");
    game.crews.join("b", "whip");
    game.crews.join("b", "whip");
    run(3000);
    expect(game.crews.runs).toEqual([]);
  });

  it("keeps how a job went and who did it, without the helper", () => {
    const { game, run } = gameWith("a");
    game.crews.join("a", "whip", true);
    run(30_000);
    const { xp } = game.crews.jobOf("a")!;
    expect(game.crews.takeFinished()).toEqual([]);
    expect(game.crews.takeFinished(true)).toHaveLength(1);
    game.crews.leave("a");
    run(3000);
    const results = game.crews.takeFinished();
    expect(results).toMatchObject([{ job: "whip", helpers: 1, players: [{ name: "Player a" }] }]);
    expect(results[0].players[0].xp).toBeGreaterThanOrEqual(xp);
    expect(results[0].durationMs).toBeGreaterThan(15_000);
    expect(results[0].players[0].durationMs).toBeLessThanOrEqual(results[0].durationMs);
    expect(game.crews.takeFinished()).toEqual([]);
  });

  it("gives no more XP than the limit of an hour", () => {
    const { game, run } = gameWith();
    game.addPlayer("a", "Player a", { progress: crewProgress("lanterns") });
    game.crews.limit.take("Player a", CREW_XP_PER_HOUR);
    game.crews.join("a", "lanterns", true);
    const before = game.worldOf("a")!.player("a")!.elementXp.air;
    // Only the helper plays, so it can take a while until a lantern pays.
    for (let ms = 0; ms < 300_000 && !game.crews.jobOf("a")?.xp; ms += 1000) run(1000);
    expect(game.crews.jobOf("a")!.xp).toBeGreaterThan(0);
    expect(game.worldOf("a")!.player("a")!.elementXp.air).toBe(before);
  });

  it("lets nobody recall out of a field", () => {
    const { game, run } = gameWith("a");
    game.crews.join("a", "whip", true);
    run(3000);
    game.startRecall("a");
    expect(game.worldOf("a")!.player("a")!.recalling).toBeUndefined();
  });

  it("starts every job with a helper", () => {
    for (const job of CREW_JOBS) {
      const game = new Game(seeded(2));
      game.addPlayer("a", "Player a", { progress: crewProgress(job) });
      game.crews.join("a", job, true);
      for (let t = 0; t < 4000; t += TICK_MS) game.tick(TICK_MS);
      expect(game.crews.jobOf("a")?.scene()).toMatchObject({ job, crew: ["a", "helper-1"] });
    }
  });
});

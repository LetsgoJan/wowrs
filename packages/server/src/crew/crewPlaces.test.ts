import { BALL_RADIUS, CREW_INFO, CREW_JOBS, CREW_PLACES, TICK_MS } from "@prymoris/shared";
import { expect, it } from "vitest";
import { Game } from "../game";
import { seeded } from "../solo/testSolo";
import { crewProgress } from "./testCrew";

it("begins every crew job at its place, with E, and forgets who walks away", () => {
  const game = new Game(seeded(1));
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += TICK_MS) game.tick(TICK_MS);
  };
  const press = (id: string) => (game.jobKey(id, true), game.jobKey(id, false));
  for (const job of CREW_JOBS) {
    const ids = [`${job}1`, `${job}2`];
    const place = CREW_PLACES[job];
    ids.forEach((id, i) => {
      game.addPlayer(id, `Player ${id}`, { progress: { ...crewProgress(job) } });
      const ball = game.worldOf(id)!.player(id)!;
      expect(ball.element).toBe(CREW_INFO[job].element);
      Object.assign(ball, { x: place.x + (i ? 1 : -1) * 8, y: place.y + place.radius + BALL_RADIUS + 8 });
    });
    const [a, b] = ids;
    press(a);
    expect(game.crews.waitingFor(job)).toEqual([a]);
    Object.assign(game.worldOf(a)!.player(a)!, { y: place.y + place.radius + 200 });
    run(TICK_MS);
    expect(game.crews.waitingFor(job)).toEqual([]);
    Object.assign(game.worldOf(a)!.player(a)!, { y: place.y + place.radius + BALL_RADIUS + 8 });
    press(a);
    press(b);
    expect(game.crews.waitingFor(job)).toEqual([a, b]);
    press(b);
    run(3000);
    expect(game.crews.jobOf(a), job).toBeDefined();
    expect(game.crews.jobOf(a)).toBe(game.crews.jobOf(b));
    for (const id of ids) game.removePlayer(id);
  }
});

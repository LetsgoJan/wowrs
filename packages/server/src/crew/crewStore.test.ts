import { expect, it } from "vitest";
import { CrewStore, type CrewResult } from "./crewStore";

const RESULT: CrewResult = { job: "whip", startedAt: 1000, durationMs: 60_000, helpers: 1, averageTempo: 3.5, topTempo: 6, good: 4, bad: 2, players: [{ name: "Alice", xp: 5000, durationMs: 60_000 }, { name: "Bob", xp: 2000, durationMs: 20_000 }] };

it("keeps how every crew job went and who did it, also after a character got another name", () => {
  const store = new CrewStore(":memory:");
  store.add(RESULT);
  store.add({ ...RESULT, job: "net", players: [RESULT.players[1]] });
  expect(store.all()).toEqual([RESULT, { ...RESULT, job: "net", players: [RESULT.players[1]] }]);
  store.rename("Bob", "Carol");
  expect(store.all().map((r) => r.players.map((p) => p.name))).toEqual([["Alice", "Carol"], ["Carol"]]);
  store.close();
});

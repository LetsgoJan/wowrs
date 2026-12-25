import { expect, it } from "vitest";
import { ARENA_HISTORY_PAGE_SIZE, type ArenaMatch } from "@prymoris/shared";
import { ArenaStore } from "./arenaStore";

const match = (a: string, b: string, endedAt: number): ArenaMatch => ({ mode: "ranked", levels: "balanced", stake: 0, fighters: [{ name: a, rating: 1030, change: 30 }, { name: b, rating: 970, change: -30 }], winner: 0, durationMs: 21_500, endedAt });

it("keeps every match, the newest first, a page at a time", () => {
  const store = new ArenaStore(":memory:");
  expect(store.page(0)).toEqual({ page: 0, pages: 1, matches: [] });
  for (let i = 0; i <= ARENA_HISTORY_PAGE_SIZE; i++) store.add(match("Al", "Bo", i));
  const first = store.page(0);
  expect([first.pages, first.matches.length, first.matches[0].endedAt]).toEqual([2, ARENA_HISTORY_PAGE_SIZE, ARENA_HISTORY_PAGE_SIZE]);
  expect(store.page(99)).toEqual({ page: 1, pages: 2, matches: [match("Al", "Bo", 0)] });
});

it("follows a character to its new name", () => {
  const store = new ArenaStore(":memory:");
  store.add(match("Al", "Bo", 1));
  store.add(match("Bo", "Cy", 2));
  store.rename("Bo", "Di");
  expect(store.page(0).matches.map((m) => m.fighters.map((f) => f.name))).toEqual([["Di", "Cy"], ["Al", "Di"]]);
});

import { describe, expect, it, vi } from "vitest";
import { DEV_NAME, ELEMENTS, type ArenaMatch } from "@prymoris/shared";
import { GoalWatch } from "./goalWatch";
import { parseProgress } from "./progress";

const texts = (goals: { text: string }[]) => goals.map((g) => g.text);

describe("reaching goals of the progression board", () => {
  const fresh = () => parseProgress("{}", "earth");

  it("tells every goal once, at the first look after it was reached", () => {
    const watch = new GoalWatch(() => []);
    const progress = fresh();
    expect(watch.look("a", "Ann", progress)).toEqual([]);
    progress.counts = { kills: 99, "kill:Dragon": 1 };
    expect(texts(watch.look("a", "Ann", progress))).toEqual(["Defeat the Dragon."]);
    progress.counts = { kills: 100, "kill:Dragon": 1 };
    expect(watch.look("a", "Ann", progress)).toMatchObject([{ branch: "Disciple", title: "Kills", text: "Defeat 100 monsters." }]);
    expect(watch.look("a", "Ann", progress)).toEqual([]);
  });

  it("does not tell what was done before the player came, nor what is lost and reached again", () => {
    const watch = new GoalWatch(() => []);
    const progress = { ...fresh(), unlockedSpells: [ELEMENTS[0]] };
    expect(watch.look("a", "Ann", progress)).toEqual([]);
    expect(watch.look("a", "Ann", { ...progress, unlockedSpells: [] })).toEqual([]);
    expect(watch.look("a", "Ann", progress)).toEqual([]);
    watch.forget("a");
    expect(watch.look("a", "Ann", progress)).toEqual([]);
  });

  it("reads the matches again only after they changed", () => {
    const won = { mode: "duel", stake: 0, winner: 0, fighters: [{ name: "Ann" }, { name: DEV_NAME }] } as unknown as ArenaMatch;
    const matches: ArenaMatch[] = [];
    const matchesOf = vi.fn(() => matches);
    const watch = new GoalWatch(matchesOf);
    watch.look("a", "Ann", fresh());
    watch.look("a", "Ann", fresh());
    expect(matchesOf).toHaveBeenCalledTimes(1);
    matches.push(won);
    watch.matchesChanged();
    expect(texts(watch.look("a", "Ann", fresh()))).toEqual(["Fight a duel to the end.", "Win a duel.", `Defeat ${DEV_NAME}, the developer of the game, in the arena.`]);
  });
});

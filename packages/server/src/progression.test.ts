import { describe, expect, it } from "vitest";
import { ARENA, BOARD_PLACES, DEV_NAME, FFA_STREAK, FFA_STREAK_NOW, FFA_WINS, TILE_SIZE, TOWN_MAP, type ArenaMatch, type Feats } from "@prymoris/shared";
import { ArenaStore } from "./arenaStore";
import { parseProgress, serializeProgress } from "./progress";
import { matchFeats, noteRanks, progressionFacts } from "./progression";
import { World } from "./world";

const start = () => parseProgress("{}", "earth");
const town = () => new World(() => 0.5, TOWN_MAP, "town");
const pass = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += 50) world.tick(50);
};
const place = (name: string) => {
  const p = BOARD_PLACES.find((b) => b.name === name)!;
  return { x: p.x * TILE_SIZE, y: p.y * TILE_SIZE };
};

describe("what is kept for the board", () => {
  it("is where a player has been, and it is saved", () => {
    const world = town();
    world.addPlayer("a", "Alice", { progress: { ...start(), mapId: "town", position: place("Fishing Village") } });
    pass(world, 1000);
    const saved = parseProgress(serializeProgress(world.progress("a")!), "earth");
    expect(saved.feats).toEqual({ "place:Driftmoor Coast": 1, "place:Fishing Village": 1 });
    // It comes back with the character.
    const again = town();
    again.addPlayer("a", "Alice", { progress: { ...saved, position: null } });
    expect(again.progress("a")!.feats).toEqual(saved.feats);
  });

  it("is what it has had, also in its bank from before", () => {
    const world = town();
    world.addPlayer("a", "Alice", { progress: { ...start(), mapId: "town", inventory: ["fireTalisman", "fish"], equipment: { head: "iceHelmet" }, bank: [{ item: "giantsRing", count: 1 }, null] } });
    pass(world, 1000);
    expect(world.progress("a")!.feats).toEqual({ "item:fireTalisman": 1, "item:iceHelmet": 1, "item:giantsRing": 1 });
  });

  it("is who it defeats in a free for all, and how many in a row", () => {
    const world = town();
    const add = (id: string, name: string, feats?: Feats) => world.addPlayer(id, name, { progress: { ...start(), mapId: "town", position: { x: ARENA.x, y: ARENA.y }, ...(feats ? { feats } : {}) } });
    add("a", "Alice", { [FFA_WINS]: 7, [FFA_STREAK]: 4, [FFA_STREAK_NOW]: 1 });
    add("d", DEV_NAME);
    const defeat = (loser: string, winner: string) => {
      const ball = world.player(loser)!;
      ball.shielded = false;
      ball.rival = { id: winner, msAgo: 0 };
      world.damage(loser, 1e9);
    };
    defeat("d", "a");
    expect(world.progress("a")!.feats).toMatchObject({ [FFA_WINS]: 8, [FFA_STREAK]: 4, [FFA_STREAK_NOW]: 2, beatDev: 1 });
    // A duel is in the match history, not here.
    add("b", "Bob");
    world.player("b")!.fighting = true;
    defeat("b", "a");
    expect(world.progress("a")!.feats![FFA_WINS]).toBe(8);
    add("c", "Cy");
    defeat("a", "c");
    expect(world.deathOf("a")!.progress.feats).not.toHaveProperty(FFA_STREAK_NOW);
    expect(world.deathOf("a")!.progress.feats![FFA_STREAK]).toBe(4);
  });

  it("is the best place ever in a ranking, only in the top 100", () => {
    const feats: Feats = { "rank:kills": 3, "rank:deaths": 20 };
    // Also in a ranking that is not shown now.
    const rows = (rank: number) => [...Array(100).keys()].map((i) => ({ name: i + 1 === rank ? "Al" : `P${i}`, rank: i + 1 })).concat({ name: "Al", rank: 101 }) as never;
    noteRanks([{ name: "Al", feats }], (id) => rows(id === "kills" ? 9 : id === "deaths" ? 12 : id === "kill:Goblin" ? 5 : 0));
    expect(feats).toEqual({ "rank:kills": 3, "rank:deaths": 12, "rank:kill:Goblin": 5 });
  });
});

describe("the matches for the board", () => {
  const match = (mode: "duel" | "ranked", winner: 0 | 1 | null, more: Partial<ArenaMatch> = {}, ratings: [number, number] = [1000, 1000]): ArenaMatch => ({
    mode, levels: "own", stake: 0, winner, durationMs: 1, endedAt: 1,
    fighters: [{ name: "Al", ...(mode === "ranked" ? { rating: ratings[0] + 10, change: 10 } : {}) }, { name: "Bo", ...(mode === "ranked" ? { rating: ratings[1] - 10, change: -10 } : {}) }],
    ...more,
  });

  it("tell the duels, the highest stake that was won, and the most wins in a row", () => {
    const matches = [match("duel", 0, { stake: 50 }), match("ranked", 0), match("duel", null), match("duel", 1, { stake: 900 }), match("duel", 0, { stake: 20 })];
    expect(matchFeats("Al", matches)).toMatchObject({ duels: 4, duelWins: 2, stake: 50, streak: 2, underdog: 0, beatDev: 0, bestRating: 0 });
    expect(matchFeats("Bo", matches)).toMatchObject({ duels: 4, duelWins: 1, stake: 900, streak: 1 });
  });

  it("tell who beat somebody better, and the best rating after the placement matches", () => {
    const ratings: [number, number][] = [[1300, 1000], [1010, 1015], [1020, 1000], [1030, 1000], [1040, 1000], [1035, 1000]];
    const feats = matchFeats("Al", ratings.map((r) => match("ranked", 0, {}, r)));
    expect([feats.underdog, feats.bestRating]).toEqual([1, 1050]);
  });

  it("tell who beat the developer", () => {
    expect(matchFeats("Al", [match("duel", 0, { fighters: [{ name: "Al" }, { name: DEV_NAME }] })]).beatDev).toBe(1);
  });

  it("are found by name, the oldest first", () => {
    const store = new ArenaStore(":memory:");
    const between = (a: string, b: string, endedAt: number) => match("duel", 0, { fighters: [{ name: a }, { name: b }], endedAt });
    store.add(between("Al", "Bo", 1));
    store.add(between("Bo", "Cy", 2));
    store.add(between("Cy", "Al", 3));
    store.rename("Al", "Di");
    expect(store.matchesOf("Di")).toEqual([between("Di", "Bo", 1), between("Cy", "Di", 3)]);
  });
});

it("a character from before the board has its facts too", () => {
  const facts = progressionFacts({ ...start(), unlockedSpells: ["fire"], teleportUnlocked: true }, matchFeats("Al", []));
  expect(facts).toMatchObject({ quest: "none", spells: ["fire"], teleport: true, bankSlots: 0, arena: null, feats: {}, counts: {} });
});

import { describe, expect, it } from "vitest";
import {
  BOSS_ITEMS, CREW_JOBS, SKELETON_COUNTERS, SKELETON_NAMES, SOLO_BOSSES, SOLO_BOSS_COUNTERS, SOLO_BOSS_NAMES, crewFeat, parseCounts,
  BOARD_LANDS, BOARD_PLACES, COINS_EARNED, ELEMENTS, FFA_STREAK, KILLABLE_NPCS, BOSSES, NO_MATCHES, PROGRESSION_BRANCHES, RANKINGS, TALISMAN_ITEMS, TILE_SIZE,
  allStyles, bestiaryOf, doneGoals, boardPlacesAt, emptyStyleXp, itemFeat, killCounter, parseFeats, perElement, placeFeat, placeNameAt, progressionCount, progressionTree, rankFeat, xpForLevel,
  type ProgressionFacts, type ProgressionNode,
} from ".";
import { TOWN_SCENERY } from "./sceneryPlaces";

const facts = (changes: Partial<ProgressionFacts> = {}): ProgressionFacts => ({ styleXp: emptyStyleXp(), counts: {}, feats: {}, tutorial: {}, quest: "none", spells: [], teleport: false, bankSlots: 0, arena: null, matches: NO_MATCHES, ...changes });
const every = (n: ProgressionNode): ProgressionNode[] => [n, ...n.kids.flatMap(every)];
const sub = (f: ProgressionFacts, name: string) => every(progressionTree(f)).find((n) => n.kind === "sub" && n.name === name)!;
const chain = (n: ProgressionNode): ProgressionNode[] => [n, ...n.kids.flatMap(chain)];
const states = (nodes: ProgressionNode[]) => nodes.map((n) => `${n.name} ${n.state}`);

describe("the progression board", () => {
  it("has four branches, and every node its own id", () => {
    const tree = progressionTree(facts());
    expect(tree.kids.map((k) => k.name)).toEqual([...PROGRESSION_BRANCHES]);
    const ids = every(tree).map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("lists the goals that are done, a step with the name of what it is a step of", () => {
    expect(doneGoals(progressionTree(facts()))).toEqual([]);
    const done = doneGoals(progressionTree(facts({ counts: { kills: 1000, "kill:Dragon": 1 }, spells: ["fire"], bankSlots: 10 })));
    expect(done.map((g) => [g.branch, g.title, g.text])).toEqual([
      ["Explorer", "Fire altar", "Unlock the spell of fire at its altar in Frelyord."],
      ["Explorer", "Dragon", "Defeat the Dragon."],
      ["Disciple", "Kills", "Defeat 100 monsters."],
      ["Disciple", "Kills", "Defeat 1,000 monsters."],
      ["Collector", "Bank account", "Open an account at the Banker."],
    ]);
    // Every goal there is can be shown.
    const all = every(progressionTree(facts())).map((n) => ({ ...n, kids: [] as ProgressionNode[] }));
    expect(all.filter((n) => n.goal > 0).every((n) => n.text !== "")).toBe(true);
  });

  it("does not tell a secret that another player found to who did not find it", () => {
    const found = { "place:Pirate Outpost": 1, "item:giantsRing": 1 };
    const secrets = (f: ProgressionFacts) => states(every(progressionTree(f)).filter((n) => n.state === "secret" || n.name === "???" || n.name === "Giant's Ring"));
    const land = (f: ProgressionFacts, name: string) => sub(f, "Lands").kids.find((n) => n.name === name)!.places!.filter((p) => ["???", "Pirate Outpost", "Dragon's Nest"].includes(p.name));
    expect(secrets(facts({ feats: found }))).toEqual(["Giant's Ring done"]);
    expect(land(facts({ feats: found }), "Driftmoor Coast")).toEqual([{ name: "Pirate Outpost", found: true }]);
    expect(land(facts({ feats: found }), "Fire Lands")).toEqual([{ name: "???", found: false }]);
    expect(land(facts({ feats: found, unknown: ["place:Pirate Outpost"] }), "Driftmoor Coast")).toEqual([{ name: "???", found: true }]);
    expect(secrets(facts({ feats: found, unknown: ["item:giantsRing"] }))).toEqual(["??? done"]);
  });

  it("begins with nothing done, and can be done completely", () => {
    expect(progressionCount(progressionTree(facts())).done).toBe(0);
    const feats = Object.fromEntries([
      ...[...BOARD_LANDS, ...BOARD_PLACES.map((p) => p.name)].map(placeFeat), ...RANKINGS.map((r) => rankFeat(r.id)),
      ...ELEMENTS.flatMap((e) => ["Helmet", "Armour", "Leggings", "Gloves", "Boots"].map((p) => `item:${e}${p}`)),
      ...[...TALISMAN_ITEMS, ...BOSS_ITEMS, "giantsRing" as const].map(itemFeat),
      ...["easy", "normal", "hard", "Mountain Goat", "Harpy", "Snow Leopard", "Storm Spirit", "Mountain Troll", "Stone Golem"].map((n) => `bounty:${n}`),
    ].map((id) => [id, 1]));
    const jobs = ["fishing", "woodcutting", "mining", "smelting", "cooking", "iceSawing", "brewing"] as const;
    const all = progressionTree(facts({
      styleXp: allStyles(perElement(xpForLevel(99))), feats: { ...feats, "ffa:wins": 100, "ffa:streak": 5, beatDev: 1, ...Object.fromEntries(CREW_JOBS.map((j) => [crewFeat(j), 8])) },
      counts: { kills: 1e6, bounties: 100, [COINS_EARNED]: 1e6, ...Object.fromEntries([...KILLABLE_NPCS.map(killCounter), ...SOLO_BOSS_COUNTERS, ...SKELETON_COUNTERS].map((id) => [id, 100])), ...Object.fromEntries(jobs.map((j) => [`job:${j}`, 1000])) },
      tutorial: Object.fromEntries(jobs.map((j) => [j, { made: 5, handedIn: 5 }])), quest: "done", spells: ELEMENTS, teleport: true, bankSlots: 140,
      arena: { rating: 1700, wins: 100, losses: 0, draws: 0 }, matches: { duels: 50, duelWins: 50, stake: 10_000, streak: 10, underdog: 1, beatDev: 0, bestRating: 1700 },
    }));
    expect(every(all).filter((n) => n.goal > 0 && n.state !== "done").map((n) => n.id)).toEqual([]);
    const { done, all: goals } = progressionCount(all);
    expect(done).toBe(goals);
  });

  it("opens the steps of a goal one after the other", () => {
    const coins = (n: number) => states(chain(sub(facts({ counts: { [COINS_EARNED]: n } }), "Fortune").kids[0]).slice(1));
    expect(coins(0)).toEqual(["1,000 open", "10,000 locked", "100K locked", "1M locked"]);
    expect(coins(1000)).toEqual(["1,000 done", "10,000 open", "100K locked", "1M locked"]);
    expect(coins(14_200)).toEqual(["1,000 done", "10,000 done", "100K busy", "1M locked"]);
  });

  it("counts how many rankings a character was high in, by its best place", () => {
    const feats = { [rankFeat("kills")]: 1, [rankFeat("bounties")]: 1, [rankFeat("bounties:easy")]: 7, [rankFeat("bounties:hard")]: 60, [rankFeat("kill:Goblin")]: 1 };
    const scores = sub(facts({ feats }), "High Scores").kids;
    expect(scores.map((k) => k.name)).toEqual(["All rankings", "Overall", "Bosses", "Bounties", "Jobs", "Other"]);
    const [all, , , bounties] = scores; // a ranking that is not shown does not count
    expect(all.kids.map((k) => k.now)).toEqual([1, 1, 1]);
    expect(all.kids.map((k) => k.kids[0].now)).toEqual([4, 3, 2]);
    expect(bounties.kids.map((k) => `${k.name} ${k.state}, ${k.kids[0].name} ${k.kids[0].state}`)).toEqual(["Top 100 done, 2× done", "Top 10 done, 2× done", "#1 done, 2× open"]);
  });

  it("has all bosses, also those to fight alone, and every skeleton of the Bone Pit", () => {
    const bosses = sub(facts({ counts: { [killCounter(SOLO_BOSS_NAMES.bones)]: 2, [killCounter("The Crawler")]: 2 } }), "Bosses").kids;
    expect(bosses.map((b) => b.name)).toEqual([...BOSSES, ...SOLO_BOSSES.map((b) => SOLO_BOSS_NAMES[b])]);
    const skeleton = bosses.find((b) => b.name === SOLO_BOSS_NAMES.bones)!;
    expect([skeleton.state, skeleton.kids.map((k) => k.now), skeleton.kids[0].npcs]).toEqual(["done", [1], SKELETON_NAMES.map((name) => ({ name, kills: name === "The Crawler" ? 2 : 0 }))]);
    expect(parseCounts({ [killCounter("The Crawler")]: 2 })).toEqual({ [killCounter("The Crawler")]: 2 });
    expect(sub(facts(), "Boss Items").kids).toHaveLength(BOSS_ITEMS.length);
  });

  it("has every crew job, and goes by the highest tempo", () => {
    const f = facts({ feats: parseFeats({ [crewFeat("net")]: 6, [crewFeat("whip")]: 2, "crew:nothing": 3 }) });
    expect(sub(f, "Crew Jobs").kids.filter((n) => n.state === "done").map((n) => n.name)).toEqual(["The Long Net", "The Whip"]);
    const tempo = (name: string) => states(chain(sub(f, "Crew Tempo").kids.find((n) => n.name === name)!).slice(1));
    expect(tempo("The Long Net")).toEqual(["4 done", "6 done", "8 open"]);
    expect(tempo("The Whip")).toEqual(["4 busy", "6 locked", "8 locked"]);
  });

  it("does not tell what a secret is until it is found", () => {
    const secret = (feats = {}) => sub(facts({ feats }), "Relics").kids.at(-1)!;
    expect([secret().name, secret().state, secret().icon]).toEqual(["???", "secret", "pic:lock"]);
    expect(JSON.stringify(secret())).not.toContain("Ring");
    expect(secret({ [itemFeat("giantsRing")]: 1 }).name).toBe("Giant's Ring");
    expect(JSON.stringify(progressionTree(facts()))).not.toMatch(/[Pp]et\b|Outpost|Dragon's Nest|Grey Gull|Statues|Altar"/);
  });

  it("has every kind of monster but the Giant once in the Bestiary, with the kills of each", () => {
    expect(ELEMENTS.flatMap(bestiaryOf).sort()).toEqual(KILLABLE_NPCS.filter((n) => !BOSSES.includes(n) && n !== "Giant").sort());
    expect(bestiaryOf("earth")).toContain("Baby Giant");
    const fire = sub(facts({ counts: { [killCounter("Fire Imp")]: 4 } }), "Bestiary").kids[0];
    expect(fire.npcs).toEqual([{ name: "Fire Imp", kills: 4 }, { name: "Fire Elemental", kills: 0 }, ...["Salamander", "Hellhound", "Phoenix", "Inferno Titan"].map((name) => ({ name, kills: 0 }))]);
    expect([fire.now, fire.goal, fire.state]).toEqual([1, 6, "busy"]);
  });

  it("has every land around the town, explored when all its places were found", () => {
    expect(sub(facts(), "Lands").kids.map((k) => k.name)).toEqual([...BOARD_LANDS]);
    const marsh = (names: string[]) => {
      const node = sub(facts({ feats: Object.fromEntries(names.map((n) => [placeFeat(n), 1])) }), "Lands").kids[3];
      expect(node.kids).toEqual([]);
      return [node.now, node.goal, node.state];
    };
    const places = ["Stilt Village", "Sunken Temple", "Crocodile Bank", "Kraken's Deep"];
    expect(marsh([])).toEqual([0, 4, "open"]);
    expect(marsh(["Delta Marsh"])).toEqual([0, 4, "busy"]);
    expect(marsh(["Delta Marsh", ...places.slice(1)])).toEqual([3, 4, "busy"]);
    expect(marsh(places)).toEqual([4, 4, "done"]);
  });

  it("goes by the best rating for the leagues, only after the placement matches", () => {
    const leagues = (f: Partial<ProgressionFacts>) => states(chain(sub(facts(f), "Ranked").kids[0]));
    expect(leagues({ arena: { rating: 1100, wins: 2, losses: 0, draws: 0 } })[0]).toBe("Silver open");
    expect(leagues({ matches: { ...NO_MATCHES, bestRating: 1210 }, arena: { rating: 950, wins: 5, losses: 5, draws: 0 } })).toEqual(["Silver done", "Gold done", "Platinum done", "Diamond open", "Master locked"]);
  });
});

describe("the places of the board", () => {
  it("are each in their land, and found by who stands there", () => {
    for (const p of BOARD_PLACES) {
      expect(placeNameAt("town", p.x * TILE_SIZE, p.y * TILE_SIZE), p.name).toBe(p.land);
      expect(boardPlacesAt("town", p.x * TILE_SIZE, p.y * TILE_SIZE)).toEqual(expect.arrayContaining([p.land, p.name]));
    }
    expect(boardPlacesAt("frelyord", 8500, 9700)).toEqual([]);
  });

  it("are all places with scenery that lie in a land", () => {
    const missing = TOWN_SCENERY.filter(([, [x, y]]) => {
      const [land, ...places] = boardPlacesAt("town", (x + 0.5) * TILE_SIZE, (y + 0.5) * TILE_SIZE);
      return BOARD_LANDS.some((l) => l === land) && places.length === 0;
    });
    expect(missing.map(([name]) => name)).toEqual([]);
  });
});

it("reads saved feats back with only what is right", () => {
  expect(parseFeats({ [FFA_STREAK]: 3, "place:Eldergrove": 1, "place:Nowhere": 1, beatDev: -1, "item:fish": 1, "rank:kills": 2.5 })).toEqual({ [FFA_STREAK]: 3, "place:Eldergrove": 1 });
  expect(parseFeats(null)).toEqual({});
  // The Swamp became the Delta Marsh.
  expect(parseFeats({ "place:The Swamp": 1 })).toEqual({ "place:Delta Marsh": 1 });
});

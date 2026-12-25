import { describe, it, expect } from "vitest";
import { allStyles } from "@prymoris/shared";
import { ANCIENT_ENT, INTERIORS, emptyInventory, perElement, xpForLevel, type MapId } from "@prymoris/shared";
import { Game } from "./game";
import { mapPlayersFor } from "./mapPlayers";
import { openMap } from "./testBalls";

const PLAYERS = [
  { name: "Alice", mapId: "town" as const, x: 100, y: 200 },
  { name: "Bob", mapId: "kitchen" as const, x: 50, y: 50 },
  { name: "Carol", mapId: "frelyord" as const, x: 300, y: 300 },
  { name: "Dave", mapId: "town" as const, x: 400, y: 500 },
  { name: "Eve", mapId: "frelyord" as const, x: 10, y: 10 },
];

describe("players on the world map", () => {
  it("a player sees only its friends: in the town at their place, in a house at its door, in Frelyord at their place there", () => {
    expect(mapPlayersFor("Alice", false, PLAYERS, new Set(["Bob", "Carol"]), "00ff")).toEqual({
      type: "mapPlayers",
      players: [{ name: "Bob", x: INTERIORS.kitchen.outside.x, y: INTERIORS.kitchen.outside.y, friend: true }],
      frelyord: [{ name: "Carol", x: 300, y: 300, friend: true }],
      explored: "00ff",
    });
  });

  it("a player without friends sees nobody, and never itself", () => {
    expect(mapPlayersFor("Alice", false, PLAYERS, new Set(), "")).toEqual({ type: "mapPlayers", players: [], frelyord: [], explored: "" });
    expect(mapPlayersFor("Alice", false, PLAYERS, new Set(["Alice"]), "").players).toEqual([]);
  });

  it("a developer sees everybody but itself, its friends marked as friends", () => {
    const reply = mapPlayersFor("Alice", true, PLAYERS, new Set(["Dave"]), "");
    expect(reply.players.map((p) => [p.name, p.friend])).toEqual([["Bob", false], ["Dave", true]]);
    expect(reply.frelyord.map((p) => [p.name, p.friend])).toEqual([["Carol", false], ["Eve", false]]);
  });
});

describe("the private battles to watch", () => {
  it("are only for developers", () => {
    const battles = [{ id: "2", name: "Zed", kind: "village" as const }, { id: "1", name: "Bob", kind: "trial" as const }];
    expect(mapPlayersFor("Alice", true, PLAYERS, new Set(), "", [], battles).battles?.map((b) => b.name)).toEqual(["Bob", "Zed"]);
    expect(mapPlayersFor("Alice", false, PLAYERS, new Set(["Bob"]), "", [], battles)).not.toHaveProperty("battles");
  });
});

describe("the Ancient Ents on the world map", () => {
  it("are only for developers", () => {
    const ents = [{ x: 1, y: 2 }];
    expect(mapPlayersFor("Alice", true, PLAYERS, new Set(), "", ents).ents).toEqual(ents);
    expect(mapPlayersFor("Alice", false, PLAYERS, new Set(["Dave"]), "", ents)).not.toHaveProperty("ents");
  });

  it("are where they stand in the forest, and gone when defeated", () => {
    const game = new Game(Math.random, { frelyord: openMap(30) });
    const { town } = game.worlds;
    const standing = () => town.snapshot().filter((b) => b.name === ANCIENT_ENT);
    expect(game.ancientEnts()).toEqual(standing().map(({ x, y }) => ({ x, y })));
    expect(game.ancientEnts()).toHaveLength(3);
    town.damage(standing()[0].id, 1e6);
    expect(game.ancientEnts()).toHaveLength(2);
  });
});

describe("Game: where the players are", () => {
  it("gives every player in the game with its map, and no NPCs", () => {
    const game = new Game(() => 0, { frelyord: openMap(30) });
    const join = (id: string, name: string, mapId: MapId, position: { x: number; y: number }) =>
      game.addPlayer(id, name, {
        progress: { styleXp: allStyles(perElement(xpForLevel(1))), unlockedSpells: [], element: "fire", mapId, position, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false },
      });
    join("a", "Alice", "kitchen", INTERIORS.kitchen.inside.arrive);
    join("b", "Bob", "frelyord", { x: 150, y: 150 });
    expect(game.playerPlaces()).toEqual([
      { name: "Bob", mapId: "frelyord", x: 150, y: 150 },
      { name: "Alice", mapId: "kitchen", ...INTERIORS.kitchen.inside.arrive },
    ]);
  });
});

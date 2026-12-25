import { describe, expect, it } from "vitest";
import { MAP_IDS, type MapPlayersReply } from "@prymoris/shared";
import { watchGroups } from "./watchList";

const reply = (changes: Partial<MapPlayersReply> = {}): MapPlayersReply => ({ type: "mapPlayers", players: [], frelyord: [], explored: "", ...changes });

describe("what the free camera can watch", () => {
  it("is nothing for who is not a developer", () => {
    expect(watchGroups(null)).toBeNull();
    expect(watchGroups(reply())).toBeNull();
  });

  it("is every map, the town first, when there are no private battles", () => {
    const groups = watchGroups(reply({ battles: [] }))!;
    expect(groups.map((g) => g.title)).toEqual(["Maps"]);
    expect(groups[0].choices).toHaveLength(MAP_IDS.length);
    expect(groups[0].choices.slice(0, 2)).toEqual([{ text: "Driftmoor", watch: { mapId: "town" } }, { text: "Frelyord", watch: { mapId: "frelyord" } }]);
  });

  it("is also every private battle, with who fights what", () => {
    const groups = watchGroups(reply({ battles: [{ id: "1", name: "Ann", kind: "village" }, { id: "2", name: "Bob", kind: "trial" }] }))!;
    expect(groups[1]).toEqual({ title: "Private battles", choices: [{ text: "Ann: Forty Paces", watch: { battle: "1" } }, { text: "Bob: the Wizard", watch: { battle: "2" } }] });
  });
});

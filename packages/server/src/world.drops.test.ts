import { describe, expect, it } from "vitest";
import { TICK_MS, type NpcType } from "@prymoris/shared";
import type { Quest } from "./quests";
import { GOBLIN } from "./testBalls";
import { CENTER, TEST_MAP } from "./testWorld";
import { World } from "./world";

/** It stands still, does nothing back and is dead after three hits, before it starts to evade. */
const TARGET: NpcType = { ...GOBLIN, speed: 0, stats: { ...GOBLIN.stats, maxHealth: 25, attack: 0, regenPercent: 0 } };

/** The players that share in the drops of an NPC that these players hit one after the other, and who hit it last. */
function sharers(hits: readonly string[]) {
  const shared: string[][] = [];
  const recorder: Quest = { spawnNpcs() {}, actions: () => [], defeated: (_npc, players) => shared.push(players.map((p) => p.id)), tick() {} };
  const world = new World(() => 0.5, TEST_MAP, "town", () => [recorder]);
  for (const [id, x, y] of [["a", 30, 0], ["b", -30, 0], ["bystander", 0, 30]] as const) {
    world.addPlayer(id, `Player ${id}`);
    Object.assign(world.player(id)!, { x: CENTER + x, y: CENTER + y, element: "earth", style: "melee" });
  }
  const npc = world.spawnNpcAt(TARGET, CENTER, CENTER);
  let killer = "";
  for (const id of hits) {
    if (!world.hasBall(npc)) break;
    killer = id;
    world.aim(id, { x: CENTER, y: CENTER });
    world.aim(id, null);
    for (let t = 0; t < 1100; t += TICK_MS) world.tick(TICK_MS);
  }
  expect(world.hasBall(npc)).toBe(false);
  return { shared, killer };
}

describe("World: who shares in a drop", () => {
  it("everybody who damaged the NPC, once each, whoever kills it and however much each of them did", () => {
    expect(sharers(["a", "b", "b"])).toEqual({ shared: [["a", "b"]], killer: "b" });
    expect(sharers(["a", "b", "a"])).toEqual({ shared: [["a", "b"]], killer: "a" });
  });

  it("not who only stood there", () => {
    expect(sharers(["b", "b", "b"])).toEqual({ shared: [["b"]], killer: "b" });
  });
});

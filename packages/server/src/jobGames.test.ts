import { describe, it, expect } from "vitest";
import { JOB_NPCS, emptyInventory, tileCenter } from "@wowrs/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { JobSystems } from "./jobGames";
import { World } from "./world";

// An ore crate ("-") at tile 5 and a bar rack (".") at tile 11 of the middle row.
const MAP = mapFromRows(["gggggggggggggggggggg", "gPggg-ggggg.gggggggg", "gggggggggggggggggggg"]);
const ROW = tileCenter(1);

function player(x: number, y = ROW + 12 + 10 + 5) {
  const p = testPlayer("a", x, y, "lava");
  p.inventory = emptyInventory();
  p.coins = 0;
  return p;
}

describe("E near the stations and job NPCs of the jobs", () => {
  it("E at a supply object fills the inventory with its raw item", () => {
    const systems = new JobSystems(MAP, () => 0);
    const p = player(tileCenter(5));
    systems.key(p, true);
    expect(p.inventory!.every((i) => i === "ironOre")).toBe(true);
  });

  it("E at a deposit object hands in the job's items for coins, and tells the player", () => {
    const systems = new JobSystems(MAP, () => 0);
    const p = player(tileCenter(11));
    p.inventory![0] = "ironBar";
    systems.key(p, true);
    expect(p.coins).toBe(192);
    expect(systems.jobs.takeEvents("a")).toEqual([{ type: "coins", coins: 192 }]);
  });

  it("acts on the nearest one only, within 30 units of its edge; releasing E does nothing", () => {
    const systems = new JobSystems(MAP, () => 0);
    const between = player(tileCenter(7), ROW);
    between.inventory![0] = "ironBar";
    systems.key(between, false);
    expect(between.inventory![1]).toBe(null);
    systems.key(between, true); // nearer to the crate (tile 5) than to the rack (tile 11)
    expect(between.inventory![1]).toBe("ironOre");
    expect(between.coins).toBe(0);

    const far = player(tileCenter(16), ROW);
    systems.key(far, true);
    expect(far.inventory!.every((i) => i === null)).toBe(true);
  });

  it("E near a job NPC makes it explain its job", () => {
    const systems = new JobSystems(MAP, () => 0);
    systems.addJobNpc({ id: "npc-7", job: "smelting", x: tileCenter(16), y: ROW, radius: 10 });
    systems.key(player(tileCenter(16)), true);
    expect(systems.jobs.takeEvents("a")).toEqual([{ type: "speech", npcId: "npc-7", text: JOB_NPCS.smelting.speech }]);
  });
});

describe("World: job NPCs", () => {
  // A job NPC ("?") two tiles from the player spawn; the nearest deposit object is a bar rack (".").
  const map = mapFromRows(["ggggggg.", "gPg?gggg", "gggggggg"]);

  it("stand friendly on their tiles, named after the job of the nearest deposit object", () => {
    const world = new World(() => 0, map);
    const [id] = world.spawnJobNpcs();
    const npc = world.snapshot().find((b) => b.id === id)!;
    expect(npc).toMatchObject({ name: "Smith", friendly: true, isNpc: true, x: tileCenter(3), y: tileCenter(1) });
  });

  it("E next to one shows its speech to that player", () => {
    const world = new World(() => 0, map);
    const [id] = world.spawnJobNpcs();
    world.addPlayer("a", "Alice");
    world.jobKey("a", true);
    expect(world.ownState("a")!.events).toEqual([{ type: "speech", npcId: id, text: JOB_NPCS.smelting.speech }]);
  });
});

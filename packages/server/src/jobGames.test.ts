import { describe, it, expect } from "vitest";
import { JOB_NPCS, emptyInventory, tileCenter, xpForLevel } from "@prymoris/shared";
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
  it("E at a supply object gives one of its raw item", () => {
    const systems = new JobSystems(MAP, () => 0);
    const p = player(tileCenter(5));
    systems.key(p, true);
    expect(p.inventory!.filter((i) => i === "ironOre")).toHaveLength(1);
  });

  it("E at a deposit object hands in the job's items for coins, and tells the player", () => {
    const systems = new JobSystems(MAP, () => 0);
    const p = player(tileCenter(11));
    p.inventory![0] = "ironBar";
    systems.key(p, true);
    expect(p.coins).toBe(19);
    expect(systems.jobs.takeEvents("a")).toEqual([{ type: "coins", coins: 19 }]);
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

  it("talking to a job NPC starts the tutorial task of its job", () => {
    const systems = new JobSystems(MAP, () => 0);
    systems.addJobNpc({ id: "npc-7", job: "smelting", x: tileCenter(16), y: ROW, radius: 10 });
    const p = player(tileCenter(16));
    systems.key(p, true);
    expect(p.tutorial).toEqual({ smelting: { made: 0, handedIn: 0 } });
  });
});

describe("the hint that tells what E does", () => {
  it("names the nearest thing E acts on, and is null out of range", () => {
    const systems = new JobSystems(MAP, () => 0);
    systems.addJobNpc({ id: "npc-7", job: "smelting", x: tileCenter(16), y: ROW, radius: 10 });
    expect(systems.hint(player(tileCenter(5)))).toBe("Press {action} to take iron ore");
    expect(systems.hint(player(tileCenter(11)))).toBe("Press {action} to hand in iron bars");
    expect(systems.hint(player(tileCenter(16)))).toBe("Press {action} to talk");
    expect(systems.hint(player(tileCenter(5), ROW + 200))).toBe(null);
  });

  it("at a tree: gone for the one chopping it, and for others while it is taken", () => {
    // A choppable tree at tile 5 of the middle row.
    const systems = new JobSystems(mapFromRows(["gggggggg", "gPggg%gg", "gggggggg"]), () => 0);
    const [x, y] = [tileCenter(5), ROW + 30];
    const chopper = testPlayer("a", x, y, "nature");
    chopper.styleXp!.melee.nature = xpForLevel(5);
    const other = testPlayer("b", x, y, "nature");
    expect([systems.hint(chopper), systems.hint(other)]).toEqual(["Press {action} to chop trees", "Press {action} to chop trees"]);
    systems.key(chopper, true);
    expect(systems.jobs.isWorking("a")).toBe(true);
    expect([systems.hint(chopper), systems.hint(other)]).toEqual([null, null]);
  });
});

describe("World: job NPCs", () => {
  // The Smith's marker ("δ") two tiles from the player spawn, and a bar rack (".").
  const map = mapFromRows(["ggggggg.", "gPgδgggg", "gggggggg"]);

  it("stand friendly on the tiles of their marker, with the name of their job", () => {
    const world = new World(() => 0, map);
    const [id] = world.spawnJobNpcs();
    const npc = world.snapshot().find((b) => b.id === id)!;
    expect(npc).toMatchObject({ name: "Smith", friendly: true, isNpc: true, x: tileCenter(3), y: tileCenter(1) });
  });

  it("E next to one shows its speech to that player", () => {
    const world = new World(() => 0, map);
    const [id] = world.spawnJobNpcs();
    world.addPlayer("a", "Alice");
    expect(world.ownState("a")!.hint).toBe("Press {action} to talk");
    world.jobKey("a", true);
    expect(world.ownState("a")!.events).toEqual([{ type: "speech", npcId: id, text: JOB_NPCS.smelting.speech }]);
  });

  it("the player is told its tutorial tasks, and they are saved", () => {
    const world = new World(() => 0, map);
    world.spawnJobNpcs();
    world.addPlayer("a", "Alice");
    expect(world.ownState("a")!.tutorial).toEqual({});
    expect(world.progress("a")!.tutorial).toBeUndefined();
    world.jobKey("a", true);
    expect(world.ownState("a")!.tutorial).toEqual({ smelting: { made: 0, handedIn: 0 } });
    const saved = world.progress("a")!;
    expect(saved.tutorial).toEqual({ smelting: { made: 0, handedIn: 0 } });

    const next = new World(() => 0, map);
    next.addPlayer("b", "Bob", { progress: saved });
    expect(next.ownState("b")!.tutorial).toEqual({ smelting: { made: 0, handedIn: 0 } });
  });
});

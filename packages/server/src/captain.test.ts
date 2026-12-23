import { describe, it, expect } from "vitest";
import { BALL_RADIUS, BARRACKS, BARRACKS_MAP, BOUNTY_KILLS, CAPTAIN, CAPTAIN_PLACE, NPC_TYPES, TICK_MS, bountyKind, type Bounty } from "@wowrs/shared";
import { openMap } from "./testBalls";
import { parseProgress, serializeProgress } from "./progress";
import { World } from "./world";

const HARPY = NPC_TYPES.find((t) => t.name === "Harpy")!;
/** A bounty for Harpies with this many defeated. */
const harpies = (kills: number): Bounty => ({ npc: "Harpy", spawns: Array.from({ length: kills }, (_, i) => `town:${i},0`) });

/** The real inside of the barracks, with Alice next to the Captain. */
function setup(more: { bounty?: Bounty; away?: boolean } = {}) {
  const world = new World(() => 0, BARRACKS_MAP, "barracks");
  world.spawnQuestNpcs();
  const position = more.away ? BARRACKS.inside.arrive : { x: CAPTAIN_PLACE.x + 25, y: CAPTAIN_PLACE.y };
  const progress = { ...parseProgress("{}", "fire"), mapId: "barracks" as const, coins: 5, position, ...(more.bounty ? { bounty: more.bounty } : {}) };
  world.addPlayer("a", "Alice", { progress });
  return world;
}

const talk = (world: World) => {
  world.jobKey("a", true);
  world.jobKey("a", false);
  return world.ownState("a")!.dialog!;
};

describe("the Captain", () => {
  it("stands behind the desk; E near him talks, further away it does not", () => {
    expect(setup().snapshot().find((b) => b.name === CAPTAIN)).toMatchObject({ ...{ x: CAPTAIN_PLACE.x, y: CAPTAIN_PLACE.y }, friendly: true });
    expect(setup().ownState("a")!.hint).toBe("Press {action} to talk");
    expect(setup({ away: true }).ownState("a")!.hint).not.toBe("Press {action} to talk");
  });

  it("gives a bounty that fits the level, and says where and for how much", () => {
    const world = setup();
    expect(talk(world)).toMatchObject({ speaker: CAPTAIN, text: expect.stringContaining("extra XP"), options: ["Give me a bounty", "Goodbye"] });
    world.answer("a", 0);
    const { bounty, dialog } = world.ownState("a")!;
    expect(bounty).toEqual({ npc: "Mountain Goat", spawns: [] });
    expect(dialog!.text).toBe(
      "Defeat 10 different Mountain Goats: each one counts only once. You find them in Stonecrown and Frostpeak. Every one that counts gives you 50% extra XP, and 650 coins are yours when it is done.",
    );
  });

  it("tells how far it is, and pays nothing before it is done", () => {
    const world = setup({ bounty: harpies(4) });
    expect(talk(world).text).toBe(
      `You have defeated 4 of the 10 Harpies. You find them in Stonecrown. Look for others every time: each one counts only once. ${bountyKind("Harpy")!.reward} coins are waiting here for you.`,
    );
    expect(world.possessions("a")!.coins).toBe(5);
  });

  it("gives another kind on request, after asking when kills would be lost", () => {
    const world = setup({ bounty: harpies(4) });
    talk(world);
    world.answer("a", 1);
    expect(world.ownState("a")!.bounty).toEqual(harpies(4));
    world.answer("a", 0);
    const { bounty } = world.ownState("a")!;
    expect(bounty!.npc).not.toBe("Harpy");
    expect(bounty!.spawns.length).toBe(0);
  });

  it("pays once when it is done, and has another one right away", () => {
    const world = setup({ bounty: harpies(BOUNTY_KILLS) });
    world.jobKey("a", true);
    world.jobKey("a", false);
    const own = world.ownState("a")!;
    expect(own.dialog!.options).toEqual(["Give me another bounty", "Goodbye"]);
    expect(world.possessions("a")!.coins).toBe(5 + bountyKind("Harpy")!.reward);
    expect(world.progress("a")!.counts).toEqual({ coinsEarned: bountyKind("Harpy")!.reward, bounties: 1 });
    expect(own.bounty).toBeUndefined();
    expect(own.events).toContainEqual({ type: "coins", coins: bountyKind("Harpy")!.reward });
    world.answer("a", 0);
    expect(world.ownState("a")!.bounty!.spawns.length).toBe(0);
    talk(world);
    expect(world.possessions("a")!.coins).toBe(5 + bountyKind("Harpy")!.reward);
  });
});

describe("the kills of a bounty", () => {
  /** An open map with players that each have this bounty, all attacking one weak Harpy. */
  function hunt(bounties: Record<string, Bounty>) {
    const world = new World(() => 0, openMap(100));
    const weak = { ...HARPY, stats: { ...HARPY.stats, maxHealth: 20, attack: 0 } }; // more than one swing
    let i = 0;
    for (const [id, bounty] of Object.entries(bounties)) {
      world.addPlayer(id, `Player ${id}`, { progress: { ...parseProgress("{}", "fire"), mapId: "frelyord", position: { x: 500 + (i++ === 0 ? -1 : 1) * (HARPY.radius + BALL_RADIUS), y: 500 }, bounty } });
    }
    world.spawnNpcAt(weak, 500, 500);
    for (const id of Object.keys(bounties)) world.aim(id, { x: 500, y: 500 });
    for (let t = 0; t < 2500; t += TICK_MS) world.tick(TICK_MS);
    expect(world.snapshot().some((b) => b.isNpc)).toBe(false);
    return world;
  }

  it("count for everybody who fought along, only for the right kind", () => {
    const world = hunt({ a: harpies(4), b: harpies(0) });
    expect(world.ownState("a")!.bounty!.spawns.length).toBe(5);
    expect(world.ownState("b")!.bounty!.spawns.length).toBe(1);
    expect(hunt({ a: { ...harpies(4), npc: "Stone Golem" } }).ownState("a")!.bounty!.spawns.length).toBe(4);
  });

  it("the last one tells the player to go back, and more do not count", () => {
    const world = hunt({ a: harpies(9), b: harpies(10) });
    const [a, b] = [world.ownState("a")!, world.ownState("b")!];
    expect([a.bounty!.spawns.length, b.bounty!.spawns.length]).toEqual([10, 10]);
    const news = { type: "questNews", text: "Your bounty is done! Collect your coins from the Captain in the barracks." };
    expect(a.events).toContainEqual(news);
    expect(b.events).not.toContainEqual(news);
  });

  it("give extra XP: half of the health of the NPC", () => {
    const xp = (world: World) => world.progress("a")!.styleXp.melee.fire;
    const extra = xp(hunt({ a: harpies(4) })) - xp(hunt({ a: harpies(10) }));
    expect(extra).toBe(HARPY.stats.maxHealth / 2);
  });

  it("count each NPC only once, also when it came back", () => {
    const world = hunt({ a: { npc: "Harpy", spawns: ["frelyord:500,500"] } });
    const own = world.ownState("a")!;
    expect(own.bounty!.spawns).toEqual(["frelyord:500,500"]);
    expect(own.events).toContainEqual({ type: "questNews", text: "This Harpy already counted for your bounty. Look for another one." });
    expect(hunt({ a: harpies(1) }).ownState("a")!.bounty!.spawns).toEqual(["town:0,0", "frelyord:500,500"]);
  });

  it("are saved with the character", () => {
    const world = setup({ bounty: harpies(4) });
    expect(parseProgress(serializeProgress(world.progress("a")!), "fire").bounty).toEqual(harpies(4));
    expect(parseProgress('{"bounty":{"npc":"Dragon","spawns":[]}}', "fire").bounty).toBeUndefined();
  });
});

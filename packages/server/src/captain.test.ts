import { describe, it, expect } from "vitest";
import { BALL_RADIUS, BARRACKS, BARRACKS_MAP, BOUNTY_KILLS, CAPTAIN, CAPTAIN_PLACE, NPC_TYPES, TICK_MS, bountyKind, type Bounty } from "@wowrs/shared";
import { openMap } from "./testBalls";
import { parseProgress, serializeProgress } from "./progress";
import { World } from "./world";

const GOBLIN = NPC_TYPES.find((t) => t.name === "Goblin")!;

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
    expect(setup().ownState("a")!.hint).toBe("Press E to talk");
    expect(setup({ away: true }).ownState("a")!.hint).not.toBe("Press E to talk");
  });

  it("gives a bounty that fits the level, and says where and for how much", () => {
    const world = setup();
    expect(talk(world)).toMatchObject({ speaker: CAPTAIN, options: ["Give me a bounty", "Goodbye"] });
    world.answer("a", 0);
    const { bounty, dialog } = world.ownState("a")!;
    expect(bounty).toEqual({ npc: "Baby Goblin", kills: 0 });
    expect(dialog!.text).toBe("Defeat 10 Baby Goblins. You find them around the town. Come back when it is done, and 50 coins are yours.");
  });

  it("tells how far it is, and pays nothing before it is done", () => {
    const world = setup({ bounty: { npc: "Goblin", kills: 4 } });
    expect(talk(world).text).toBe("You have defeated 4 of the 10 Goblins. You find them on the Driftmoor Coast. 385 coins are waiting here for you.");
    expect(world.possessions("a")!.coins).toBe(5);
  });

  it("gives another kind on request, after asking when kills would be lost", () => {
    const world = setup({ bounty: { npc: "Baby Goblin", kills: 4 } });
    talk(world);
    world.answer("a", 1);
    expect(world.ownState("a")!.bounty).toEqual({ npc: "Baby Goblin", kills: 4 });
    world.answer("a", 0);
    const { bounty } = world.ownState("a")!;
    expect(bounty!.npc).not.toBe("Baby Goblin");
    expect(bounty!.kills).toBe(0);
  });

  it("pays once when it is done, and has another one right away", () => {
    const world = setup({ bounty: { npc: "Goblin", kills: BOUNTY_KILLS } });
    world.jobKey("a", true);
    world.jobKey("a", false);
    const own = world.ownState("a")!;
    expect(own.dialog!.options).toEqual(["Give me another bounty", "Goodbye"]);
    expect(world.possessions("a")!.coins).toBe(5 + bountyKind("Goblin")!.reward);
    expect(world.progress("a")!.counts).toEqual({ coinsEarned: 385 });
    expect(own.bounty).toBeUndefined();
    expect(own.events).toContainEqual({ type: "coins", coins: 385 });
    world.answer("a", 0);
    expect(world.ownState("a")!.bounty!.kills).toBe(0);
    talk(world);
    expect(world.possessions("a")!.coins).toBe(5 + 385);
  });
});

describe("the kills of a bounty", () => {
  /** An open map with players that each have this bounty, all touching one weak Goblin. */
  function hunt(bounties: Record<string, Bounty>) {
    const world = new World(() => 0, openMap(100));
    const weak = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1, attack: 0 } };
    let i = 0;
    for (const [id, bounty] of Object.entries(bounties)) {
      world.addPlayer(id, `Player ${id}`, { progress: { ...parseProgress("{}", "fire"), mapId: "frelyord", position: { x: 500 + (i++ === 0 ? -1 : 1) * (GOBLIN.radius + BALL_RADIUS), y: 500 }, bounty } });
    }
    world.spawnNpcAt(weak, 500, 500);
    for (let t = 0; t < 1000; t += TICK_MS) world.tick(TICK_MS);
    expect(world.snapshot().some((b) => b.isNpc)).toBe(false);
    return world;
  }

  it("count for everybody who fought along, only for the right kind", () => {
    const world = hunt({ a: { npc: "Goblin", kills: 4 }, b: { npc: "Goblin", kills: 0 } });
    expect(world.ownState("a")!.bounty!.kills).toBe(5);
    expect(world.ownState("b")!.bounty!.kills).toBe(1);
    expect(hunt({ a: { npc: "Wolf", kills: 4 } }).ownState("a")!.bounty!.kills).toBe(4);
  });

  it("the last one tells the player to go back, and more do not count", () => {
    const world = hunt({ a: { npc: "Goblin", kills: 9 }, b: { npc: "Goblin", kills: 10 } });
    const [a, b] = [world.ownState("a")!, world.ownState("b")!];
    expect([a.bounty!.kills, b.bounty!.kills]).toEqual([10, 10]);
    const news = { type: "questNews", text: "Your bounty is done! Collect your coins from the Captain in the barracks." };
    expect(a.events).toContainEqual(news);
    expect(b.events).not.toContainEqual(news);
  });

  it("are saved with the character", () => {
    const world = setup({ bounty: { npc: "Goblin", kills: 4 } });
    expect(parseProgress(serializeProgress(world.progress("a")!), "fire").bounty).toEqual({ npc: "Goblin", kills: 4 });
    expect(parseProgress('{"bounty":{"npc":"Dragon","kills":4}}', "fire").bounty).toBeUndefined();
  });
});

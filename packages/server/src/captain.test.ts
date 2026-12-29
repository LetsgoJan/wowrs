import { describe, it, expect } from "vitest";
import { BALL_RADIUS, BARRACKS, BARRACKS_MAP, BOUNTY_KILLS, CAPTAIN, CAPTAIN_PLACE, NPC_TYPES, TICK_MS, bountyKind, bountyReward, emptyBank, emptyInventory, type Bank, type Bounty, type Inventory } from "@prymoris/shared";
import type { Ball } from "./ball";
import { openMap } from "./testBalls";
import { parseProgress, serializeProgress } from "./progress";
import { World } from "./world";

const HARPY = NPC_TYPES.find((t) => t.name === "Harpy")!;
const HARPY_COINS = bountyReward(bountyKind("Harpy")!, "normal");
const CHOICES = ["Give me an easy bounty", "Give me a normal bounty", "Give me a hard bounty", "Goodbye"];
/** A bounty for Harpies with this many defeated. */
const harpies = (kills: number): Bounty => ({ npc: "Harpy", difficulty: "normal", spawns: Array.from({ length: kills }, (_, i) => `town:${i},0`) });

/** The real inside of the barracks, with Alice next to the Captain. */
function setup(more: { bounty?: Bounty; away?: boolean; random?: () => number; inventory?: Inventory; bank?: Bank } = {}) {
  const world = new World(more.random ?? (() => 0), BARRACKS_MAP, "barracks");
  world.spawnQuestNpcs();
  const position = more.away ? BARRACKS.inside.arrive : { x: CAPTAIN_PLACE.x + 25, y: CAPTAIN_PLACE.y };
  const progress = { ...parseProgress("{}", "fire"), mapId: "barracks" as const, coins: 5, position, ...(more.bounty ? { bounty: more.bounty } : {}), ...(more.inventory ? { inventory: more.inventory } : {}), ...(more.bank ? { bank: more.bank } : {}) };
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
    expect(talk(world)).toMatchObject({ speaker: CAPTAIN, text: expect.stringContaining("extra XP"), options: CHOICES });
    world.answer("a", 0);
    const { bounty, dialog } = world.ownState("a")!;
    expect(bounty).toEqual({ npc: "Baby Goblin", difficulty: "easy", spawns: [] });
    expect(dialog!.text).toBe(
      "Defeat 10 different Baby Goblins: each one counts only once. You find them in Driftmoor Coast and Eldergrove. Every one that counts gives you 50% extra XP, and 50 coins are yours when it is done.",
    );
  });

  it("tells how far it is, and pays nothing before it is done", () => {
    const world = setup({ bounty: harpies(4) });
    expect(talk(world).text).toBe(
      `You have defeated 4 of the 10 Harpies. You find them in Stonecrown. Look for others every time: each one counts only once. ${HARPY_COINS} coins are waiting here for you.`,
    );
    expect(world.possessions("a")!.coins).toBe(5);
  });

  it("swaps a bounty only for an easier one, after asking", () => {
    const world = setup({ bounty: harpies(4) });
    expect(talk(world).options).toEqual(["I'm on it", "Swap it for an easy bounty"]);
    world.answer("a", 1);
    const own = world.ownState("a")!;
    expect(own.bounty).toEqual(harpies(4));
    expect(own.dialog!.text).toBe("Then the 4 Harpies you defeated will not count any more, and you cannot go back to a harder one before the new one is done. Are you sure?");
    world.answer("a", 0);
    expect(world.ownState("a")!.bounty).toEqual({ npc: "Baby Goblin", difficulty: "easy", spawns: [] });
    world.answer("a", 0);
    expect(talk(world).options).toEqual(["I'm on it"]); // an easy one cannot be swapped
  });

  it("keeps the bounty when the player does not want to swap after all", () => {
    const world = setup({ bounty: harpies(4) });
    talk(world);
    world.answer("a", 1);
    world.answer("a", 1);
    expect(world.ownState("a")!.bounty).toEqual(harpies(4));
  });

  it("offers a normal and an easy one for a hard one, and says that rare ones may count again", () => {
    const world = setup({ bounty: { npc: "Kraken", difficulty: "hard", spawns: ["town:1,1", "town:1,1"] } });
    expect(talk(world)).toMatchObject({
      text: "You have defeated 2 of the 5 Krakens. You find them in Delta Marsh. There are only a few, so the same one may count again. 8100 coins are waiting here for you.",
      options: ["I'm on it", "Swap it for a normal bounty", "Swap it for an easy bounty"],
    });
  });

  it("pays once when it is done, and has another one right away", () => {
    const world = setup({ bounty: harpies(BOUNTY_KILLS) });
    world.jobKey("a", true);
    world.jobKey("a", false);
    const own = world.ownState("a")!;
    expect(own.dialog!.options).toEqual(CHOICES);
    expect(world.possessions("a")!.coins).toBe(5 + HARPY_COINS);
    expect(world.progress("a")!.counts).toEqual({ coinsEarned: HARPY_COINS, bounties: 1, "bounties:normal": 1 });
    expect(world.progress("a")!.feats).toMatchObject({ "bounty:normal": 1, "bounty:Harpy": 1 });
    expect(own.bounty).toBeUndefined();
    expect(own.events).toContainEqual({ type: "coins", coins: HARPY_COINS });
    world.answer("a", 0);
    expect(world.ownState("a")!.bounty!.spawns.length).toBe(0);
    talk(world);
    expect(world.possessions("a")!.coins).toBe(5 + HARPY_COINS);
  });
});

describe("the next bounty", () => {
  /** Alice gets paid for these Baby Goblins, which are the first choice for an easy bounty at this luck. */
  const paid = () => {
    const world = setup({ bounty: { npc: "Baby Goblin", difficulty: "easy", spawns: Array.from({ length: BOUNTY_KILLS }, (_, i) => `town:${i},0`) } });
    talk(world);
    return world;
  };

  it("is never about the same kind as the one before", () => {
    const world = paid();
    world.answer("a", 0);
    const { bounty } = world.ownState("a")!;
    expect(bounty).toMatchObject({ difficulty: "easy", spawns: [] });
    expect(bounty!.npc).not.toBe("Baby Goblin");
  });

  it("is another one too when the player left the game in between", () => {
    const saved = parseProgress(serializeProgress(paid().progress("a")!), "fire");
    expect(saved.lastBounty).toBe("Baby Goblin");
    const world = new World(() => 0, BARRACKS_MAP, "barracks");
    world.spawnQuestNpcs();
    world.addPlayer("a", "Alice", { progress: { ...saved, position: { x: CAPTAIN_PLACE.x + 25, y: CAPTAIN_PLACE.y } } });
    talk(world);
    world.answer("a", 0);
    expect(world.ownState("a")!.bounty!.npc).not.toBe("Baby Goblin");
    expect(parseProgress('{"lastBounty":"Nobody"}', "fire").lastBounty).toBeUndefined();
  });
});

describe("the talisman of a bounty", () => {
  const full = (): Inventory => emptyInventory().map(() => "fish");
  /** Collects the coins of a done normal bounty with this luck; what the Captain says and what the player has then. */
  function collect(luck: number, more: { inventory?: Inventory; bank?: Bank } = {}) {
    const world = setup({ bounty: harpies(BOUNTY_KILLS), random: () => luck, ...more });
    const { text } = talk(world);
    const { inventory, coins } = world.possessions("a")!;
    const has = (items: readonly unknown[]) => items.includes("waterTalisman");
    return { text, coins, inventory: has(inventory), bank: has((world.progress("a")!.bank ?? []).map((s) => s?.item)) };
  }

  it("comes with the coins, with some luck", () => {
    expect(collect(0.039)).toEqual({ text: `10 Harpies less. Well done! Here are your ${HARPY_COINS} coins. And there is more: a Water Talisman, for you! Do you want another bounty?`, coins: 5 + HARPY_COINS, inventory: true, bank: false });
    expect(collect(0.041)).toEqual({ text: `10 Harpies less. Well done! Here are your ${HARPY_COINS} coins. Do you want another bounty?`, coins: 5 + HARPY_COINS, inventory: false, bank: false });
  });

  it("goes into the bank when the inventory is full, and is lost without room in either", () => {
    expect(collect(0, { inventory: full(), bank: emptyBank() })).toMatchObject({ text: expect.stringContaining("it is in your bank"), inventory: false, bank: true });
    expect(collect(0, { inventory: full() })).toMatchObject({ text: expect.stringContaining("no room"), coins: 5 + HARPY_COINS, inventory: false, bank: false });
  });

  it("does not come before the bounty is done", () => {
    const world = setup({ bounty: harpies(BOUNTY_KILLS - 1) });
    talk(world);
    expect(world.possessions("a")!.inventory).not.toContain("waterTalisman");
  });
});

describe("the kills of a bounty", () => {
  /** An open map with players that each have this bounty, all attacking one weak Harpy. */
  function hunt(bounties: Record<string, Bounty>, prepare: (world: World) => void = () => {}, name = "Harpy") {
    const world = new World(() => 0, openMap(100));
    const weak = { ...HARPY, name, stats: { ...HARPY.stats, maxHealth: 20, attack: 0 } }; // more than one swing
    let i = 0;
    for (const [id, bounty] of Object.entries(bounties)) {
      world.addPlayer(id, `Player ${id}`, { progress: { ...parseProgress("{}", "fire"), mapId: "frelyord", position: { x: 500 + (i++ === 0 ? -1 : 1) * (HARPY.radius + BALL_RADIUS), y: 500 }, bounty } });
    }
    world.spawnNpcAt(weak, 500, 500);
    prepare(world);
    for (const id of Object.keys(bounties)) world.aim(id, { x: 500, y: 500 });
    for (let t = 0; t < 2500; t += TICK_MS) world.tick(TICK_MS);
    expect(world.snapshot().some((b) => b.name === name)).toBe(false);
    return world;
  }

  it("of a rare kind count every time, also when it is the same one", () => {
    const spawn = "frelyord:500,500";
    const basilisk = (kills: number): Bounty => ({ npc: "Basilisk", difficulty: "hard", spawns: Array<string>(kills).fill(spawn) });
    const own = hunt({ a: basilisk(3) }, undefined, "Basilisk").ownState("a")!;
    expect(own.bounty!.spawns).toEqual(Array(4).fill(spawn));
    const last = hunt({ a: basilisk(4) }, undefined, "Basilisk").ownState("a")!;
    expect(last.events).toContainEqual({ type: "questNews", text: "Your bounty is done! Collect your coins from the Captain in the barracks." });
  });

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
    const world = hunt({ a: { npc: "Harpy", difficulty: "normal", spawns: ["frelyord:500,500"] } });
    const own = world.ownState("a")!;
    expect(own.bounty!.spawns).toEqual(["frelyord:500,500"]);
    expect(own.events).toContainEqual({ type: "questNews", text: "This Harpy already counted for your bounty. Look for another one." });
    expect(hunt({ a: harpies(1) }).ownState("a")!.bounty!.spawns).toEqual(["town:0,0", "frelyord:500,500"]);
  });

  it("give full XP again from every NPC on every map, also the one just killed, only to who it counted for", () => {
    const old = ["town:7,7", "frelyord:9,9"];
    const world = hunt({ a: harpies(4), b: harpies(10) }, (w) => {
      for (const spawn of old) for (const name of ["Player a", "Player b"]) w.repeatXp.mark(name, spawn, "reset");
    });
    const less = (name: string) => [...old, "frelyord:500,500"].map((spawn) => world.repeatXp.check(name, spawn)?.reason ?? null);
    expect(less("Player a")).toEqual([null, null, null]);
    expect(less("Player b")).toEqual(["reset", "reset", "killed"]); // its bounty was done already
  });

  it("do not give full XP again when the NPC already counted", () => {
    const world = hunt({ a: { npc: "Harpy", difficulty: "normal", spawns: ["frelyord:500,500"] } }, (w) => w.repeatXp.mark("Player a", "town:7,7", "killed"));
    expect(["town:7,7", "frelyord:500,500"].map((spawn) => world.repeatXp.check("Player a", spawn)?.reason)).toEqual(["killed", "killed"]);
  });

  it("give full XP from then on from another NPC that the player is fighting at less XP", () => {
    let other = "";
    const factor = (w: World) => (w as unknown as { balls: Map<string, Ball> }).balls.get(other)?.xpFighters?.get("a")?.factor;
    const world = hunt({ a: harpies(4) }, (w) => {
      // Behind the player, and hit once before the Harpy.
      other = w.spawnNpcAt({ ...HARPY, name: "Goblin", speed: 0, stats: { ...HARPY.stats, maxHealth: 10_000, attack: 0 } }, 440, 500);
      w.repeatXp.mark("Player a", "frelyord:440,500", "killed");
      w.aim("a", { x: 440, y: 500 });
      w.tick(TICK_MS);
      expect(factor(w)).toBe(0.9);
    });
    expect(factor(world)).toBe(1);
  });

  it("are saved with the character", () => {
    const world = setup({ bounty: harpies(4) });
    expect(parseProgress(serializeProgress(world.progress("a")!), "fire").bounty).toEqual(harpies(4));
    expect(parseProgress('{"bounty":{"npc":"Dragon","spawns":[]}}', "fire").bounty).toBeUndefined();
  });
});

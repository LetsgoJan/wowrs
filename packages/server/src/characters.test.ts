import { describe, it, expect } from "vitest";
import { meleeOnly } from "@prymoris/shared";
import { emptyInventory, DEFAULT_PLAYER_STATS, MAX_NEW_CHARACTERS, NEW_CHARACTER_WINDOW_MS, PIN_ATTEMPT_WINDOW_MS, perElement, tileCenter, xpForLevel } from "@prymoris/shared";
import { Characters } from "./characters";
import { MemoryCharacterStore } from "./characterStore";
import type { PinHasher } from "./pins";
import { openMap } from "./testBalls";
import { Game } from "./game";

/** Fast stand-in for scrypt; real hashing is tested in pins.test.ts. */
const FAKE_PINS: PinHasher = {
  hash: async (pin) => `fake$${pin}`,
  verify: async (pin, stored) => stored === `fake$${pin}`,
};

/** The starter town; Frelyord is bigger, so their player spawns differ. */
const MAP = openMap(20);
const IP = "203.0.113.1";
const SPAWN = { x: tileCenter(10), y: tileCenter(10) };

function setup() {
  const world = new Game(() => 0, { frelyord: openMap(30), town: MAP });
  const store = new MemoryCharacterStore();
  const clock = { now: 0 };
  const characters = new Characters(world, store, FAKE_PINS, () => clock.now);
  return { world, store, characters, clock };
}

describe("characters", () => {
  it("registering creates a character and puts it in the game", async () => {
    const { world, store, characters } = setup();
    expect(await characters.register("a", " Alice ", "1234", IP)).toEqual({ type: "joined", id: "a", name: "Alice" });
    expect(world.hasBall("a")).toBe(true);
    expect(store.load("Alice")).toEqual({ pinHash: "fake$1234", progress: world.progress("a") });
    expect(await characters.register("b", "Alice", "9999", IP)).toEqual({ type: "joinError", error: "taken" });
    characters.leave("a");
    expect(await characters.register("b", "Alice", "9999", IP)).toEqual({ type: "joinError", error: "taken" });
  });

  it("gives the progress of anybody by name, in the game or not", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    world.worldOf("a")!.player("a")!.coins = 7;
    expect(characters.progressOfName("Alice")?.coins).toBe(7);
    characters.leave("a");
    expect(characters.progressOfName("Alice")?.coins).toBe(7);
    expect(characters.progressOfName("Bob")).toBeUndefined();
  });

  it("keeps the IP address a character was last played from", async () => {
    const { store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    expect(store.lastIp("Alice")).toBe(IP);
    characters.leave("a");
    await characters.login("b", "Alice", "4321", "203.0.113.2"); // wrong PIN: did not log in
    expect(store.lastIp("Alice")).toBe(IP);
    await characters.login("b", "Alice", "1234", "203.0.113.2");
    expect(store.lastIp("Alice")).toBe("203.0.113.2");

    const joined = await characters.guest("c", null, IP);
    if (joined?.type !== "joined") throw new Error("the guest did not join");
    characters.leave("c");
    await characters.guest("d", joined.guest!.token, "203.0.113.3");
    expect(store.lastIp(joined.name)).toBe("203.0.113.3");
    await characters.claim("d", "Bob", "1234");
    expect(store.lastIp("Bob")).toBe("203.0.113.3");
  });

  it("logging in never creates a character", async () => {
    const { world, store, characters } = setup();
    expect(await characters.login("a", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "no-account" });
    expect([world.hasBall("a"), store.load("Alice")]).toEqual([false, undefined]);
  });

  it("refuses an invalid name or PIN before touching the store", async () => {
    const { world, store, characters } = setup();
    expect(await characters.register("a", "  ", "1234", IP)).toEqual({ type: "joinError", error: "empty" });
    expect(await characters.register("a", "Goblin", "1234", IP)).toEqual({ type: "joinError", error: "forbidden" });
    expect(await characters.register("a", "Guest 1234", "1234", IP)).toEqual({ type: "joinError", error: "forbidden" });
    expect(await characters.register("a", "Alice", "123", IP)).toEqual({ type: "joinError", error: "pin-too-short" });
    expect(await characters.register("a", "Alice", "x".repeat(21), IP)).toEqual({ type: "joinError", error: "pin-too-long" });
    expect(world.hasBall("a")).toBe(false);
    expect(store.load("Alice")).toBeUndefined();
  });

  it("an existing name only gets in with its PIN", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    characters.leave("a");
    expect(await characters.login("b", "Alice", "4321", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
    expect(world.hasBall("b")).toBe(false);
    expect(await characters.login("b", "Alice", "1234", IP)).toEqual({ type: "joined", id: "b", name: "Alice" });
  });

  it("logging in takes over who plays the character now, with what it has now, but only with the right PIN", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    world.worldOf("a")!.player("a")!.coins = 7;
    const taken: string[] = [];
    characters.onTakenOver = (id) => {
      taken.push(id);
      characters.leave(id);
    };
    expect(await characters.login("b", "Alice", "4321", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
    expect([world.hasBall("a"), taken]).toEqual([true, []]);
    expect(await characters.login("b", " Alice ", "1234", IP)).toEqual({ type: "joined", id: "b", name: "Alice" });
    expect([world.hasBall("a"), taken]).toEqual([false, ["a"]]);
    expect(world.progress("b")!.coins).toBe(7);
    // And back again.
    expect(await characters.login("a", "Alice", "1234", IP)).toMatchObject({ type: "joined" });
    expect([world.hasBall("a"), world.hasBall("b"), taken]).toEqual([true, false, ["a", "b"]]);
  });

  it("two that log in at the same time do not both play the character", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    await Promise.all([characters.login("b", "Alice", "1234", IP), characters.login("c", "Alice", "1234", IP)]);
    expect(["a", "b", "c"].filter((id) => world.hasBall(id))).toHaveLength(1);
  });

  it("ignores a second join from a connection in the world or still joining", async () => {
    const { world, characters } = setup();
    const first = characters.register("a", "Alice", "1234", IP);
    expect(await characters.register("a", "Bob", "1234", IP)).toBeNull();
    await first;
    expect(await characters.register("a", "Bob", "1234", IP)).toBeNull();
    expect(world.worlds.town.snapshot().map((b) => b.name)).toEqual(["Alice"]);
  });

  it("does not add a connection that left while its PIN was checked", async () => {
    const { world, store, characters } = setup();
    const join = characters.register("a", "Alice", "1234", IP);
    characters.leave("a");
    expect(await join).toBeNull();
    expect(world.hasBall("a")).toBe(false);
    expect(store.load("Alice")).toBeUndefined();
  });

  it("saves on leaving, and a returning character continues where it was", async () => {
    const { world, store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    delete world.worldOf("a")!.player("a")!.tutorial!.newcomer; // it has its elemental spells
    world.unlockSpell("a", "ice");
    world.setElement("a", "ice");
    world.damage("a", 30);
    characters.leave("a");
    expect(world.hasBall("a")).toBe(false);
    expect(store.load("Alice")!.progress).toMatchObject({ element: "ice", unlockedSpells: ["ice"], health: DEFAULT_PLAYER_STATS.maxHealth - 30 });

    await characters.login("b", "Alice", "1234", IP);
    expect(world.progress("b")).toEqual(store.load("Alice")!.progress);
  });

  it("saves every character in the world", async () => {
    const { world, store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    await characters.register("b", "Bob", "1234", IP);
    world.damage("a", 10);
    world.damage("b", 20);
    characters.saveAll(["a", "b", "not-joined"]);
    expect(store.load("Alice")!.progress.health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 10);
    expect(store.load("Bob")!.progress.health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 20);
  });

  it("a character that died keeps its levels and starts on the spawn with full health", async () => {
    const { world, store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    world.changeLevel("a", 1);
    world.unlockSpell("a", "fire");
    world.damage("a", 10_000);
    characters.saveDeaths(new Set(["a"]));
    characters.leave("a"); // nothing left in the world to save

    const progress = store.load("Alice")!.progress;
    expect(progress).toEqual({
      styleXp: meleeOnly({ ...perElement(0), [progress.element]: xpForLevel(2) }),
      unlockedSpells: ["fire"],
      element: progress.element,
      mapId: "town",
      position: null,
      health: null,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
      counts: { deaths: 1 },
      tutorial: { newcomer: "trial" },
    });
    await characters.login("a", "Alice", "1234", IP);
    const back = world.progress("a")!;
    expect(back.position).toEqual(SPAWN);
    expect(back.mapId).toBe("town");
    expect(back.health).toBe(world.worlds.town.snapshot().find((b) => b.id === "a")!.maxHealth);
  });

  it("a player that died respawns on the same connection, with what it kept, in the starter town", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    expect(characters.respawn("a")).toBeNull(); // not dead
    world.changeLevel("a", 1);
    const xp = world.progress("a")!.styleXp.melee;
    world.damage("a", 10_000);
    characters.saveDeaths(new Set(["a"]));
    expect(characters.diedAt("a")).toEqual({ mapId: "town", ...SPAWN, tutorial: { newcomer: "trial" } });
    expect(characters.playerInfo("a")!.name).toBe("Alice");

    expect(characters.respawn("a")).toEqual({ type: "respawned" });
    expect(world.progress("a")).toMatchObject({ styleXp: { melee: xp }, mapId: "town", position: SPAWN });
    expect(characters.diedAt("a")).toBeUndefined();
    expect(characters.respawn("a")).toBeNull();
  });

  it("a dead player is still in the game, until somebody logs in to it", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    world.damage("a", 10_000);
    characters.saveDeaths(new Set(["a"]));
    expect(await characters.login("a", "Alice", "1234", IP)).toBeNull();
    expect(await characters.login("b", "Alice", "1234", IP)).toMatchObject({ type: "joined" });
    expect(characters.respawn("a")).toBeNull();
    expect(world.hasBall("a")).toBe(false);
  });

  it("a player that died and disconnected at the same time does not stay in the game", async () => {
    const { world, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    world.damage("a", 10_000);
    characters.leave("a");
    characters.saveDeaths(new Set());
    expect(await characters.login("b", "Alice", "1234", IP)).toMatchObject({ type: "joined" });
  });

  it("a dead guest can choose a name and respawns with it", async () => {
    const { world, store, characters } = setup();
    await characters.guest("g", null, IP);
    world.damage("g", 10_000);
    characters.saveDeaths(new Set(["g"]));
    expect(await characters.claim("g", "Merlin", "1234")).toEqual({ type: "claimed", name: "Merlin" });
    characters.respawn("g");
    expect(world.playerName("g")).toBe("Merlin");
    expect(store.load("Merlin")!.pinHash).toBe("fake$1234");
  });

  it("a new character starts in the starter town; a returning one on the map it was saved on", async () => {
    const { world, store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    expect(world.mapOf("a")).toBe("town");
    expect(world.progress("a")!.position).toEqual(SPAWN);
    characters.leave("a");

    store.save([{ name: "Alice", progress: { ...store.load("Alice")!.progress, mapId: "frelyord", position: { x: 55, y: 55 } } }]);
    await characters.login("a", "Alice", "1234", IP);
    expect(world.mapOf("a")).toBe("frelyord");
    expect(world.progress("a")).toMatchObject({ mapId: "frelyord", position: { x: 55, y: 55 } });
  });

  it("takes over a character on the other map too", async () => {
    const { world, store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    characters.leave("a");
    store.save([{ name: "Alice", progress: { ...store.load("Alice")!.progress, mapId: "frelyord" } }]);
    await characters.login("a", "Alice", "1234", IP);
    expect(world.mapOf("a")).toBe("frelyord");
    expect(await characters.login("b", "Alice", "1234", IP)).toMatchObject({ type: "joined" });
    expect([world.hasBall("a"), world.mapOf("b")]).toEqual([false, "frelyord"]);
  });

  it("refuses an IP address after 10 wrong PINs in 5 minutes, also with the right PIN", async () => {
    const { world, characters, clock } = setup();
    await characters.register("a", "Alice", "1234", IP);
    await characters.register("c", "Carol", "1234", IP);
    characters.leave("a");
    characters.leave("c");
    for (let i = 0; i < 10; i++) {
      clock.now = i * 1000;
      // Wrong PINs for any names count for the address.
      expect(await characters.login("b", i % 2 ? "Alice" : "Carol", "wrong", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
    }
    expect(await characters.login("b", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "too-many-attempts" });
    expect(await characters.login("b", "Carol", "1234", IP)).toEqual({ type: "joinError", error: "too-many-attempts" });
    expect(world.hasBall("b")).toBe(false);
    // Creating a new character from that address is still possible.
    expect(await characters.register("d", "Dave", "1234", IP)).toEqual({ type: "joined", id: "d", name: "Dave" });
    // Other addresses are not affected.
    expect(await characters.login("e", "Alice", "1234", "198.51.100.9")).toEqual({ type: "joined", id: "e", name: "Alice" });
    characters.leave("e");
    // Once the oldest wrong PIN is more than 5 minutes ago, the address may try again.
    clock.now = PIN_ATTEMPT_WINDOW_MS + 1;
    expect(await characters.login("b", "Alice", "1234", IP)).toEqual({ type: "joined", id: "b", name: "Alice" });
  });

  it("right PINs and creating a character do not count as wrong PINs", async () => {
    const { characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    characters.leave("a");
    for (let i = 0; i < 15; i++) {
      expect(await characters.login("a", "Alice", "1234", IP)).toEqual({ type: "joined", id: "a", name: "Alice" });
      characters.leave("a");
    }
    expect(await characters.login("a", "Alice", "wrong", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
  });

  it("counts wrong PINs that are checked at the same time", async () => {
    const { characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    characters.leave("a");
    const replies = await Promise.all(Array.from({ length: 12 }, (_, i) => characters.login(`g${i}`, "Alice", "wrong", IP)));
    expect(replies.filter((r) => r?.type === "joinError" && r.error === "wrong-pin")).toHaveLength(10);
    expect(replies.filter((r) => r?.type === "joinError" && r.error === "too-many-attempts")).toHaveLength(2);
  });
});

describe("many new characters from one IP address", () => {
  it("are refused, guests and accounts together, until the oldest is long enough ago", async () => {
    const { characters, clock } = setup();
    const first = await characters.guest("g0", null, IP);
    const token = first?.type === "joined" ? first.guest!.token : "";
    for (let i = 1; i < MAX_NEW_CHARACTERS; i++) {
      const id = `g${i}`;
      expect((await (i % 2 ? characters.register(id, `P${i}`, "1234", IP) : characters.guest(id, null, IP)))?.type).toBe("joined");
    }
    const refused = { type: "joinError", error: "too-many-characters" };
    expect(await characters.guest("x", null, IP)).toEqual(refused);
    expect(await characters.register("x", "Xena", "1234", IP)).toEqual(refused);
    // Another address, a guest that comes back and logging in are still fine.
    expect((await characters.guest("y", null, "203.0.113.2"))?.type).toBe("joined");
    characters.leave("g0");
    expect((await characters.guest("g0", token, IP))?.type).toBe("joined");
    characters.leave("g1");
    expect((await characters.login("g1", "P1", "1234", IP))?.type).toBe("joined");
    clock.now = NEW_CHARACTER_WINDOW_MS + 1;
    expect((await characters.register("x", "Xena", "1234", IP))?.type).toBe("joined");
  });
});

describe("an account with the name of an NPC, from before that was forbidden", () => {
  it("can still log in, but nobody can make a new one", async () => {
    const { store, characters } = setup();
    await characters.register("a", "Alice", "1234", IP);
    characters.leave("a");
    store.rename("Alice", "Banker");
    expect(await characters.login("a", "Banker", "1234", IP)).toEqual({ type: "joined", id: "a", name: "Banker" });
    characters.leave("a");
    expect(await characters.register("b", "Shopkeeper", "1234", IP)).toEqual({ type: "joinError", error: "forbidden" });
  });
});

describe("guests", () => {
  const MINUTE = 60_000;

  async function guestIn(characters: Characters, id: string, token: string | null = null) {
    const reply = await characters.guest(id, token, IP);
    if (reply?.type !== "joined" || !reply.guest) throw new Error(`no guest: ${JSON.stringify(reply)}`);
    return { name: reply.name, ...reply.guest };
  }

  it("a new guest gets a random free name and is saved without a PIN, so nobody can log in to it", async () => {
    const { world, store, characters } = setup();
    const a = await guestIn(characters, "a");
    const b = await guestIn(characters, "b");
    expect(a.name).toMatch(/^Guest \d{4}$/);
    expect(b.name).not.toBe(a.name);
    expect(world.playerName("a")).toBe(a.name);
    expect(store.load(a.name)!.pinHash).toBeNull();
    characters.leave("a");
    expect(await characters.login("c", a.name, "1234", IP)).toEqual({ type: "joinError", error: "no-account" });
  });

  it("goes on as the same guest with its token, also after dying; another tab takes it over", async () => {
    const { world, characters } = setup();
    const { name, token } = await guestIn(characters, "a");
    world.changeLevel("a", 1);
    const xp = world.progress("a")!.styleXp.melee;
    expect(await guestIn(characters, "b", token)).toEqual({ name, token, prompted: false });
    expect(world.hasBall("a")).toBe(false);
    expect(world.progress("b")!.styleXp.melee).toEqual(xp);
    world.damage("b", 10_000);
    characters.saveDeaths(new Set(["b"]));
    expect(await guestIn(characters, "a", token)).toEqual({ name, token, prompted: false });
    expect(world.progress("a")!.styleXp.melee).toEqual(xp);
  });

  it("an unknown token gives a new guest with a new token", async () => {
    const { characters } = setup();
    expect((await guestIn(characters, "a", "stolen?")).token).not.toBe("stolen?");
  });

  it("is asked once to save, after 15 minutes of playing in total", async () => {
    const { characters } = setup();
    const { token } = await guestIn(characters, "a");
    expect(characters.tick(10 * MINUTE)).toEqual([]);
    characters.leave("a");
    expect(characters.tick(10 * MINUTE)).toEqual([]); // not playing
    await guestIn(characters, "b", token);
    expect(characters.tick(4 * MINUTE)).toEqual([]);
    expect(characters.tick(1 * MINUTE)).toEqual(["b"]);
    expect(characters.tick(30 * MINUTE)).toEqual([]);
    characters.leave("b");
    expect((await guestIn(characters, "c", token)).prompted).toBe(true);
  });

  it("claiming gives the character its name and PIN while it plays on; the token stops working", async () => {
    const { world, store, characters } = setup();
    const { name, token } = await guestIn(characters, "a");
    world.changeLevel("a", 1);
    expect(await characters.claim("a", " Alice ", "1234")).toEqual({ type: "claimed", name: "Alice" });
    expect(world.playerName("a")).toBe("Alice");
    expect(store.load(name)).toBeUndefined();
    const progress = world.progress("a")!;
    expect(await characters.claim("a", "Bob", "1234")).toBeNull(); // no guest any more
    characters.leave("a");
    expect(await characters.login("b", "Alice", "1234", IP)).toEqual({ type: "joined", id: "b", name: "Alice" });
    expect(world.progress("b")!.styleXp.melee).toEqual(progress.styleXp.melee);
    expect((await guestIn(characters, "c", token)).name).not.toBe("Alice");
  });

  it("refuses to claim a used or forbidden name or a bad PIN, and the guest stays a guest", async () => {
    const { world, characters } = setup();
    await characters.register("x", "Alice", "1234", IP);
    characters.leave("x");
    const { name } = await guestIn(characters, "a");
    const error = async (n: string, pin: string) => ((await characters.claim("a", n, pin)) as { error: string }).error;
    expect([await error("Alice", "1234"), await error("Guest 5", "1234"), await error("Bob", "1")]).toEqual(["taken", "forbidden", "pin-too-short"]);
    expect(world.playerName("a")).toBe(name);
  });

  it("a connection that was a guest and logged in to an account cannot claim with it", async () => {
    const { world, characters } = setup();
    await characters.register("x", "Alice", "1234", IP);
    characters.leave("x");
    await guestIn(characters, "a");
    world.damage("a", 10_000);
    await characters.login("a", "Alice", "1234", IP);
    expect(await characters.claim("a", "Bob", "1234")).toBeNull();
    expect(world.playerName("a")).toBe("Alice");
  });
});

describe("changing an account", () => {
  async function aliceIn() {
    const all = setup();
    await all.characters.register("a", "Alice", "1234", IP);
    return all;
  }

  it("gets another name while it plays on; the old name is free then", async () => {
    const { world, store, characters } = await aliceIn();
    world.changeLevel("a", 1);
    const xp = world.progress("a")!.styleXp.melee;
    expect(characters.changeName("a", " Bob ")).toEqual({ type: "nameChanged", name: "Bob" });
    expect(world.playerName("a")).toBe("Bob");
    characters.leave("a");
    expect(store.load("Bob")!.progress.styleXp.melee).toEqual(xp);
    expect(await characters.login("a", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "no-account" });
    expect(await characters.login("a", "Bob", "1234", IP)).toEqual({ type: "joined", id: "a", name: "Bob" });
    expect(await characters.register("b", "Alice", "9999", IP)).toEqual({ type: "joined", id: "b", name: "Alice" });
  });

  it("tells the dev board about a new name and the level, and a developer keeps its name", async () => {
    const { world, characters } = await aliceIn();
    const told: unknown[] = [];
    characters.onSaved = (name, level) => told.push([name, level]);
    characters.onRenamed = (name, newName) => told.push([name, newName]);
    expect(characters.boardMember("a")).toEqual({ name: "Alice", guest: false, totalLevel: 21 });
    expect(characters.boardMember("nobody")).toBeNull();
    world.changeLevel("a", 1);
    characters.changeName("a", "Bob");
    characters.saveAll(["a"]);
    expect(told).toEqual([["Alice", "Bob"], ["Bob", 22]]);
    characters.devAccounts = new Set(["Bob"]);
    expect(characters.changeName("a", "Alice")).toEqual({ type: "accountError", error: "dev-name" });
    await characters.guest("g", null, IP);
    expect(characters.boardMember("g")).toMatchObject({ guest: true, totalLevel: 21 });
  });

  it("refuses a name that is used, not allowed or empty", async () => {
    const { world, characters } = await aliceIn();
    await characters.register("x", "Bob", "1234", IP);
    characters.leave("x");
    const errors = ["Bob", "Goblin", "Guest 12", " "].map((n) => (characters.changeName("a", n) as { error: string }).error);
    expect(errors).toEqual(["taken", "forbidden", "forbidden", "empty"]);
    expect(world.playerName("a")).toBe("Alice");
  });

  it("gets another PIN with its current one only", async () => {
    const { characters } = await aliceIn();
    expect(await characters.changePin("a", "0000", "5678", IP)).toEqual({ type: "accountError", error: "wrong-pin" });
    expect(await characters.changePin("a", "1234", "5", IP)).toEqual({ type: "accountError", error: "pin-too-short" });
    expect(await characters.changePin("a", "1234", "5678", IP)).toEqual({ type: "pinChanged" });
    characters.leave("a");
    expect(await characters.login("a", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
    expect(await characters.login("a", "Alice", "5678", IP)).toEqual({ type: "joined", id: "a", name: "Alice" });
  });

  it("guessing the current PIN counts as wrong PINs of the address", async () => {
    const { characters } = await aliceIn();
    for (let i = 0; i < 10; i++) await characters.changePin("a", "0000", "5678", IP);
    expect(await characters.changePin("a", "1234", "5678", IP)).toEqual({ type: "accountError", error: "too-many-attempts" });
  });

  it("does nothing for guests and outside the game", async () => {
    const { characters } = setup();
    await characters.guest("g", null, IP);
    expect([characters.changeName("g", "Bob"), characters.changeName("nobody", "Bob")]).toEqual([null, null]);
    expect(await characters.changePin("g", "", "5678", IP)).toBeNull();
  });

  it("a PIN being checked while the name or PIN changes does not get in any more", async () => {
    const { characters } = await aliceIn();
    characters.leave("a");
    const slow = characters.login("b", "Alice", "1234", IP);
    const store = (characters as unknown as { store: MemoryCharacterStore }).store;
    store.rename("Alice", "Bob");
    store.create("Alice", "fake$other", store.load("Bob")!.progress);
    expect(await slow).toEqual({ type: "joinError", error: "wrong-pin" });
  });
});

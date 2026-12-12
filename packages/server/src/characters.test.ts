import { describe, it, expect } from "vitest";
import { emptyInventory, DEFAULT_PLAYER_STATS, PIN_ATTEMPT_WINDOW_MS, perElement, tileCenter, xpForLevel } from "@wowrs/shared";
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
  it("creates a character the first time a name is used", async () => {
    const { world, store, characters } = setup();
    expect(await characters.join("a", " Alice ", "1234", IP)).toEqual({ type: "joined", id: "a" });
    expect(world.hasBall("a")).toBe(true);
    expect(store.load("Alice")).toEqual({ pinHash: "fake$1234", progress: world.progress("a") });
  });

  it("refuses an invalid name or PIN before touching the store", async () => {
    const { world, store, characters } = setup();
    expect(await characters.join("a", "  ", "1234", IP)).toEqual({ type: "joinError", error: "empty" });
    expect(await characters.join("a", "Goblin", "1234", IP)).toEqual({ type: "joinError", error: "forbidden" });
    expect(await characters.join("a", "Alice", "123", IP)).toEqual({ type: "joinError", error: "pin-too-short" });
    expect(await characters.join("a", "Alice", "x".repeat(21), IP)).toEqual({ type: "joinError", error: "pin-too-long" });
    expect(world.hasBall("a")).toBe(false);
    expect(store.load("Alice")).toBeUndefined();
  });

  it("an existing name only gets in with its PIN", async () => {
    const { world, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    characters.leave("a");
    expect(await characters.join("b", "Alice", "4321", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
    expect(world.hasBall("b")).toBe(false);
    expect(await characters.join("b", "Alice", "1234", IP)).toEqual({ type: "joined", id: "b" });
  });

  it("refuses a name that is in the world now, even with the right PIN", async () => {
    const { world, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    expect(await characters.join("b", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "taken" });
    expect(world.hasBall("b")).toBe(false);
  });

  it("ignores a second join from a connection in the world or still joining", async () => {
    const { world, characters } = setup();
    const first = characters.join("a", "Alice", "1234", IP);
    expect(await characters.join("a", "Bob", "1234", IP)).toBeNull();
    await first;
    expect(await characters.join("a", "Bob", "1234", IP)).toBeNull();
    expect(world.worlds.town.snapshot().map((b) => b.name)).toEqual(["Alice"]);
  });

  it("does not add a connection that left while its PIN was checked", async () => {
    const { world, store, characters } = setup();
    const join = characters.join("a", "Alice", "1234", IP);
    characters.leave("a");
    expect(await join).toBeNull();
    expect(world.hasBall("a")).toBe(false);
    expect(store.load("Alice")).toBeUndefined();
  });

  it("saves on leaving, and a returning character continues where it was", async () => {
    const { world, store, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    world.unlockSpell("a", "ice");
    world.setElement("a", "ice");
    world.damage("a", 30);
    characters.leave("a");
    expect(world.hasBall("a")).toBe(false);
    expect(store.load("Alice")!.progress).toMatchObject({ element: "ice", unlockedSpells: ["ice"], health: DEFAULT_PLAYER_STATS.maxHealth - 30 });

    await characters.join("b", "Alice", "1234", IP);
    expect(world.progress("b")).toEqual(store.load("Alice")!.progress);
  });

  it("saves every character in the world", async () => {
    const { world, store, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    await characters.join("b", "Bob", "1234", IP);
    world.damage("a", 10);
    world.damage("b", 20);
    characters.saveAll(["a", "b", "not-joined"]);
    expect(store.load("Alice")!.progress.health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 10);
    expect(store.load("Bob")!.progress.health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 20);
  });

  it("a character that died keeps its levels and starts on the spawn with full health", async () => {
    const { world, store, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    world.changeLevel("a", 1);
    world.unlockSpell("a", "fire");
    world.damage("a", 10_000);
    characters.saveDeaths();
    characters.leave("a"); // nothing left in the world to save

    const progress = store.load("Alice")!.progress;
    expect(progress).toEqual({
      elementXp: { ...perElement(0), [progress.element]: xpForLevel(2) },
      unlockedSpells: ["fire"],
      element: progress.element,
      mapId: "town",
      position: null,
      health: null,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
    });
    await characters.join("a", "Alice", "1234", IP);
    const back = world.progress("a")!;
    expect(back.position).toEqual(SPAWN);
    expect(back.mapId).toBe("town");
    expect(back.health).toBe(world.worlds.town.snapshot().find((b) => b.id === "a")!.maxHealth);
  });

  it("a new character starts in the starter town; a returning one on the map it was saved on", async () => {
    const { world, store, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    expect(world.mapOf("a")).toBe("town");
    expect(world.progress("a")!.position).toEqual(SPAWN);
    characters.leave("a");

    store.save([{ name: "Alice", progress: { ...store.load("Alice")!.progress, mapId: "frelyord", position: { x: 55, y: 55 } } }]);
    await characters.join("a", "Alice", "1234", IP);
    expect(world.mapOf("a")).toBe("frelyord");
    expect(world.progress("a")).toMatchObject({ mapId: "frelyord", position: { x: 55, y: 55 } });
  });

  it("names are unique over both maps", async () => {
    const { world, store, characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    characters.leave("a");
    store.save([{ name: "Alice", progress: { ...store.load("Alice")!.progress, mapId: "frelyord" } }]);
    await characters.join("a", "Alice", "1234", IP);
    expect(world.mapOf("a")).toBe("frelyord");
    expect(await characters.join("b", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "taken" });
  });

  it("refuses an IP address after 10 wrong PINs in 5 minutes, also with the right PIN", async () => {
    const { world, characters, clock } = setup();
    await characters.join("a", "Alice", "1234", IP);
    await characters.join("c", "Carol", "1234", IP);
    characters.leave("a");
    characters.leave("c");
    for (let i = 0; i < 10; i++) {
      clock.now = i * 1000;
      // Wrong PINs for any names count for the address.
      expect(await characters.join("b", i % 2 ? "Alice" : "Carol", "wrong", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
    }
    expect(await characters.join("b", "Alice", "1234", IP)).toEqual({ type: "joinError", error: "too-many-attempts" });
    expect(await characters.join("b", "Carol", "1234", IP)).toEqual({ type: "joinError", error: "too-many-attempts" });
    expect(world.hasBall("b")).toBe(false);
    // Creating a new character from that address is still possible.
    expect(await characters.join("d", "Dave", "1234", IP)).toEqual({ type: "joined", id: "d" });
    // Other addresses are not affected.
    expect(await characters.join("e", "Alice", "1234", "198.51.100.9")).toEqual({ type: "joined", id: "e" });
    characters.leave("e");
    // Once the oldest wrong PIN is more than 5 minutes ago, the address may try again.
    clock.now = PIN_ATTEMPT_WINDOW_MS + 1;
    expect(await characters.join("b", "Alice", "1234", IP)).toEqual({ type: "joined", id: "b" });
  });

  it("right PINs and creating a character do not count as wrong PINs", async () => {
    const { characters } = setup();
    for (let i = 0; i < 15; i++) {
      expect(await characters.join("a", "Alice", "1234", IP)).toEqual({ type: "joined", id: "a" });
      characters.leave("a");
    }
    expect(await characters.join("a", "Alice", "wrong", IP)).toEqual({ type: "joinError", error: "wrong-pin" });
  });

  it("counts wrong PINs that are checked at the same time", async () => {
    const { characters } = setup();
    await characters.join("a", "Alice", "1234", IP);
    characters.leave("a");
    const replies = await Promise.all(Array.from({ length: 12 }, (_, i) => characters.join(`g${i}`, "Alice", "wrong", IP)));
    expect(replies.filter((r) => r?.type === "joinError" && r.error === "wrong-pin")).toHaveLength(10);
    expect(replies.filter((r) => r?.type === "joinError" && r.error === "too-many-attempts")).toHaveLength(2);
  });
});

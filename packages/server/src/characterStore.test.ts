import { mkdtempSync, rmSync } from "node:fs";
import { meleeOnly } from "@prymoris/shared";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it, expect } from "vitest";
import { emptyInventory, perElement } from "@prymoris/shared";
import { MemoryCharacterStore, SqliteCharacterStore, type CharacterStore } from "./characterStore";
import { serializeProgress, type SavedProgress } from "./progress";

const PROGRESS: SavedProgress = {
  styleXp: meleeOnly({ ...perElement(0), ice: 1234.5 }),
  unlockedSpells: ["ice"],
  element: "ice",
  mapId: "frelyord",
  position: { x: 10.25, y: 20 },
  health: 77.5,
  coins: 448,
  inventory: emptyInventory(),
  teleportUnlocked: false,
  scrollBought: false,
};

const stores: [string, (now?: () => number) => CharacterStore][] = [
  ["memory", (now) => new MemoryCharacterStore(now)],
  ["sqlite", (now) => new SqliteCharacterStore(":memory:", () => "fire", now)],
];

describe.each(stores)("character store (%s)", (_, makeStore) => {
  it("creates, loads and saves a character", () => {
    const store = makeStore();
    expect(store.load("Alice")).toBeUndefined();
    expect(store.create("Alice", "hash", PROGRESS)).toBe(true);
    expect(store.load("Alice")).toEqual({ pinHash: "hash", progress: PROGRESS });

    const later = { ...PROGRESS, health: 5, position: null };
    store.save([{ name: "Alice", progress: later }]);
    expect(store.load("Alice")).toEqual({ pinHash: "hash", progress: later });
  });

  it("does not create a name twice, and keeps the first", () => {
    const store = makeStore();
    store.create("Alice", "first", PROGRESS);
    expect(store.create("Alice", "second", { ...PROGRESS, health: 1 })).toBe(false);
    expect(store.load("Alice")).toEqual({ pinHash: "first", progress: PROGRESS });
  });

  it("names are case-sensitive", () => {
    const store = makeStore();
    store.create("Alice", "hash", PROGRESS);
    expect(store.load("alice")).toBeUndefined();
    expect(store.create("alice", "other", PROGRESS)).toBe(true);
  });

  it("keeps guests by their token, and turns one into an account with a free name", () => {
    const store = makeStore();
    store.create("Alice", "hash", PROGRESS);
    expect(store.createGuest("Alice", "t0", PROGRESS)).toBe(false);
    expect(store.createGuest("Guest 1000", "t1", PROGRESS)).toBe(true);
    store.addPlayTime([{ name: "Guest 1000", ms: 2000 }, { name: "Nobody", ms: 1 }]);
    store.addPlayTime([{ name: "Guest 1000", ms: 3000 }]);
    expect(store.loadGuest("t1")).toEqual({ name: "Guest 1000", progress: PROGRESS, playedMs: 5000 });
    expect(store.loadGuest("t2")).toBeUndefined();

    expect(store.claimGuest("Guest 1000", "Alice", "pin")).toBe(false);
    expect(store.claimGuest("Alice", "Bob", "pin")).toBe(false); // no guest
    expect(store.claimGuest("Guest 1000", "Bob", "pin")).toBe(true);
    expect(store.load("Bob")).toEqual({ pinHash: "pin", progress: PROGRESS });
    expect([store.load("Guest 1000"), store.loadGuest("t1")]).toEqual([undefined, undefined]);
    expect(store.load("Alice")!.pinHash).toBe("hash");
  });

  it("gives an account another free name or another PIN, never a guest", () => {
    const store = makeStore();
    store.create("Alice", "hash", PROGRESS);
    store.create("Bob", "bob", PROGRESS);
    store.createGuest("Guest 1", "t1", PROGRESS);
    expect([store.rename("Alice", "Bob"), store.rename("Nobody", "Carol"), store.rename("Guest 1", "Carol")]).toEqual([false, false, false]);
    expect(store.load("Bob")!.pinHash).toBe("bob");
    expect(store.rename("Alice", "Carol")).toBe(true);
    expect(store.load("Alice")).toBeUndefined();
    store.setPin("Carol", "new");
    store.setPin("Guest 1", "new");
    expect(store.load("Carol")).toEqual({ pinHash: "new", progress: PROGRESS });
    expect(store.load("Guest 1")!.pinHash).toBeNull();
  });

  it("removes guests that were not saved for long, never accounts", () => {
    const clock = { now: 1000 };
    const store = makeStore(() => clock.now);
    store.create("Alice", "hash", PROGRESS);
    store.createGuest("Guest 1", "t1", PROGRESS);
    store.createGuest("Guest 2", "t2", PROGRESS);
    clock.now = 2000;
    store.save([{ name: "Guest 2", progress: PROGRESS }]);
    expect(store.removeGuests(1500)).toBe(1);
    expect([!!store.load("Alice"), !!store.load("Guest 1"), !!store.load("Guest 2")]).toEqual([true, false, true]);
  });

  it("saving a name that does not exist does nothing", () => {
    const store = makeStore();
    store.save([{ name: "Nobody", progress: PROGRESS }]);
    expect(store.load("Nobody")).toBeUndefined();
  });
});

describe("SQLite character store on disk", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("opens a database from before there were guests", () => {
    const dir = mkdtempSync(join(tmpdir(), "prymoris-"));
    dirs.push(dir);
    const path = join(dir, "characters.db");
    const old = new DatabaseSync(path);
    old.exec("CREATE TABLE characters (name TEXT PRIMARY KEY, pin_hash TEXT NOT NULL, progress TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)");
    old.prepare("INSERT INTO characters VALUES (?, ?, ?, 1, 1)").run("Alice", "hash", serializeProgress(PROGRESS));
    old.close();

    const store = new SqliteCharacterStore(path, () => "fire");
    expect(store.load("Alice")).toEqual({ pinHash: "hash", progress: PROGRESS });
    expect(store.createGuest("Guest 1", "t1", PROGRESS)).toBe(true);
    expect(() => store.setLastIp("Alice", "203.0.113.1")).not.toThrow();
    expect(store.removeGuests(Date.now() + 1000)).toBe(1);
    expect(store.load("Alice")).toBeDefined();
    store.close();
  });

  it("goes on with the play time that was only kept for guests before", () => {
    const dir = mkdtempSync(join(tmpdir(), "prymoris-"));
    dirs.push(dir);
    const path = join(dir, "characters.db");
    const first = new SqliteCharacterStore(path, () => "fire");
    first.createGuest("Guest 1", "t1", PROGRESS);
    first.addPlayTime([{ name: "Guest 1", ms: 5000 }]);
    first.close();
    const old = new DatabaseSync(path);
    old.exec("ALTER TABLE characters RENAME COLUMN total_play_ms TO guest_played_ms");
    old.close();

    const store = new SqliteCharacterStore(path, () => "fire");
    store.addPlayTime([{ name: "Guest 1", ms: 1000 }]);
    expect(store.loadGuest("t1")!.playedMs).toBe(6000);
    store.close();
  });

  it("keeps characters after closing and opening again, and creates its folder", () => {
    const dir = mkdtempSync(join(tmpdir(), "prymoris-"));
    dirs.push(dir);
    const path = join(dir, "sub", "characters.db");
    const first = new SqliteCharacterStore(path, () => "fire");
    first.create("Alice", "hash", PROGRESS);
    first.close();

    const second = new SqliteCharacterStore(path, () => "fire");
    expect(second.load("Alice")).toEqual({ pinHash: "hash", progress: PROGRESS });
    second.close();
  });
});

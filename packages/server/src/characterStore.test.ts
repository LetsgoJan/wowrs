import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it, expect } from "vitest";
import { emptyInventory, perElement } from "@wowrs/shared";
import { MemoryCharacterStore, SqliteCharacterStore, type CharacterStore } from "./characterStore";
import type { SavedProgress } from "./progress";

const PROGRESS: SavedProgress = {
  elementXp: { ...perElement(0), ice: 1234.5 },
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

const stores: [string, () => CharacterStore][] = [
  ["memory", () => new MemoryCharacterStore()],
  ["sqlite", () => new SqliteCharacterStore(":memory:", () => "fire")],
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

  it("keeps characters after closing and opening again, and creates its folder", () => {
    const dir = mkdtempSync(join(tmpdir(), "wowrs-"));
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

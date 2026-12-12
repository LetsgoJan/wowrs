import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Element } from "@wowrs/shared";
import { parseProgress, serializeProgress, type SavedProgress } from "./progress";

export interface StoredCharacter {
  /** Made by hashPin; the PIN itself is never stored. */
  pinHash: string;
  progress: SavedProgress;
}

/** Where characters are kept, by name (case-sensitive). */
export interface CharacterStore {
  load(name: string): StoredCharacter | undefined;
  /** Creates a character; false when the name already exists (nothing changes then). */
  create(name: string, pinHash: string, progress: SavedProgress): boolean;
  /** Saves the progress of existing characters, all at once. */
  save(entries: readonly { name: string; progress: SavedProgress }[]): void;
  close(): void;
}

/** Keeps characters in memory only: for tests. */
export class MemoryCharacterStore implements CharacterStore {
  private characters = new Map<string, { pinHash: string; json: string }>();

  load(name: string): StoredCharacter | undefined {
    const c = this.characters.get(name);
    return c && { pinHash: c.pinHash, progress: JSON.parse(c.json) as SavedProgress };
  }

  create(name: string, pinHash: string, progress: SavedProgress): boolean {
    if (this.characters.has(name)) return false;
    this.characters.set(name, { pinHash, json: JSON.stringify(progress) });
    return true;
  }

  save(entries: readonly { name: string; progress: SavedProgress }[]): void {
    for (const { name, progress } of entries) {
      const c = this.characters.get(name);
      if (c) c.json = JSON.stringify(progress);
    }
  }

  close(): void {}
}

/**
 * Keeps characters in an SQLite file (one table; the progress as JSON, so new fields need no
 * migration). `fallbackElement` picks the active element when a saved one is missing or invalid.
 */
export class SqliteCharacterStore implements CharacterStore {
  private db: DatabaseSync;

  constructor(
    path: string,
    private fallbackElement: () => Element,
  ) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec(`CREATE TABLE IF NOT EXISTS characters (
      name TEXT PRIMARY KEY,
      pin_hash TEXT NOT NULL,
      progress TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
  }

  load(name: string): StoredCharacter | undefined {
    const row = this.db.prepare("SELECT pin_hash, progress FROM characters WHERE name = ?").get(name) as
      | { pin_hash: string; progress: string }
      | undefined;
    return row && { pinHash: row.pin_hash, progress: parseProgress(row.progress, this.fallbackElement()) };
  }

  create(name: string, pinHash: string, progress: SavedProgress): boolean {
    const now = Date.now();
    const result = this.db
      .prepare("INSERT OR IGNORE INTO characters (name, pin_hash, progress, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .run(name, pinHash, serializeProgress(progress), now, now);
    return result.changes === 1;
  }

  save(entries: readonly { name: string; progress: SavedProgress }[]): void {
    if (entries.length === 0) return;
    const update = this.db.prepare("UPDATE characters SET progress = ?, updated_at = ? WHERE name = ?");
    const now = Date.now();
    this.db.exec("BEGIN");
    try {
      for (const { name, progress } of entries) update.run(serializeProgress(progress), now, name);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  close(): void {
    this.db.close();
  }
}

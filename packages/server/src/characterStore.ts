import type { DatabaseSync } from "node:sqlite";
import type { Element } from "@prymoris/shared";
import { openDatabase, transaction } from "./database";
import { parseProgress, serializeProgress, type SavedProgress } from "./progress";

export interface StoredCharacter {
  /** Made by hashPin; the PIN itself is never stored. Null for a guest: it has no PIN, so nobody can log in to it. */
  pinHash: string | null;
  progress: SavedProgress;
}

/** A guest: a character without a PIN, found by the hash of the secret token its browser keeps. */
export interface StoredGuest {
  name: string;
  progress: SavedProgress;
  /** How long it has played (ms). */
  playedMs: number;
}

/** Where characters are kept, by name (case-sensitive). */
export interface CharacterStore {
  load(name: string): StoredCharacter | undefined;
  /** Creates a character; false when the name already exists (nothing changes then). */
  create(name: string, pinHash: string, progress: SavedProgress): boolean;
  /** Saves the progress of existing characters, all at once. */
  save(entries: readonly { name: string; progress: SavedProgress }[]): void;
  /** Creates a guest; false when the name already exists (nothing changes then). */
  createGuest(name: string, tokenHash: string, progress: SavedProgress): boolean;
  loadGuest(tokenHash: string): StoredGuest | undefined;
  /** Adds to the total play time of existing characters, accounts and guests, all at once. */
  addPlayTime(entries: readonly { name: string; ms: number }[]): void;
  /** Turns a guest into an account: a new name and a PIN, and its token no longer works. False when the name exists. */
  claimGuest(name: string, newName: string, pinHash: string): boolean;
  /** Gives an account another name; false when that name exists (nothing changes then). Its old name is free again. */
  rename(name: string, newName: string): boolean;
  setPin(name: string, pinHash: string): void;
  /** The IP address a character was last played from. */
  setLastIp(name: string, ip: string): void;
  /** Every character, accounts and guests, with its progress. */
  all(): { name: string; progress: SavedProgress; playedMs: number }[];
  /** Removes the guests last saved before this time (ms); returns how many. */
  removeGuests(savedBefore: number): number;
  close(): void;
}

interface MemoryCharacter {
  pinHash: string | null;
  json: string;
  tokenHash: string | null;
  playedMs: number;
  savedAt: number;
  lastIp?: string;
}

/** Keeps characters in memory only: for tests. */
export class MemoryCharacterStore implements CharacterStore {
  private characters = new Map<string, MemoryCharacter>();

  constructor(private now: () => number = Date.now) {}

  all(): { name: string; progress: SavedProgress; playedMs: number }[] {
    return [...this.characters].map(([name, c]) => ({ name, progress: JSON.parse(c.json) as SavedProgress, playedMs: c.playedMs }));
  }

  load(name: string): StoredCharacter | undefined {
    const c = this.characters.get(name);
    return c && { pinHash: c.pinHash, progress: JSON.parse(c.json) as SavedProgress };
  }

  create(name: string, pinHash: string, progress: SavedProgress): boolean {
    if (this.characters.has(name)) return false;
    this.characters.set(name, { pinHash, json: JSON.stringify(progress), tokenHash: null, playedMs: 0, savedAt: this.now() });
    return true;
  }

  createGuest(name: string, tokenHash: string, progress: SavedProgress): boolean {
    if (this.characters.has(name)) return false;
    this.characters.set(name, { pinHash: null, json: JSON.stringify(progress), tokenHash, playedMs: 0, savedAt: this.now() });
    return true;
  }

  loadGuest(tokenHash: string): StoredGuest | undefined {
    for (const [name, c] of this.characters) {
      if (c.tokenHash === tokenHash) return { name, progress: JSON.parse(c.json) as SavedProgress, playedMs: c.playedMs };
    }
    return undefined;
  }

  addPlayTime(entries: readonly { name: string; ms: number }[]): void {
    for (const { name, ms } of entries) {
      const c = this.characters.get(name);
      if (c) c.playedMs += Math.round(ms);
    }
  }

  claimGuest(name: string, newName: string, pinHash: string): boolean {
    const c = this.characters.get(name);
    if (!c?.tokenHash || this.characters.has(newName)) return false;
    this.characters.delete(name);
    this.characters.set(newName, { ...c, pinHash, tokenHash: null });
    return true;
  }

  rename(name: string, newName: string): boolean {
    const c = this.characters.get(name);
    if (!c || c.tokenHash || this.characters.has(newName)) return false;
    this.characters.delete(name);
    this.characters.set(newName, c);
    return true;
  }

  setPin(name: string, pinHash: string): void {
    const c = this.characters.get(name);
    if (c && !c.tokenHash) c.pinHash = pinHash;
  }

  setLastIp(name: string, ip: string): void {
    const c = this.characters.get(name);
    if (c) c.lastIp = ip;
  }

  lastIp(name: string): string | undefined {
    return this.characters.get(name)?.lastIp;
  }

  removeGuests(savedBefore: number): number {
    const old = [...this.characters].filter(([, c]) => c.tokenHash && c.savedAt < savedBefore);
    for (const [name] of old) this.characters.delete(name);
    return old.length;
  }

  save(entries: readonly { name: string; progress: SavedProgress }[]): void {
    for (const { name, progress } of entries) {
      const c = this.characters.get(name);
      if (c) Object.assign(c, { json: JSON.stringify(progress), savedAt: this.now() });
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
    private now: () => number = Date.now,
  ) {
    this.db = openDatabase(path);
    this.db.exec(`CREATE TABLE IF NOT EXISTS characters (
      name TEXT PRIMARY KEY,
      pin_hash TEXT NOT NULL,
      progress TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`);
    // Guests came later: databases from before have no columns for them. A guest has an empty pin_hash.
    const columns = (this.db.prepare("PRAGMA table_info(characters)").all() as { name: string }[]).map((c) => c.name);
    if (!columns.includes("guest_token_hash")) this.db.exec("ALTER TABLE characters ADD COLUMN guest_token_hash TEXT");
    // The play time was only kept for guests before; now it is the total of every character.
    if (!columns.includes("total_play_ms")) {
      this.db.exec(
        columns.includes("guest_played_ms")
          ? "ALTER TABLE characters RENAME COLUMN guest_played_ms TO total_play_ms"
          : "ALTER TABLE characters ADD COLUMN total_play_ms INTEGER NOT NULL DEFAULT 0",
      );
    }
    // Null: not played since the address is kept.
    if (!columns.includes("last_ip")) this.db.exec("ALTER TABLE characters ADD COLUMN last_ip TEXT");
    this.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS guest_tokens ON characters (guest_token_hash) WHERE guest_token_hash IS NOT NULL");
  }

  load(name: string): StoredCharacter | undefined {
    const row = this.db.prepare("SELECT pin_hash, progress FROM characters WHERE name = ?").get(name) as
      | { pin_hash: string; progress: string }
      | undefined;
    return row && { pinHash: row.pin_hash || null, progress: parseProgress(row.progress, this.fallbackElement()) };
  }

  createGuest(name: string, tokenHash: string, progress: SavedProgress): boolean {
    const now = this.now();
    const result = this.db
      .prepare("INSERT OR IGNORE INTO characters (name, pin_hash, progress, created_at, updated_at, guest_token_hash) VALUES (?, '', ?, ?, ?, ?)")
      .run(name, serializeProgress(progress), now, now, tokenHash);
    return result.changes === 1;
  }

  loadGuest(tokenHash: string): StoredGuest | undefined {
    const row = this.db.prepare("SELECT name, progress, total_play_ms FROM characters WHERE guest_token_hash = ?").get(tokenHash) as
      | { name: string; progress: string; total_play_ms: number }
      | undefined;
    return row && { name: row.name, progress: parseProgress(row.progress, this.fallbackElement()), playedMs: row.total_play_ms };
  }

  addPlayTime(entries: readonly { name: string; ms: number }[]): void {
    if (entries.length === 0) return;
    const update = this.db.prepare("UPDATE characters SET total_play_ms = total_play_ms + ? WHERE name = ?");
    transaction(this.db, () => {
      for (const { name, ms } of entries) update.run(Math.round(ms), name);
    });
  }

  claimGuest(name: string, newName: string, pinHash: string): boolean {
    // OR IGNORE: when the new name exists already, nothing changes.
    const result = this.db
      .prepare("UPDATE OR IGNORE characters SET name = ?, pin_hash = ?, guest_token_hash = NULL WHERE name = ? AND guest_token_hash IS NOT NULL")
      .run(newName, pinHash, name);
    return result.changes === 1;
  }

  rename(name: string, newName: string): boolean {
    const result = this.db
      .prepare("UPDATE OR IGNORE characters SET name = ? WHERE name = ? AND guest_token_hash IS NULL")
      .run(newName, name);
    return result.changes === 1;
  }

  all(): { name: string; progress: SavedProgress; playedMs: number }[] {
    const rows = this.db.prepare("SELECT name, progress, total_play_ms FROM characters").all() as { name: string; progress: string; total_play_ms: number }[];
    return rows.map(({ name, progress, total_play_ms }) => ({ name, progress: parseProgress(progress, this.fallbackElement()), playedMs: total_play_ms }));
  }

  setPin(name: string, pinHash: string): void {
    this.db.prepare("UPDATE characters SET pin_hash = ? WHERE name = ? AND guest_token_hash IS NULL").run(pinHash, name);
  }

  setLastIp(name: string, ip: string): void {
    this.db.prepare("UPDATE characters SET last_ip = ? WHERE name = ?").run(ip, name);
  }

  removeGuests(savedBefore: number): number {
    return Number(this.db.prepare("DELETE FROM characters WHERE guest_token_hash IS NOT NULL AND updated_at < ?").run(savedBefore).changes);
  }

  create(name: string, pinHash: string, progress: SavedProgress): boolean {
    const now = this.now();
    const result = this.db
      .prepare("INSERT OR IGNORE INTO characters (name, pin_hash, progress, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
      .run(name, pinHash, serializeProgress(progress), now, now);
    return result.changes === 1;
  }

  save(entries: readonly { name: string; progress: SavedProgress }[]): void {
    if (entries.length === 0) return;
    const update = this.db.prepare("UPDATE characters SET progress = ?, updated_at = ? WHERE name = ?");
    const now = this.now();
    transaction(this.db, () => {
      for (const { name, progress } of entries) update.run(serializeProgress(progress), now, name);
    });
  }

  close(): void {
    this.db.close();
  }
}

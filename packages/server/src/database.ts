import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

/** Opens the database file at `path` (or ":memory:"), and makes it and its folder when they are not there. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL");
  return db;
}

/** Does all of `work`, or nothing of it when it fails. */
export function transaction<T>(db: DatabaseSync, work: () => T, begin: "BEGIN" | "BEGIN IMMEDIATE" = "BEGIN"): T {
  db.exec(begin);
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

/** An id from the key of a row; 0 (no row has it) when it is not a number. */
export function rowId(key: string): number {
  return /^\d{1,15}$/.test(key) ? Number(key) : 0;
}

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ARENA_HISTORY_PAGE_SIZE, type ArenaMatch } from "@wowrs/shared";

/**
 * The match history of the arena (see Arena in docs/DESIGN.md): every duel and ranked match, in a table of its own in
 * the same SQLite file as the characters. The names are columns, so they can follow a character that is renamed; the
 * rest is JSON, so new fields need no migration.
 */
export class ArenaStore {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec("CREATE TABLE IF NOT EXISTS arena_matches (id INTEGER PRIMARY KEY AUTOINCREMENT, name_a TEXT NOT NULL, name_b TEXT NOT NULL, details TEXT NOT NULL)");
  }

  add(match: ArenaMatch): void {
    const [a, b] = match.fighters;
    this.db.prepare("INSERT INTO arena_matches (name_a, name_b, details) VALUES (?, ?, ?)").run(a.name, b.name, JSON.stringify(match));
  }

  /** A page of the history, the newest first; a page past the end is the last one. */
  page(page: number): { page: number; pages: number; matches: ArenaMatch[] } {
    const { count } = this.db.prepare("SELECT COUNT(*) AS count FROM arena_matches").get() as { count: number };
    const pages = Math.max(1, Math.ceil(count / ARENA_HISTORY_PAGE_SIZE));
    const shown = Math.min(Math.max(0, page), pages - 1);
    const rows = this.db
      .prepare("SELECT name_a, name_b, details FROM arena_matches ORDER BY id DESC LIMIT ? OFFSET ?")
      .all(ARENA_HISTORY_PAGE_SIZE, shown * ARENA_HISTORY_PAGE_SIZE) as { name_a: string; name_b: string; details: string }[];
    const matches = rows.map(({ name_a, name_b, details }) => {
      const match = JSON.parse(details) as ArenaMatch;
      const [a, b] = match.fighters;
      return { ...match, fighters: [{ ...a, name: name_a }, { ...b, name: name_b }] } satisfies ArenaMatch;
    });
    return { page: shown, pages, matches };
  }

  /** A character has another name: its matches go along. */
  rename(name: string, newName: string): void {
    this.db.prepare("UPDATE arena_matches SET name_a = ? WHERE name_a = ?").run(newName, name);
    this.db.prepare("UPDATE arena_matches SET name_b = ? WHERE name_b = ?").run(newName, name);
  }

  close(): void {
    this.db.close();
  }
}

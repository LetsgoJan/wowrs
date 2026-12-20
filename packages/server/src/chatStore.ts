import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { CHAT_HISTORY, isChatLine, type ChatLine } from "@wowrs/shared";

/** Where the last lines of the chat are kept, so they are still there after a restart. */
export interface ChatStore {
  /** The last CHAT_HISTORY lines, the newest last. */
  load(): ChatLine[];
  add(line: ChatLine): void;
}

/**
 * Keeps the last lines of the chat in the same SQLite file as the characters, in a table of its own
 * (a line as JSON, so new fields need no migration). Every new line removes the ones that are too old.
 */
export class SqliteChatStore implements ChatStore {
  private db: DatabaseSync;
  private insert: StatementSync;
  private prune: StatementSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL");
    // A chat line does not wait for the disk: only when the whole computer stops, the last lines can be lost.
    // This counts for this connection only, not for the characters.
    this.db.exec("PRAGMA synchronous = NORMAL");
    this.db.exec("CREATE TABLE IF NOT EXISTS chat_lines (id INTEGER PRIMARY KEY AUTOINCREMENT, line TEXT NOT NULL)");
    this.insert = this.db.prepare("INSERT INTO chat_lines (line) VALUES (?)");
    this.prune = this.db.prepare("DELETE FROM chat_lines WHERE id <= ?");
  }

  load(): ChatLine[] {
    const rows = this.db.prepare("SELECT line FROM chat_lines ORDER BY id DESC LIMIT ?").all(CHAT_HISTORY) as { line: string }[];
    return rows.reverse().flatMap((row) => parseLine(row.line) ?? []);
  }

  add(line: ChatLine): void {
    this.db.exec("BEGIN");
    try {
      const { lastInsertRowid } = this.insert.run(JSON.stringify(line));
      this.prune.run(Number(lastInsertRowid) - CHAT_HISTORY);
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

/** A saved line, or null when it is not valid (then it is left out). */
function parseLine(json: string): ChatLine | null {
  try {
    const line: unknown = JSON.parse(json);
    return isChatLine(line) ? line : null;
  } catch {
    return null;
  }
}

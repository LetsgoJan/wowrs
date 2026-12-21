import type { DatabaseSync } from "node:sqlite";
import { CHAT_MAX_LENGTH, FRIEND_MESSAGE_MAX, isChatLine, type AdminTable, type AdminValues, type ChatLine } from "@wowrs/shared";
import { AdminError } from "./adminError";

/** The tables of the admin window that are not of the characters or the posts, votes and comments of the dev board. */
export type SocialTable = Extract<AdminTable, "board_deleted_versions" | "friend_requests" | "friendships" | "friend_messages" | "friend_reads" | "chat_lines">;

export const SOCIAL_TABLES: readonly SocialTable[] = ["board_deleted_versions", "friend_requests", "friendships", "friend_messages", "friend_reads", "chat_lines"];

export function isSocialTable(table: AdminTable): table is SocialTable {
  return (SOCIAL_TABLES as readonly string[]).includes(table);
}

/** Where a search looks, the default order of the list, and what each column of the list sorts by (see ADMIN_LIST). */
export const SOCIAL_LISTS: Record<SocialTable, { search: string[]; order: string; sorts: string[] }> = {
  board_deleted_versions: { search: ["version"], order: "version DESC", sorts: ["version"] },
  friend_requests: { search: ["sender", "receiver"], order: "created_at DESC, sender, receiver", sorts: ["sender", "receiver", "created_at"] },
  friendships: { search: ["a", "b"], order: "created_at DESC, a, b", sorts: ["a", "b", "created_at"] },
  friend_messages: { search: ["id", "sender", "receiver", "text"], order: "id DESC", sorts: ["id", "sender", "receiver", "text", "created_at"] },
  friend_reads: { search: ["reader", "friend"], order: "reader, friend", sorts: ["reader", "friend", "last_read"] },
  chat_lines: {
    search: ["id", "line"],
    order: "id DESC",
    sorts: ["id", "json_extract(line, '$.kind')", "json_extract(line, '$.name')", "json_extract(line, '$.text')"],
  },
};

interface PairRow {
  first: string;
  second: string;
  created_at: number;
}
interface MessageRow {
  id: number;
  sender: string;
  receiver: string;
  text: string;
  created_at: number;
}
interface ChatRow {
  id: number;
  line: string;
}

/** The two columns of a table of pairs of characters. */
const PAIRS = {
  friend_requests: ["sender", "receiver"],
  friendships: ["a", "b"],
} as const;
type PairTable = keyof typeof PAIRS;

/**
 * The friends tables, the chat lines and the deleted versions of the patch notes in the admin window (see Admin in
 * docs/DESIGN.md). Checks every value; AdminTables does the rest (the list, transactions).
 */
export class SocialTables {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number,
  ) {}

  /** The key and the cells of the list of a row. */
  listRow(table: SocialTable, raw: unknown): { key: string; cells: (string | number)[] } {
    const row = raw as Record<string, string | number>;
    switch (table) {
      case "board_deleted_versions":
        return { key: String(row.version), cells: [row.version] };
      case "friend_requests":
      case "friendships": {
        const [first, second] = PAIRS[table];
        return { key: `${row[first]}/${row[second]}`, cells: [row[first], row[second], row.created_at] };
      }
      case "friend_messages":
        return { key: String(row.id), cells: [row.id, row.sender, row.receiver, row.text, row.created_at] };
      case "friend_reads":
        return { key: `${row.reader}/${row.friend}`, cells: [row.reader, row.friend, row.last_read] };
      case "chat_lines": {
        const line = readStoredLine(String(row.line));
        return { key: String(row.id), cells: [row.id, line?.kind ?? "?", line?.kind === "player" ? line.name : "", line?.text ?? String(row.line)] };
      }
    }
  }

  open(table: SocialTable, key: string): AdminValues | null {
    switch (table) {
      case "board_deleted_versions":
        return values(this.db.prepare("SELECT version FROM board_deleted_versions WHERE version = ?").get(key));
      case "friend_requests":
      case "friendships": {
        const row = this.pair(table, key);
        if (!row) return null;
        const [first, second] = PAIRS[table];
        return { [first]: row.first, [second]: row.second, created_at: String(row.created_at) };
      }
      case "friend_messages":
        return values(this.message(key));
      case "friend_reads": {
        const [reader, friend] = split(key);
        return values(this.db.prepare("SELECT * FROM friend_reads WHERE reader = ? AND friend = ?").get(reader, friend));
      }
      case "chat_lines": {
        const row = this.chatLine(key);
        return row ? { id: String(row.id), line: row.line } : null;
      }
    }
  }

  /** What a new row starts with, made by the account `admin`. */
  blank(table: SocialTable, admin: string): AdminValues {
    switch (table) {
      case "friend_requests":
        return { sender: admin, receiver: "" };
      case "friendships":
        return { a: admin, b: "" };
      case "friend_messages":
        return { sender: admin, receiver: "", text: "" };
      case "chat_lines":
        return { line: JSON.stringify({ kind: "system", text: "" }) };
      default:
        return {};
    }
  }

  /** Changes the given values of a row, or makes a new one; returns its key. */
  save(table: SocialTable, key: string | null, given: AdminValues): string {
    switch (table) {
      case "friend_requests":
      case "friendships":
        return this.savePair(table, key, given);
      case "friend_messages":
        return this.saveMessage(key, given);
      case "chat_lines":
        return this.saveChatLine(key, given);
      default:
        throw new AdminError("This table can only be looked at and deleted from.");
    }
  }

  delete(table: SocialTable, key: string): void {
    switch (table) {
      case "board_deleted_versions":
        this.db.prepare("DELETE FROM board_deleted_versions WHERE version = ?").run(key);
        return;
      case "friend_requests":
      case "friendships": {
        const [first, second] = PAIRS[table];
        const [a, b] = split(key);
        this.db.prepare(`DELETE FROM ${table} WHERE ${first} = ? AND ${second} = ?`).run(a, b);
        return;
      }
      case "friend_messages":
        this.db.prepare("DELETE FROM friend_messages WHERE id = ?").run(rowId(key));
        return;
      case "friend_reads": {
        const [reader, friend] = split(key);
        this.db.prepare("DELETE FROM friend_reads WHERE reader = ? AND friend = ?").run(reader, friend);
        return;
      }
      case "chat_lines":
        this.db.prepare("DELETE FROM chat_lines WHERE id = ?").run(rowId(key));
        return;
    }
  }

  // ---- friends ----

  private pair(table: PairTable, key: string): PairRow | undefined {
    const [first, second] = PAIRS[table];
    const [a, b] = split(key);
    return this.db.prepare(`SELECT ${first} AS first, ${second} AS second, created_at FROM ${table} WHERE ${first} = ? AND ${second} = ?`).get(a, b) as
      | PairRow
      | undefined;
  }

  private savePair(table: PairTable, key: string | null, given: AdminValues): string {
    const row = key === null ? undefined : this.pair(table, key);
    if (key !== null && !row) throw new AdminError("This row is gone.");
    const [firstColumn, secondColumn] = PAIRS[table];
    const first = this.character(given[firstColumn] ?? row?.first ?? "");
    const second = this.character(given[secondColumn] ?? row?.second ?? "");
    if (first === second) throw new AdminError("Nobody can be its own friend.");
    // Another row of this table with the same two, in either order (this row itself may stay, or be turned around).
    const sameTwo = (this.db.prepare(`SELECT ${firstColumn} AS a, ${secondColumn} AS b FROM ${table} WHERE (${firstColumn} = ? AND ${secondColumn} = ?) OR (${firstColumn} = ? AND ${secondColumn} = ?)`).all(first, second, second, first) as { a: string; b: string }[])
      .some((r) => !row || r.a !== row.first || r.b !== row.second);
    if (table === "friendships" && sameTwo) throw new AdminError(`${first} and ${second} are friends already.`);
    if (table === "friend_requests" && this.areFriends(first, second)) throw new AdminError(`${first} and ${second} are friends already.`);
    if (table === "friend_requests" && sameTwo) throw new AdminError(`There is a request between ${first} and ${second} already.`);
    if (row) {
      this.db.prepare(`UPDATE ${table} SET ${firstColumn} = ?, ${secondColumn} = ? WHERE ${firstColumn} = ? AND ${secondColumn} = ?`).run(first, second, row.first, row.second);
    } else {
      this.db.prepare(`INSERT INTO ${table} (${firstColumn}, ${secondColumn}, created_at) VALUES (?, ?, ?)`).run(first, second, this.now());
    }
    return `${first}/${second}`;
  }

  private areFriends(a: string, b: string): boolean {
    return this.db.prepare("SELECT 1 FROM friendships WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)").get(a, b, b, a) !== undefined;
  }

  private message(key: string): MessageRow | undefined {
    return this.db.prepare("SELECT * FROM friend_messages WHERE id = ?").get(rowId(key)) as MessageRow | undefined;
  }

  private saveMessage(key: string | null, given: AdminValues): string {
    const row = key === null ? undefined : this.message(key);
    if (key !== null && !row) throw new AdminError("This message is gone.");
    const sender = this.character(given.sender ?? row?.sender ?? "");
    const receiver = this.character(given.receiver ?? row?.receiver ?? "");
    if (sender === receiver) throw new AdminError("A message goes to somebody else than its sender.");
    const text = given.text === undefined && row ? row.text : cleanText(given.text ?? "", FRIEND_MESSAGE_MAX);
    if (!text) throw new AdminError("A message needs a text.");
    if (row) {
      this.db.prepare("UPDATE friend_messages SET sender = ?, receiver = ?, text = ? WHERE id = ?").run(sender, receiver, text, row.id);
      return String(row.id);
    }
    const { lastInsertRowid } = this.db.prepare("INSERT INTO friend_messages (sender, receiver, text, created_at) VALUES (?, ?, ?, ?)").run(sender, receiver, text, this.now());
    return String(lastInsertRowid);
  }

  /** The name of a character that exists (an account or a guest). */
  private character(raw: string): string {
    const name = raw.trim();
    if (!this.db.prepare("SELECT 1 FROM characters WHERE name = ?").get(name)) throw new AdminError(`There is no character with the name ${JSON.stringify(name)}.`);
    return name;
  }

  // ---- the chat ----

  private chatLine(key: string): ChatRow | undefined {
    return this.db.prepare("SELECT * FROM chat_lines WHERE id = ?").get(rowId(key)) as ChatRow | undefined;
  }

  private saveChatLine(key: string | null, given: AdminValues): string {
    const row = key === null ? undefined : this.chatLine(key);
    if (key !== null && !row) throw new AdminError("This line is gone.");
    const line = JSON.stringify(readLine(given.line ?? row?.line ?? ""));
    if (row) {
      this.db.prepare("UPDATE chat_lines SET line = ? WHERE id = ?").run(line, row.id);
      return String(row.id);
    }
    return String(this.db.prepare("INSERT INTO chat_lines (line) VALUES (?)").run(line).lastInsertRowid);
  }
}

/** A chat line as the admin filled it in: only its own fields, with a text the chat could have. */
function readLine(value: string): ChatLine {
  let raw: unknown;
  try {
    raw = JSON.parse(value);
  } catch {
    throw new AdminError("Line: this is not valid JSON.");
  }
  if (!isChatLine(raw)) throw new AdminError('Line: fill in {"kind":"system","text":"..."} or a line of a player, with its senderId, name, element and text.');
  const text = cleanText(raw.text, CHAT_MAX_LENGTH);
  if (!text) throw new AdminError("Line: it needs a text.");
  return raw.kind === "system" ? { kind: "system", text } : { kind: "player", senderId: raw.senderId, name: raw.name, element: raw.element, text };
}

function readStoredLine(json: string): ChatLine | null {
  try {
    const line: unknown = JSON.parse(json);
    return isChatLine(line) ? line : null;
  } catch {
    return null;
  }
}

/** Trimmed, and refused when it is too long (rather than cut off without the admin knowing). */
function cleanText(raw: string, max: number): string {
  const text = raw.trim();
  if (text.length > max) throw new AdminError(`The text is longer than ${max} characters.`);
  return text;
}

/** The two names of a key "first/second". */
function split(key: string): [string, string] {
  const slash = key.indexOf("/");
  return slash < 0 ? [key, ""] : [key.slice(0, slash), key.slice(slash + 1)];
}

/** An id from a key; 0 (no row has it) when it is not a number. */
function rowId(key: string): number {
  return /^\d{1,15}$/.test(key) ? Number(key) : 0;
}

function values(row: unknown): AdminValues | null {
  return row ? Object.fromEntries(Object.entries(row as object).map(([name, value]) => [name, value === null ? "" : String(value)])) : null;
}

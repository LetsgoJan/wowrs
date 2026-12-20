import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  BOARD_COMMENTS_SHOWN,
  BOARD_COMMENT_INTERVAL_MS,
  BOARD_COMMENT_MAX,
  BOARD_PAGE_SIZE,
  BOARD_POST_INTERVAL_MS,
  BOARD_TEXT_MAX,
  cleanBoardText,
  cleanBoardTitle,
  type BoardItem,
  type BoardList,
  type BoardReply,
  type BoardRole,
  type BoardSort,
  type BoardTab,
  type BoardVote,
} from "@wowrs/shared";

/** A player in the game, as the board knows it. */
export interface BoardMember {
  name: string;
  guest: boolean;
  totalLevel: number;
}

interface ItemRow {
  id: number;
  tab: BoardTab;
  author: string;
  title: string;
  text: string;
  created_at: number;
  implemented_at: number | null;
  score: number;
  own_vote: BoardVote;
  comments: number;
}

const ONLY_READING = "Save your progress first: then you can vote and write.";

/** The items with their score, the vote of one player (the first parameter) and the number of comments. */
const SELECT_ITEMS = `SELECT i.*,
  COALESCE((SELECT SUM(vote * weight) FROM board_votes WHERE item_id = i.id), 0) AS score,
  COALESCE((SELECT vote FROM board_votes WHERE item_id = i.id AND voter = ?), 0) AS own_vote,
  (SELECT COUNT(*) FROM board_comments WHERE item_id = i.id) AS comments
  FROM board_items i`;

/**
 * The dev board (see Dev board in docs/DESIGN.md): its items, votes and comments, in the same
 * SQLite file as the characters, and who may do what. Accounts are known by their name.
 */
export class Board {
  private db: DatabaseSync;
  private devs: ReadonlySet<string>;
  private now: () => number;
  /** When each player last posted and commented (ms), by name. */
  private lastPost = new Map<string, number>();
  private lastComment = new Map<string, number>();

  constructor(path: string, devs: Iterable<string>, now: () => number = Date.now) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.devs = new Set(devs);
    this.now = now;
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec(`CREATE TABLE IF NOT EXISTS board_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tab TEXT NOT NULL,
      author TEXT NOT NULL,
      title TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS board_votes (
      item_id INTEGER NOT NULL,
      voter TEXT NOT NULL,
      vote INTEGER NOT NULL,
      weight INTEGER NOT NULL,
      PRIMARY KEY (item_id, voter)
    );
    CREATE INDEX IF NOT EXISTS board_voters ON board_votes (voter);
    CREATE TABLE IF NOT EXISTS board_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      author TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS board_comment_items ON board_comments (item_id)`);
    // Implemented posts came later: databases from before have no column for them.
    const columns = this.db.prepare("PRAGMA table_info(board_items)").all() as { name: string }[];
    if (!columns.some((c) => c.name === "implemented_at")) this.db.exec("ALTER TABLE board_items ADD COLUMN implemented_at INTEGER");
  }

  roleOf(member: BoardMember): BoardRole {
    if (member.guest) return "guest";
    return this.devs.has(member.name) ? "dev" : "player";
  }

  list(member: BoardMember, tab: BoardList, sort: BoardSort, page: number): BoardReply {
    const implemented = tab === "implemented";
    const newest = implemented ? "i.implemented_at DESC, i.id DESC" : "i.id DESC";
    const order = sort === "top" ? `score DESC, ${newest}` : newest;
    const where = implemented ? "i.implemented_at IS NOT NULL" : "i.implemented_at IS NULL AND i.tab = ?";
    // One more than a page, to know whether there is a next one.
    const rows = this.db
      .prepare(`${SELECT_ITEMS} WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .all(member.name, ...(implemented ? [] : [tab]), BOARD_PAGE_SIZE + 1, page * BOARD_PAGE_SIZE) as unknown as ItemRow[];
    return {
      type: "boardItems",
      tab,
      sort,
      page,
      more: rows.length > BOARD_PAGE_SIZE,
      items: rows.slice(0, BOARD_PAGE_SIZE).map((row) => this.itemView(member, row)),
      role: this.roleOf(member),
      votes: member.totalLevel,
    };
  }

  item(member: BoardMember, id: number): BoardReply {
    const row = this.row(member, id);
    if (!row) return { type: "boardGone", item: id };
    const comments = this.db
      .prepare("SELECT * FROM (SELECT id, author, text, created_at FROM board_comments WHERE item_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id")
      .all(id, BOARD_COMMENTS_SHOWN) as unknown as { id: number; author: string; text: string; created_at: number }[];
    return {
      type: "boardItem",
      item: this.itemView(member, row),
      text: row.text,
      comments: comments.map((c) => ({
        id: c.id,
        author: c.author,
        byDev: this.devs.has(c.author),
        text: c.text,
        age: this.age(c.created_at),
        canDelete: this.canDelete(member, c.author),
        afterImplemented: row.implemented_at !== null && c.created_at >= row.implemented_at,
      })),
      role: this.roleOf(member),
      votes: member.totalLevel,
    };
  }

  /** A vote up or down counts for the total level of the voter; neutral takes the vote away. */
  vote(member: BoardMember, id: number, vote: BoardVote): BoardReply {
    if (member.guest) return { type: "boardError", text: ONLY_READING };
    const row = this.row(member, id);
    if (!row) return { type: "boardGone", item: id };
    if (row.implemented_at !== null) return { type: "boardError", text: "This is in the game already: you can only comment on it." };
    if (vote === 0) this.db.prepare("DELETE FROM board_votes WHERE item_id = ? AND voter = ?").run(id, member.name);
    else this.db.prepare("INSERT OR REPLACE INTO board_votes (item_id, voter, vote, weight) VALUES (?, ?, ?, ?)").run(id, member.name, vote, member.totalLevel);
    const { score, own_vote } = this.row(member, id)!;
    return { type: "boardVoted", item: id, score, ownVote: own_vote };
  }

  post(member: BoardMember, tab: BoardTab, rawTitle: string, rawText: string): BoardReply {
    const role = this.roleOf(member);
    if (role === "guest") return { type: "boardError", text: ONLY_READING };
    if (tab === "dev" && role !== "dev") return { type: "boardError", text: "Only the developers can post here." };
    const title = cleanBoardTitle(rawTitle);
    if (!title) return { type: "boardError", text: "Give it a title." };
    const wait = role === "dev" ? 0 : this.wait(this.lastPost, member.name, BOARD_POST_INTERVAL_MS);
    if (wait > 0) return { type: "boardError", text: `You can post again in ${Math.ceil(wait / 60_000)} min.` };
    const now = this.now();
    this.lastPost.set(member.name, now);
    const { lastInsertRowid } = this.db
      .prepare("INSERT INTO board_items (tab, author, title, text, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(tab, member.name, title, cleanBoardText(rawText, BOARD_TEXT_MAX), now);
    return { type: "boardDone", done: "post", item: Number(lastInsertRowid) };
  }

  comment(member: BoardMember, id: number, raw: string): BoardReply {
    if (member.guest) return { type: "boardError", text: ONLY_READING };
    if (!this.row(member, id)) return { type: "boardGone", item: id };
    const text = cleanBoardText(raw, BOARD_COMMENT_MAX);
    if (!text) return { type: "boardError", text: "Write something first." };
    const wait = this.wait(this.lastComment, member.name, BOARD_COMMENT_INTERVAL_MS);
    if (wait > 0) return { type: "boardError", text: `You can comment again in ${Math.ceil(wait / 1000)} s.` };
    const now = this.now();
    this.lastComment.set(member.name, now);
    this.db.prepare("INSERT INTO board_comments (item_id, author, text, created_at) VALUES (?, ?, ?, ?)").run(id, member.name, text, now);
    return { type: "boardDone", done: "comment", item: id };
  }

  /** A developer marks an item as implemented now, or takes that back. Returns whether something changed. */
  setImplemented(member: BoardMember, id: number, implemented: boolean): boolean {
    if (this.roleOf(member) !== "dev") return false;
    // An item that is implemented already keeps its date.
    const { changes } = implemented
      ? this.db.prepare("UPDATE board_items SET implemented_at = ? WHERE id = ? AND implemented_at IS NULL").run(this.now(), id)
      : this.db.prepare("UPDATE board_items SET implemented_at = NULL WHERE id = ? AND implemented_at IS NOT NULL").run(id);
    return Number(changes) > 0;
  }

  /** Deletes an item with its votes and comments: the own one, or any for a developer. Returns whether it is gone. */
  deleteItem(member: BoardMember, id: number): boolean {
    const row = this.row(member, id);
    if (!row) return true;
    if (!this.canDelete(member, row.author)) return false;
    this.db.exec("BEGIN");
    try {
      this.db.prepare("DELETE FROM board_items WHERE id = ?").run(id);
      this.db.prepare("DELETE FROM board_votes WHERE item_id = ?").run(id);
      this.db.prepare("DELETE FROM board_comments WHERE item_id = ?").run(id);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    return true;
  }

  /** Deletes a comment: the own one, or any for a developer. Returns the item it was at, or null. */
  deleteComment(member: BoardMember, id: number): number | null {
    const row = this.db.prepare("SELECT item_id, author FROM board_comments WHERE id = ?").get(id) as { item_id: number; author: string } | undefined;
    if (!row || !this.canDelete(member, row.author)) return null;
    this.db.prepare("DELETE FROM board_comments WHERE id = ?").run(id);
    return row.item_id;
  }

  /** The votes of a player count for its total level of now. */
  setLevel(name: string, totalLevel: number): void {
    this.db.prepare("UPDATE board_votes SET weight = ? WHERE voter = ? AND weight <> ?").run(totalLevel, name, totalLevel);
  }

  /** An account has another name: what it wrote and voted goes along. */
  rename(name: string, newName: string): void {
    this.db.exec("BEGIN");
    try {
      this.db.prepare("UPDATE board_items SET author = ? WHERE author = ?").run(newName, name);
      this.db.prepare("UPDATE board_comments SET author = ? WHERE author = ?").run(newName, name);
      this.db.prepare("UPDATE board_votes SET voter = ? WHERE voter = ?").run(newName, name);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    for (const last of [this.lastPost, this.lastComment]) {
      const at = last.get(name);
      last.delete(name);
      if (at !== undefined) last.set(newName, at);
    }
  }

  close(): void {
    this.db.close();
  }

  private row(member: BoardMember, id: number): ItemRow | undefined {
    return this.db.prepare(`${SELECT_ITEMS} WHERE i.id = ?`).get(member.name, id) as ItemRow | undefined;
  }

  private itemView(member: BoardMember, row: ItemRow): BoardItem {
    return {
      id: row.id,
      tab: row.tab,
      title: row.title,
      author: row.author,
      byDev: this.devs.has(row.author),
      age: this.age(row.created_at),
      score: row.score,
      ownVote: member.guest ? 0 : row.own_vote,
      comments: row.comments,
      canDelete: this.canDelete(member, row.author),
      implementedAge: row.implemented_at === null ? null : this.age(row.implemented_at),
    };
  }

  private canDelete(member: BoardMember, author: string): boolean {
    return !member.guest && (member.name === author || this.devs.has(member.name));
  }

  private age(createdAt: number): number {
    return Math.max(0, this.now() - createdAt);
  }

  /** How long this player still has to wait (ms). */
  private wait(last: ReadonlyMap<string, number>, name: string, interval: number): number {
    const at = last.get(name);
    return at === undefined ? 0 : Math.max(0, at + interval - this.now());
  }
}

/** The accounts of the developers, from the setting DEV_ACCOUNTS: names with a comma between them. */
export function parseDevAccounts(setting: string | undefined): string[] {
  return (setting ?? "").split(",").flatMap((name) => name.trim() || []);
}

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  CHAT_TOO_FAST,
  FRIEND_MESSAGE_INTERVAL_MS,
  FRIEND_MESSAGES_KEPT,
  MAX_FRIENDS,
  cleanFriendMessage,
  type FriendMessage,
} from "@wowrs/shared";

/** The friends and requests of a player, without who is online (the server knows that). */
export interface FriendList {
  friends: { name: string; unread: number }[];
  incoming: string[];
  outgoing: string[];
}

/** What a request did: an error to show, or that the two are friends now. */
export type InviteResult = { error: string } | { friends: boolean };

/**
 * Friends, their requests and their messages (see Friends in docs/DESIGN.md), kept in the database by
 * the names of the characters. A character that gets another name keeps them, and one that is deleted
 * (also a guest that did not play for long) loses them: triggers on the characters table see to that,
 * however the name changes. So the characters table has to be there first (SqliteCharacterStore).
 */
export class Friends {
  private db: DatabaseSync;
  private now: () => number;
  /** When each player last sent a message (ms), by name. */
  private lastSent = new Map<string, number>();

  constructor(path: string, now: () => number = Date.now) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.now = now;
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode = WAL");
    this.db.exec(`CREATE TABLE IF NOT EXISTS friend_requests (
      sender TEXT NOT NULL,
      receiver TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (sender, receiver)
    );
    CREATE INDEX IF NOT EXISTS friend_request_receivers ON friend_requests (receiver);
    CREATE TABLE IF NOT EXISTS friendships (
      a TEXT NOT NULL,
      b TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (a, b)
    );
    CREATE INDEX IF NOT EXISTS friendships_b ON friendships (b);
    CREATE TABLE IF NOT EXISTS friend_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender TEXT NOT NULL,
      receiver TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS friend_message_pairs ON friend_messages (sender, receiver);
    CREATE INDEX IF NOT EXISTS friend_message_receivers ON friend_messages (receiver);
    CREATE TABLE IF NOT EXISTS friend_reads (
      reader TEXT NOT NULL,
      friend TEXT NOT NULL,
      last_read INTEGER NOT NULL,
      PRIMARY KEY (reader, friend)
    );
    CREATE INDEX IF NOT EXISTS friend_read_friends ON friend_reads (friend);
    CREATE TRIGGER IF NOT EXISTS friends_follow_name AFTER UPDATE OF name ON characters WHEN OLD.name <> NEW.name BEGIN
      UPDATE friend_requests SET sender = NEW.name WHERE sender = OLD.name;
      UPDATE friend_requests SET receiver = NEW.name WHERE receiver = OLD.name;
      UPDATE friendships SET a = NEW.name WHERE a = OLD.name;
      UPDATE friendships SET b = NEW.name WHERE b = OLD.name;
      UPDATE friend_messages SET sender = NEW.name WHERE sender = OLD.name;
      UPDATE friend_messages SET receiver = NEW.name WHERE receiver = OLD.name;
      UPDATE friend_reads SET reader = NEW.name WHERE reader = OLD.name;
      UPDATE friend_reads SET friend = NEW.name WHERE friend = OLD.name;
    END;
    CREATE TRIGGER IF NOT EXISTS friends_go_with_character AFTER DELETE ON characters BEGIN
      DELETE FROM friend_requests WHERE sender = OLD.name OR receiver = OLD.name;
      DELETE FROM friendships WHERE a = OLD.name OR b = OLD.name;
      DELETE FROM friend_messages WHERE sender = OLD.name OR receiver = OLD.name;
      DELETE FROM friend_reads WHERE reader = OLD.name OR friend = OLD.name;
    END`);
  }

  /** The friends of a player (with how many of their messages it did not read), and its requests. */
  list(name: string): FriendList {
    const friends = this.friendsOf(name)
      .map((friend) => ({ name: friend, unread: this.unread(name, friend) }))
      .sort((x, y) => x.name.localeCompare(y.name));
    const names = (sql: string) => (this.db.prepare(sql).all(name) as { name: string }[]).map((r) => r.name);
    return {
      friends,
      incoming: names("SELECT sender AS name FROM friend_requests WHERE receiver = ? ORDER BY created_at"),
      outgoing: names("SELECT receiver AS name FROM friend_requests WHERE sender = ? ORDER BY created_at"),
    };
  }

  friendsOf(name: string): string[] {
    const rows = this.db.prepare("SELECT b AS name FROM friendships WHERE a = ? UNION SELECT a AS name FROM friendships WHERE b = ?").all(name, name) as { name: string }[];
    return rows.map((r) => r.name);
  }

  /** Everybody whose list shows this player: its friends and the players it has a request with. */
  relatedTo(name: string): string[] {
    const { incoming, outgoing } = this.list(name);
    return [...new Set([...this.friendsOf(name), ...incoming, ...outgoing])];
  }

  areFriends(a: string, b: string): boolean {
    return this.db.prepare("SELECT 1 FROM friendships WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)").get(a, b, b, a) !== undefined;
  }

  /** `name` asks `target` to become friends. When `target` asked first, they are friends right away. */
  invite(name: string, target: string): InviteResult {
    if (target === name) return { error: "You cannot be your own friend." };
    if (!this.exists(target)) return { error: "There is no player with this name." };
    if (this.areFriends(name, target)) return { error: `You are already friends with ${target}.` };
    if (this.hasRequest(target, name)) return this.accept(name, target);
    if (this.hasRequest(name, target)) return { error: `You already asked ${target}.` };
    const full = this.fullError(name, target);
    if (full) return { error: full };
    this.db.prepare("INSERT INTO friend_requests (sender, receiver, created_at) VALUES (?, ?, ?)").run(name, target, this.now());
    return { friends: false };
  }

  /** `name` accepts the request of `sender`. */
  accept(name: string, sender: string): InviteResult {
    if (!this.hasRequest(sender, name)) return { error: `${sender} did not ask you.` };
    const full = this.fullError(name, sender);
    if (full) return { error: full };
    this.transaction(() => {
      this.deleteRequests(name, sender);
      this.db.prepare("INSERT OR IGNORE INTO friendships (a, b, created_at) VALUES (?, ?, ?)").run(sender, name, this.now());
    });
    return { friends: true };
  }

  /** `name` declines the request of `sender`. False when there was none. */
  decline(name: string, sender: string): boolean {
    return Number(this.db.prepare("DELETE FROM friend_requests WHERE sender = ? AND receiver = ?").run(sender, name).changes) > 0;
  }

  /** `name` takes back its request to `receiver`. False when there was none. */
  cancel(name: string, receiver: string): boolean {
    return this.decline(receiver, name);
  }

  /** The two are not friends any more; their messages go too. False when they were not friends. */
  remove(name: string, friend: string): boolean {
    if (!this.areFriends(name, friend)) return false;
    this.transaction(() => {
      this.db.prepare("DELETE FROM friendships WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)").run(name, friend, friend, name);
      this.db.prepare("DELETE FROM friend_messages WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)").run(name, friend, friend, name);
      this.db.prepare("DELETE FROM friend_reads WHERE (reader = ? AND friend = ?) OR (reader = ? AND friend = ?)").run(name, friend, friend, name);
    });
    return true;
  }

  /** The messages of `name` and `friend`, the oldest first; they count as read by `name` from now on. */
  messages(name: string, friend: string): FriendMessage[] {
    if (!this.areFriends(name, friend)) return [];
    const rows = this.db
      .prepare("SELECT id, sender, text, created_at FROM friend_messages WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?) ORDER BY id")
      .all(name, friend, friend, name) as { id: number; sender: string; text: string; created_at: number }[];
    const last = rows.at(-1);
    if (last) this.db.prepare("INSERT OR REPLACE INTO friend_reads (reader, friend, last_read) VALUES (?, ?, ?)").run(name, friend, last.id);
    const now = this.now();
    return rows.map((r) => ({ mine: r.sender === name, text: r.text, age: Math.max(0, now - r.created_at) }));
  }

  /** `name` sends a message to `friend`: whether it was sent (an empty one is not), or why it could not be. */
  send(name: string, friend: string, raw: string): { error: string } | { sent: boolean } {
    if (!this.areFriends(name, friend)) return { error: "You can only send messages to friends." };
    const text = cleanFriendMessage(raw);
    if (!text) return { sent: false };
    const now = this.now();
    const last = this.lastSent.get(name);
    if (last !== undefined && now - last < FRIEND_MESSAGE_INTERVAL_MS) return { error: CHAT_TOO_FAST };
    this.lastSent.set(name, now);
    this.transaction(() => {
      this.db.prepare("INSERT INTO friend_messages (sender, receiver, text, created_at) VALUES (?, ?, ?, ?)").run(name, friend, text, now);
      // Only the last ones are kept.
      this.db
        .prepare(
          `DELETE FROM friend_messages WHERE ((sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)) AND id NOT IN (
            SELECT id FROM friend_messages WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?) ORDER BY id DESC LIMIT ?)`,
        )
        .run(name, friend, friend, name, name, friend, friend, name, FRIEND_MESSAGES_KEPT);
    });
    return { sent: true };
  }

  close(): void {
    this.db.close();
  }

  private unread(name: string, friend: string): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS n FROM friend_messages WHERE sender = ? AND receiver = ? AND id > COALESCE((SELECT last_read FROM friend_reads WHERE reader = ? AND friend = ?), 0)")
      .get(friend, name, name, friend) as { n: number };
    return row.n;
  }

  private exists(name: string): boolean {
    return this.db.prepare("SELECT 1 FROM characters WHERE name = ?").get(name) !== undefined;
  }

  private hasRequest(sender: string, receiver: string): boolean {
    return this.db.prepare("SELECT 1 FROM friend_requests WHERE sender = ? AND receiver = ?").get(sender, receiver) !== undefined;
  }

  private deleteRequests(a: string, b: string): void {
    this.db.prepare("DELETE FROM friend_requests WHERE (sender = ? AND receiver = ?) OR (sender = ? AND receiver = ?)").run(a, b, b, a);
  }

  /** Why `name` and `other` cannot become friends because one of them has too many, or null. */
  private fullError(name: string, other: string): string | null {
    if (this.friendsOf(name).length >= MAX_FRIENDS) return `You have ${MAX_FRIENDS} friends already, the most you can have.`;
    if (this.friendsOf(other).length >= MAX_FRIENDS) return `${other} has ${MAX_FRIENDS} friends already, the most anyone can have.`;
    return null;
  }

  private transaction<T>(work: () => T): T {
    this.db.exec("BEGIN");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }
}

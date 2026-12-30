import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { ADMIN_CREW_AVERAGES, ADMIN_LIST, ADMIN_PAGE_SIZE, ADMIN_TABLES, ADMIN_VIEW_ONLY, BOARD_TEXT_MAX, NEWS_TEXT_MAX, FRIEND_MESSAGE_MAX, FRELYORD_MAP, emptyExplored, explore, exploredToText, type AdminTable } from "@prymoris/shared";
import { AdminError } from "./adminError";
import { AdminTables } from "./adminTables";
import { Board } from "./board";
import { SqliteCharacterStore } from "./characterStore";
import { SqliteChatStore } from "./chatStore";
import { CrewStore } from "./crew/crewStore";
import { Friends } from "./friends";
import { parseProgress, type SavedProgress } from "./progress";

const folders: string[] = [];
const open: { close(): void }[] = [];
afterEach(() => {
  for (const db of open.splice(0)) db.close();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A database with every table, the accounts Alice, Bob and Cy, and the admin tables on it; the clock at 1000. */
function setup() {
  const folder = mkdtempSync(join(tmpdir(), "prymoris-admin-tables-"));
  folders.push(folder);
  const path = join(folder, "characters.db");
  const now = () => 1000;
  const store = new SqliteCharacterStore(path, () => "fire", now);
  const board = new Board(path, ["Dev"], now);
  const friends = new Friends(path, now);
  const chat = new SqliteChatStore(path);
  const crew = new CrewStore(path);
  const renamed: [string, string][] = [];
  const onRenamed = (name: string, newName: string) => renamed.push([name, newName]);
  const tables = new AdminTables(path, { devAccounts: new Set(["Dev"]), fallbackElement: () => "fire", validPlace: () => true, isPlaying: () => false, onRenamed, now });
  const db = new DatabaseSync(path);
  open.push(store, board, friends, chat, crew, tables, db);
  for (const name of ["Alice", "Bob", "Cy"]) store.create(name, "hash", progress());
  return { store, board, friends, chat, crew, tables, db, renamed };
}

const progress = (changes: Partial<SavedProgress> = {}): SavedProgress => ({ ...parseProgress("{}", "fire"), ...changes });
const refused = (work: () => unknown) => expect(work).toThrow(AdminError);

describe("the admin tables", () => {
  it("have every table of the database", () => {
    const { db } = setup();
    const inDatabase = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((t) => t.name);
    // The players of a crew job are shown with its session.
    expect(inDatabase.filter((t) => t !== "crew_session_players").sort()).toEqual([...ADMIN_TABLES].sort());
  });

  it("list every table, also when it is empty", () => {
    const { tables } = setup();
    for (const table of ADMIN_TABLES) expect(() => tables.list(table, "", 0)).not.toThrow();
  });
});

describe("the admin tables: crew jobs", () => {
  const session = { startedAt: 1000, durationMs: 120_000, helpers: 0, averageTempo: 4, topTempo: 6, good: 5, bad: 2 };
  function withSessions() {
    const all = setup();
    all.crew.add({ ...session, job: "whip", players: [{ name: "Alice", xp: 4000, durationMs: 120_000 }, { name: "Bob", xp: 1000, durationMs: 30_000 }] });
    all.crew.add({ ...session, job: "net", startedAt: 2000, players: [{ name: "Cy", xp: 1000, durationMs: 120_000 }] });
    all.crew.add({ ...session, job: "whip", startedAt: 3000, durationMs: 360_000, averageTempo: 8, players: [{ name: "Alice", xp: 24_000, durationMs: 360_000 }] });
    all.crew.add({ ...session, job: "whip", startedAt: 4000, helpers: 1, players: [{ name: "Bob", xp: 90_000, durationMs: 120_000 }] });
    return all;
  }

  it("show who played which job, the newest first, and are found by job and by player", () => {
    const { tables } = withSessions();
    const { total, rows } = tables.list("crew_sessions", "", 0);
    expect([total, rows.map((r) => r.key)]).toEqual([4, ["4", "3", "2", "1"]]);
    expect(rows[3].cells).toEqual(["1000", "The Whip", "Alice, Bob", "120000", "120000", "4.0", "5", "2", "0"]);
    expect(tables.list("crew_sessions", "long net", 0).rows.map((r) => r.key)).toEqual(["2"]);
    expect(tables.list("crew_sessions", "alice", 0).rows.map((r) => r.key)).toEqual(["3", "1"]);
    expect(tables.open("crew_sessions", "1")).toMatchObject({ job: "The Whip", players: "Alice: 4,000 XP in 120 s (120,000 per hour)\nBob: 1,000 XP in 30 s (120,000 per hour)", top_tempo: "6" });
  });

  it("sort on every column", () => {
    const { tables } = withSessions();
    ADMIN_LIST.crew_sessions.forEach((_, column) => expect(tables.list("crew_sessions", "", 0, { column, desc: true }).rows).toHaveLength(4));
    expect(tables.list("crew_sessions", "", 0, { column: 4, desc: true }).rows.map((r) => r.key)).toEqual(["4", "3", "1", "2"]);
  });

  it("tell the average per job by time, without the sessions with a helper", () => {
    const { tables } = withSessions();
    const averages = tables.list("crew_sessions", "", 0).averages!;
    for (const row of averages) expect(row).toHaveLength(ADMIN_CREW_AVERAGES.length);
    // 29,000 XP in 510 s; the best is Alice in the long one; the tempo (4 * 2 + 8 * 6) / 8.
    expect(averages.find(([job]) => job === "The Whip")).toEqual(["The Whip", "2", "2", "240000", "204706", "240000", "7.0"]);
    expect(averages.find(([job]) => job === "Tusker")).toEqual(["Tusker", "0", "", "", "", "", ""]);
    expect(tables.list("characters", "", 0).averages).toBeUndefined();
  });

  it("can only be looked at and deleted, with their players", () => {
    const { tables, crew, db } = withSessions();
    refused(() => tables.save("crew_sessions", "1", { good: "9" }));
    tables.delete("crew_sessions", "1");
    expect(crew.all()).toHaveLength(3);
    expect(db.prepare("SELECT count(*) AS n FROM crew_session_players WHERE session_id = 1").get()).toEqual({ n: 0 });
  });
});

describe("the admin tables: characters", () => {
  it("show when it was created and the IP address it was last played from, which cannot be changed", () => {
    const { store, tables } = setup();
    expect(tables.open("characters", "Alice")).toMatchObject({ created_at: "1000", last_ip: "" });
    store.setLastIp("Alice", "203.0.113.1");
    store.rename("Alice", "Alicia");
    tables.save("characters", "Alicia", { last_ip: "203.0.113.9", coins: "5" });
    expect(tables.open("characters", "Alicia")).toMatchObject({ created_at: "1000", last_ip: "203.0.113.1", coins: "5" });
  });

  it("tell when a character got another name, and only then", () => {
    const { tables, renamed } = setup();
    tables.save("characters", "Alice", { coins: "5" });
    refused(() => tables.save("characters", "Alice", { name: "Bob" }));
    expect(renamed).toEqual([]);
    tables.save("characters", "Alice", { name: "Anna" });
    expect(renamed).toEqual([["Alice", "Anna"]]);
  });

  it("show and change the pet, the counters and the tutorial", () => {
    const { tables } = setup();
    expect(tables.open("characters", "Alice")).toMatchObject({ pet: "none", counts: "{}", tutorial: "{}", explored: "Nothing", reset_explored: "no" });
    tables.save("characters", "Alice", { pet: "water", counts: '{"kills":3,"kill:Goblin":3}', tutorial: '{"fishing":{"made":2,"handedIn":1}}' });
    expect(tables.open("characters", "Alice")).toMatchObject({ pet: "water", counts: '{"kills":3,"kill:Goblin":3}', tutorial: '{"fishing":{"made":2,"handedIn":1}}' });
    tables.save("characters", "Alice", { pet: "none", counts: "{}", tutorial: "{}" });
    expect(tables.open("characters", "Alice")).toMatchObject({ pet: "none", counts: "{}", tutorial: "{}" });
  });

  it("show and change the bounty", () => {
    const { tables } = setup();
    expect(tables.open("characters", "Alice")).toMatchObject({ bounty: "{}" });
    tables.save("characters", "Alice", { bounty: '{"npc":"Harpy","difficulty":"normal","spawns":["town:5,5"]}' });
    expect(tables.open("characters", "Alice")).toMatchObject({ bounty: '{"npc":"Harpy","difficulty":"normal","spawns":["town:5,5"]}' });
    tables.save("characters", "Alice", { coins: "3" });
    expect(tables.open("characters", "Alice")).toMatchObject({ bounty: '{"npc":"Harpy","difficulty":"normal","spawns":["town:5,5"]}' });
    tables.save("characters", "Alice", { bounty: "{}" });
    expect(tables.open("characters", "Alice")).toMatchObject({ bounty: "{}" });
  });

  it("refuse counters and tutorials that are not right", () => {
    const { tables } = setup();
    refused(() => tables.save("characters", "Alice", { counts: '{"kills":-1}' }));
    refused(() => tables.save("characters", "Alice", { counts: '{"cheats":5}' }));
    refused(() => tables.save("characters", "Alice", { counts: "[]" }));
    refused(() => tables.save("characters", "Alice", { bounty: '{"npc":"Dragon","spawns":[]}' }));
    refused(() => tables.save("characters", "Alice", { tutorial: '{"flying":{"made":1,"handedIn":0}}' }));
    refused(() => tables.save("characters", "Alice", { tutorial: '{"fishing":{"made":1.5,"handedIn":0}}' }));
    refused(() => tables.save("characters", "Alice", { pet: "dragon" }));
  });

  it("show how much of Frelyord was explored, and can reset it", () => {
    const { store, tables } = setup();
    const explored = emptyExplored(FRELYORD_MAP.width, FRELYORD_MAP.height);
    explore(explored, 3000, 3000);
    store.save([{ name: "Alice", progress: progress({ explored: exploredToText(explored) }) }]);
    expect(tables.open("characters", "Alice")!.explored).toMatch(/^\d+\.\d% of Frelyord$/);
    tables.save("characters", "Alice", { coins: "5" });
    expect(tables.open("characters", "Alice")!.explored).not.toBe("Nothing"); // other changes keep it
    tables.save("characters", "Alice", { reset_explored: "yes" });
    expect(tables.open("characters", "Alice")!.explored).toBe("Nothing");
  });
});

describe("the admin tables: posts", () => {
  it("keep a long text of news whole, and refuse one that is too long for the other tabs", () => {
    const { tables } = setup();
    const long = "x".repeat(NEWS_TEXT_MAX);
    const news = tables.save("board_items", null, { tab: "announcements", author: "Alice", title: "News", text: "Short" });
    tables.save("board_items", news.key, { text: long });
    expect(tables.open("board_items", news.key)).toMatchObject({ text: long });
    const post = tables.save("board_items", null, { tab: "dev", author: "Alice", title: "Boats", text: "x".repeat(BOARD_TEXT_MAX) });
    refused(() => tables.save("board_items", post.key, { text: "x".repeat(BOARD_TEXT_MAX + 1) }));
  });

  it("deleted patch notes do not come back at the next start", () => {
    const { board, tables } = setup();
    const notes = [{ version: "1.0.0", date: "2026-01-01", text: "- New" }];
    expect(board.addPatchNotes(notes)).toEqual(["1.0.0"]);
    tables.delete("board_items", tables.list("board_items", "", 0).rows[0]!.key);
    expect(board.addPatchNotes(notes)).toEqual([]);
  });

  it("show and change whether a post is implemented, and the version of patch notes", () => {
    const { tables } = setup();
    const { key } = tables.save("board_items", null, { tab: "dev", author: "Alice", title: "Boats", text: "Please", implemented: "yes" });
    expect(tables.open("board_items", key)).toMatchObject({ implemented: "yes", implemented_at: "1000", version: "" });
    tables.save("board_items", key, { implemented: "no" });
    expect(tables.open("board_items", key)).toMatchObject({ implemented: "no", implemented_at: "" });
    refused(() => tables.save("board_items", key, { version: "1.0.0" })); // only patch notes
    const notes = tables.save("board_items", null, { tab: "patchNotes", author: "Alice", title: "Patch 1.0.0", text: "- New", version: "1.0.0" });
    expect(tables.open("board_items", notes.key)).toMatchObject({ version: "1.0.0" });
    refused(() => tables.save("board_items", notes.key, { implemented: "yes" })); // only dev and community posts
    refused(() => tables.save("board_items", null, { tab: "patchNotes", author: "Alice", title: "Again", text: "-", version: "1.0.0" })); // taken
  });
});

describe("the admin tables: friends", () => {
  it("make, change and delete friend requests between characters that exist", () => {
    const { tables, friends } = setup();
    const key = tables.save("friend_requests", null, { sender: "Alice", receiver: "Bob" }).key;
    expect(key).toBe("Alice/Bob");
    expect(friends.list("Bob").incoming).toEqual(["Alice"]);
    refused(() => tables.save("friend_requests", null, { sender: "Bob", receiver: "Alice" })); // there is one between them
    refused(() => tables.save("friend_requests", null, { sender: "Alice", receiver: "Nobody" }));
    refused(() => tables.save("friend_requests", null, { sender: "Alice", receiver: "Alice" }));
    // Turned around: the same request, the other way.
    expect(tables.save("friend_requests", key, { sender: "Bob", receiver: "Alice" }).key).toBe("Bob/Alice");
    expect(tables.open("friend_requests", "Bob/Alice")).toEqual({ sender: "Bob", receiver: "Alice", created_at: "1000" });
    tables.delete("friend_requests", "Bob/Alice");
    expect(tables.list("friend_requests", "", 0).total).toBe(0);
  });

  it("make friendships once, in either order", () => {
    const { tables, friends } = setup();
    tables.save("friendships", null, { a: "Alice", b: "Bob" });
    expect(friends.areFriends("Bob", "Alice")).toBe(true);
    refused(() => tables.save("friendships", null, { a: "Bob", b: "Alice" }));
    refused(() => tables.save("friend_requests", null, { sender: "Cy", receiver: "Cy" }));
    refused(() => tables.save("friend_requests", null, { sender: "Bob", receiver: "Alice" })); // friends already
    tables.save("friendships", "Alice/Bob", { b: "Cy" });
    expect([friends.areFriends("Alice", "Bob"), friends.areFriends("Alice", "Cy")]).toEqual([false, true]);
  });

  it("make and change messages between characters, with a text that is not too long", () => {
    const { tables } = setup();
    const { key } = tables.save("friend_messages", null, { sender: "Alice", receiver: "Bob", text: "  Hi  " });
    expect(tables.open("friend_messages", key)).toMatchObject({ sender: "Alice", receiver: "Bob", text: "Hi", created_at: "1000" });
    refused(() => tables.save("friend_messages", key, { text: " " }));
    refused(() => tables.save("friend_messages", key, { text: "x".repeat(FRIEND_MESSAGE_MAX + 1) }));
    refused(() => tables.save("friend_messages", key, { receiver: "Alice" }));
    tables.save("friend_messages", key, { text: "Hello" });
    expect(tables.open("friend_messages", key)!.text).toBe("Hello");
  });

  it("only show and delete what was read", () => {
    const { tables, friends } = setup();
    tables.save("friendships", null, { a: "Alice", b: "Bob" });
    friends.send("Alice", "Bob", "Hi");
    friends.messages("Bob", "Alice"); // Bob reads them
    expect(tables.list("friend_reads", "", 0).rows.map((r) => r.key)).toEqual(["Bob/Alice"]);
    expect(ADMIN_VIEW_ONLY).toContain("friend_reads");
    refused(() => tables.save("friend_reads", null, {}));
    tables.delete("friend_reads", "Bob/Alice");
    expect(tables.list("friend_reads", "", 0).total).toBe(0);
  });
});

describe("the admin tables: the chat and the deleted versions", () => {
  it("show, change, make and delete chat lines, only right ones", () => {
    const { tables, chat } = setup();
    chat.add({ kind: "player", senderId: "c1", name: "Alice", element: "fire", text: "hello" });
    const [row] = tables.list("chat_lines", "", 0).rows;
    expect(row.cells).toEqual(["1", "player", "Alice", "hello"]);
    tables.save("chat_lines", row.key, { line: '{"kind":"system","text":" Server restarts ","at":5,"extra":1}' });
    expect(tables.open("chat_lines", row.key)!.line).toBe('{"kind":"system","text":"Server restarts","at":5}');
    refused(() => tables.save("chat_lines", row.key, { line: '{"kind":"player","text":"no name"}' }));
    refused(() => tables.save("chat_lines", row.key, { line: "not json" }));
    tables.save("chat_lines", null, { line: '{"kind":"system","text":"New"}' });
    expect(chat.load().map((l) => l.text)).toEqual(["Server restarts", "New"]);
    tables.delete("chat_lines", row.key);
    expect(chat.load().map((l) => l.text)).toEqual(["New"]);
  });

  it("show and delete the versions of deleted patch notes", () => {
    const { tables, db } = setup();
    db.prepare("INSERT INTO board_deleted_versions (version) VALUES (?), (?)").run("0.0.1", "0.0.2");
    expect(tables.list("board_deleted_versions", "", 0).rows.map((r) => r.key)).toEqual(["0.0.2", "0.0.1"]);
    expect(tables.open("board_deleted_versions", "0.0.1")).toEqual({ version: "0.0.1" });
    tables.delete("board_deleted_versions", "0.0.1");
    expect(tables.list("board_deleted_versions", "", 0).total).toBe(1);
  });
});

describe("the admin tables: sorting", () => {
  /** The first cells of a sorted list. */
  const firsts = (tables: AdminTables, table: AdminTable, column: number, desc = false, page = 0) =>
    tables.list(table, "", page, { column, desc }).rows.map((r) => r.cells[column]);

  it("sorts the characters on every column, numbers as numbers, over all pages", () => {
    const { store, tables } = setup();
    for (let i = 0; i < ADMIN_PAGE_SIZE + 5; i++) store.create(`p${i}`, "hash", progress({ coins: i * 7 }));
    const coins = ADMIN_LIST.characters.findIndex((c) => c.label === "Coins");
    const name = ADMIN_LIST.characters.findIndex((c) => c.label === "Name");
    expect(firsts(tables, "characters", coins, true).slice(0, 2)).toEqual(["203", "196"]);
    expect(firsts(tables, "characters", coins, true, 1).at(-1)).toBe("0");
    // Names without regard to capitals, and numbers in them as numbers.
    expect(firsts(tables, "characters", name).slice(0, 5)).toEqual(["Alice", "Bob", "Cy", "p0", "p1"]);
    expect(firsts(tables, "characters", name, true)[0]).toBe("p29");
    for (let column = 0; column < ADMIN_LIST.characters.length; column++) expect(tables.list("characters", "", 0, { column, desc: true }).rows).toHaveLength(ADMIN_PAGE_SIZE);
  });

  it("sorts every other table on every column, with a search too", () => {
    const { tables } = setup();
    tables.save("friend_messages", null, { sender: "Bob", receiver: "Alice", text: "b" });
    tables.save("friend_messages", null, { sender: "Alice", receiver: "Cy", text: "a" });
    expect(firsts(tables, "friend_messages", 1)).toEqual(["Alice", "Bob"]);
    expect(firsts(tables, "friend_messages", 3, true)).toEqual(["b", "a"]);
    expect(tables.list("friend_messages", "Cy", 0, { column: 0, desc: false }).rows.map((r) => r.cells[1])).toEqual(["Alice"]);
    for (const table of ADMIN_TABLES) {
      for (let column = 0; column < ADMIN_LIST[table].length; column++) {
        expect(() => tables.list(table, "a", 0, { column, desc: column % 2 === 0 })).not.toThrow();
      }
    }
  });
});

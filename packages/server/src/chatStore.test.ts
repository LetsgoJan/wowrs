import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { CHAT_HISTORY, type ChatLine } from "@prymoris/shared";
import { SqliteCharacterStore } from "./characterStore";
import { Chat } from "./chat";
import { SqliteChatStore } from "./chatStore";
import { parseProgress } from "./progress";

const system = (text: string): ChatLine => ({ kind: "system", text });

describe("the saved chat", () => {
  let dir: string;
  let path: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "prymoris-chat-"));
    path = join(dir, "characters.db");
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** Uses the store as one run of the server does. */
  function run<T>(use: (store: SqliteChatStore) => T): T {
    const store = new SqliteChatStore(path);
    try {
      return use(store);
    } finally {
      store.close();
    }
  }

  it("is still there after a restart: messages and join and leave lines, in order", () => {
    run((store) => {
      const chat = new Chat(store, () => 5000);
      chat.join("a", "Alice");
      chat.say({ id: "a", name: "Alice", element: "fire" }, "hello");
      chat.leave("a");
    });
    const { history } = run((store) => new Chat(store).join("b", "Bob"));
    expect(history).toEqual([
      { ...system("Alice joined the game."), at: 5000 },
      { kind: "player", senderId: "a", name: "Alice", element: "fire", text: "hello", at: 5000 },
      { ...system("Alice left the game."), at: 5000 },
    ]);
  });

  it("does not grow: only the last lines stay in the database, also over restarts", () => {
    run((store) => {
      for (let i = 0; i < CHAT_HISTORY; i++) store.add(system(`old ${i}`));
    });
    run((store) => {
      for (let i = 0; i < 30; i++) store.add(system(`new ${i}`));
    });
    const lines = run((store) => store.load());
    expect(lines).toHaveLength(CHAT_HISTORY);
    expect(lines[0]).toEqual(system("old 30"));
    expect(lines.at(-1)).toEqual(system("new 29"));
    const db = new DatabaseSync(path);
    expect(db.prepare("SELECT COUNT(*) AS n FROM chat_lines").get()).toEqual({ n: CHAT_HISTORY });
    db.close();
  });

  it("leaves out lines that are not valid", () => {
    run((store) => store.add(system("good")));
    const db = new DatabaseSync(path);
    const insert = db.prepare("INSERT INTO chat_lines (line) VALUES (?)");
    for (const line of ["{oops", "null", '{"kind":"player","text":"no name"}', '{"kind":"player","senderId":"a","name":"A","element":"cheese","text":"x"}']) insert.run(line);
    db.close();
    expect(run((store) => store.load())).toEqual([system("good")]);
  });

  it("is added to a database that has characters, and does not touch them", () => {
    const characters = new SqliteCharacterStore(path, () => "fire");
    characters.createGuest("Guest 1", "token", parseProgress("{}", "fire"));
    const before = characters.loadGuest("token");
    run((store) => store.add(system("hi")));
    expect(characters.loadGuest("token")).toEqual(before);
    characters.close();
  });
});

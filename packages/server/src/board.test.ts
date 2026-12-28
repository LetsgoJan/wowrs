import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it, expect } from "vitest";
import { BOSS_BOARDS, BOSS_BOARD_PLACES, bossBoardHint, BOARD_COMMENT_INTERVAL_MS, BOARD_HINT, BOARD_PAGE_SIZE, BOARD_PLACE, BOARD_TEXT_MAX, NEWS_BOARD_HINT, NEWS_BOARD_PLACE, NEWS_TEXT_MAX, TOWN_MAP, type BoardList, type BoardReply } from "@prymoris/shared";
import { Board, PATCH_NOTES_AUTHOR, parseDevAccounts, type BoardMember } from "./board";
import { BoardDesk } from "./boardDesk";
import { parseProgress } from "./progress";
import { testWorld } from "./testWorld";

const ALICE: BoardMember = { name: "Alice", guest: false, totalLevel: 100 };
const BOB: BoardMember = { name: "Bob", guest: false, totalLevel: 7 };
const DEV: BoardMember = { name: "Dev", guest: false, totalLevel: 50 };
const GUEST: BoardMember = { name: "Guest 1234", guest: true, totalLevel: 300 };

function setup() {
  const clock = { now: 1_000_000 };
  return { clock, board: new Board(":memory:", ["Dev"], () => clock.now) };
}
type Reply<T extends BoardReply["type"]> = Extract<BoardReply, { type: T }>;
const post = (board: Board, member = ALICE, title = "More boats", tab: "dev" | "community" = "community") => (board.post(member, tab, title, "Please") as Reply<"boardDone">).item;
const list = (board: Board, member = ALICE, sort: "top" | "new" = "top", page = 0, tab: BoardList = "community") => board.list(member, tab, sort, page) as Reply<"boardItems">;
const open = (board: Board, id: number, member = ALICE) => board.item(member, id) as Reply<"boardItem">;

describe("posting on the dev board", () => {
  it("players post under community, only developers under dev, guests nowhere", () => {
    const { board } = setup();
    const id = post(board);
    expect(list(board)).toMatchObject({ more: false, role: "player", votes: 100, items: [{ id, title: "More boats", author: "Alice", byDev: false, score: 0, ownVote: 0, comments: 0, canDelete: true }] });
    expect(board.post(ALICE, "dev", "Mine", "")).toEqual({ type: "boardError", text: "Only the developers can post here." });
    expect(board.post(GUEST, "community", "Mine", "").type).toBe("boardError");
    post(board, DEV, "Coming soon", "dev");
    expect(list(board, GUEST, "top", 0, "dev")).toMatchObject({ role: "guest", items: [{ title: "Coming soon", byDev: true, canDelete: false }] });
    expect(list(board).items).toHaveLength(1);
  });

  it("needs a title, but no time between two posts", () => {
    const { board } = setup();
    expect(board.post(ALICE, "community", "  \n ", "text")).toEqual({ type: "boardError", text: "Give it a title." });
    post(board);
    expect(board.post(ALICE, "community", "Again", "").type).toBe("boardDone");
    for (let i = 0; i < 3; i++) post(board, DEV, `${i}`, "dev");
  });

  it("sorts by score or by age, in pages", () => {
    const { board } = setup();
    const ids = Array.from({ length: BOARD_PAGE_SIZE + 2 }, (_, i) => post(board, DEV, `Item ${i}`));
    board.vote(ALICE, ids[0], 1);
    board.vote(ALICE, ids[5], -1);
    const top = [...list(board).items, ...list(board, ALICE, "top", 1).items].map((i) => i.id);
    expect([top[0], top.at(-1), top.length]).toEqual([ids[0], ids[5], ids.length]);
    expect([list(board).more, list(board, ALICE, "top", 1).more]).toEqual([true, false]);
    expect(list(board, ALICE, "new").items[0].id).toBe(ids.at(-1));
  });
});

describe("votes", () => {
  it("count for the total level, up or down, and neutral takes them away", () => {
    const { board } = setup();
    const id = post(board);
    expect(board.vote(ALICE, id, 1)).toEqual({ type: "boardVoted", item: id, score: 100, ownVote: 1 });
    expect(board.vote(BOB, id, -1)).toEqual({ type: "boardVoted", item: id, score: 93, ownVote: -1 });
    expect(board.vote(ALICE, id, 1)).toMatchObject({ score: 93 }); // voting twice counts once
    expect(board.vote(ALICE, id, 0)).toEqual({ type: "boardVoted", item: id, score: -7, ownVote: 0 });
    expect(board.vote(GUEST, id, 1).type).toBe("boardError");
    expect(board.vote(ALICE, 99, 1)).toEqual({ type: "boardGone", item: 99 });
  });

  it("grow along with the level of the voter", () => {
    const { board } = setup();
    const id = post(board);
    board.vote(BOB, id, -1);
    board.setLevel("Bob", 20);
    expect(open(board, id).item.score).toBe(-20);
  });
});

describe("comments", () => {
  it("show the oldest first, with some time between two of the same player", () => {
    const { board, clock } = setup();
    const id = post(board);
    expect(board.comment(BOB, id, " Yes! ")).toEqual({ type: "boardDone", done: "comment", item: id });
    expect(board.comment(BOB, id, "And?")).toEqual({ type: "boardError", text: "You can comment again in 10 s." });
    board.comment(DEV, id, "We will see");
    clock.now += BOARD_COMMENT_INTERVAL_MS;
    board.comment(BOB, id, "When?");
    expect(open(board, id, BOB).comments.map((c) => [c.author, c.text, c.byDev, c.canDelete, c.age])).toEqual([
      ["Bob", "Yes!", false, true, BOARD_COMMENT_INTERVAL_MS],
      ["Dev", "We will see", true, false, BOARD_COMMENT_INTERVAL_MS],
      ["Bob", "When?", false, true, 0],
    ]);
    expect(open(board, id)).toMatchObject({ text: "Please", item: { comments: 3 } });
    expect([board.comment(GUEST, id, "Hi").type, board.comment(ALICE, id, " \n").type, board.comment(ALICE, 99, "Hi").type]).toEqual(["boardError", "boardError", "boardGone"]);
  });
});

describe("implemented posts", () => {
  it("move from their tab to the list of implemented ones, and back when a developer takes it back", () => {
    const { board, clock } = setup();
    const id = post(board);
    const other = post(board, DEV, "Bridges", "dev");
    expect([board.setImplemented(ALICE, id, true), board.setImplemented(GUEST, id, true), board.setImplemented(DEV, 99, true)]).toEqual([false, false, false]);
    expect(board.setImplemented(DEV, other, true)).toBe(true);
    clock.now += 5000;
    expect(board.setImplemented(DEV, id, true)).toBe(true);
    clock.now += 1000;
    expect(board.setImplemented(DEV, id, true)).toBe(false); // it keeps its date
    expect(list(board).items).toEqual([]);
    expect(list(board, BOB, "new", 0, "implemented").items).toMatchObject([
      { id, tab: "community", implementedAge: 1000 },
      { id: other, tab: "dev", implementedAge: 6000 },
    ]);
    expect(board.setImplemented(DEV, id, false)).toBe(true);
    expect(list(board).items).toMatchObject([{ id, implementedAge: null }]);
  });

  it("sort by the votes they got, or the last implemented first", () => {
    const { board, clock } = setup();
    const [first, second] = [post(board, DEV, "First"), post(board, DEV, "Second")];
    board.vote(ALICE, first, 1);
    for (const id of [second, first]) {
      clock.now += 1000;
      board.setImplemented(DEV, id, true);
    }
    const ids = (sort: "top" | "new") => list(board, BOB, sort, 0, "implemented").items.map((i) => i.id);
    expect([ids("new"), ids("top")]).toEqual([[first, second], [first, second]]);
    board.setImplemented(DEV, second, false);
    clock.now += 1000;
    board.setImplemented(DEV, second, true);
    expect([ids("new"), ids("top")]).toEqual([[second, first], [first, second]]);
  });

  it("get no more votes, but comments that tell they are from after it", () => {
    const { board, clock } = setup();
    const id = post(board);
    board.vote(BOB, id, 1);
    board.comment(BOB, id, "Please!");
    clock.now += BOARD_COMMENT_INTERVAL_MS;
    board.setImplemented(DEV, id, true);
    expect([board.vote(ALICE, id, 1).type, board.vote(BOB, id, 0).type]).toEqual(["boardError", "boardError"]);
    expect(board.comment(BOB, id, "Thanks").type).toBe("boardDone");
    expect(open(board, id)).toMatchObject({
      item: { score: 7, ownVote: 0 },
      comments: [
        { text: "Please!", afterImplemented: false },
        { text: "Thanks", afterImplemented: true },
      ],
    });
  });

  it("a board from before there were implemented posts keeps its posts", () => {
    const dir = mkdtempSync(join(tmpdir(), "board-"));
    try {
      const path = join(dir, "characters.db");
      const old = new DatabaseSync(path);
      old.exec(`CREATE TABLE board_items (id INTEGER PRIMARY KEY AUTOINCREMENT, tab TEXT NOT NULL, author TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
        INSERT INTO board_items (tab, author, title, text, created_at) VALUES ('community', 'Alice', 'Old', '', 1)`);
      old.close();
      const board = new Board(path, ["Dev"]);
      expect(list(board).items).toMatchObject([{ title: "Old", implementedAge: null }]);
      expect(board.setImplemented(DEV, 1, true)).toBe(true);
      board.close();
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("the boss boards", () => {
  it("each have their own posts, with votes and comments, apart from the dev board", () => {
    const { board } = setup();
    const onDev = post(board);
    const id = (board.post(ALICE, "boss:wire", "Too fast", "") as Reply<"boardDone">).item;
    expect(board.post(GUEST, "boss:wire", "Mine", "").type).toBe("boardError");
    expect(board.vote(BOB, id, -1)).toMatchObject({ score: -7, ownVote: -1 });
    expect(board.comment(BOB, id, "Not at all").type).toBe("boardDone");
    expect(list(board, ALICE, "top", 0, "boss:wire").items).toMatchObject([{ id, score: -7, comments: 1 }]);
    expect(list(board, ALICE, "top", 0, "boss:hour").items).toEqual([]);
    expect(list(board).items.map((i) => i.id)).toEqual([onDev]);
  });

  it("have their own list of implemented posts", () => {
    const { board } = setup();
    const id = (board.post(ALICE, "boss:wire", "Too fast", "") as Reply<"boardDone">).item;
    expect(board.setImplemented(ALICE, id, true)).toBe(false);
    expect(board.setImplemented(DEV, id, true)).toBe(true);
    const ids = (tab: BoardList) => list(board, ALICE, "new", 0, tab).items.map((i) => i.id);
    expect([ids("implemented:wire"), ids("boss:wire"), ids("implemented"), ids("implemented:hour")]).toEqual([[id], [], [], []]);
  });

  it.each(BOSS_BOARDS.filter((b) => b !== "warden"))("E at that of %s opens it", (boss) => {
    const world = testWorld(undefined, TOWN_MAP);
    const { x, y, radius } = BOSS_BOARD_PLACES[boss];
    world.addPlayer("a", "Alice", { progress: { ...parseProgress("{}", "fire"), mapId: "town" as const, position: { x, y: y + radius + 12 } } });
    expect(world.ownState("a")!.hint).toBe(bossBoardHint(boss));
    world.jobKey("a", true);
    expect(world.ownState("a")!.events).toEqual([{ type: "board", board: boss }]);
  });
});

describe("the news board", () => {
  const NOTES = [
    { version: "0.0.1", date: "2026-12-20", text: "- Armour" },
    { version: "0.0.2", date: "2026-12-21", text: "- A news board" },
  ];
  const news = (board: Board, member = ALICE, tab: BoardList = "announcements") => list(board, member, "top", 0, tab);

  it("only developers post announcements; nobody posts patch notes by hand", () => {
    const { board } = setup();
    expect(board.post(ALICE, "announcements", "Hi", "")).toEqual({ type: "boardError", text: "Only the developers can post here." });
    expect(board.post(DEV, "patchNotes", "0.0.9", "").type).toBe("boardError");
    const id = (board.post(DEV, "announcements", "Server moves", "x".repeat(NEWS_TEXT_MAX + 10)) as Reply<"boardDone">).item;
    expect(open(board, id).text).toHaveLength(NEWS_TEXT_MAX);
    expect(BOARD_TEXT_MAX).toBeLessThan(NEWS_TEXT_MAX);
    expect(news(board).items).toMatchObject([{ id, title: "Server moves", byDev: true, canEdit: false, canDelete: false }]);
    expect(news(board, DEV).items[0]).toMatchObject({ canEdit: true, canDelete: true });
  });

  it("has no votes and is not implemented; the newest is first", () => {
    const { board, clock } = setup();
    const ids = [1, 2, 3].map((i) => {
      clock.now += 1000;
      return (board.post(DEV, "announcements", `News ${i}`, "") as Reply<"boardDone">).item;
    });
    board.vote(ALICE, ids[0], 1);
    expect(board.vote(ALICE, ids[0], 1)).toEqual({ type: "boardError", text: "There are no votes on the news board." });
    expect(news(board).items.map((i) => i.id)).toEqual([...ids].reverse());
    expect(board.setImplemented(DEV, ids[0], true)).toBe(false);
    expect(list(board, ALICE, "new", 0, "implemented").items).toEqual([]);
    // Nothing of the news is on the dev board.
    expect(list(board, ALICE, "new", 0, "dev").items).toEqual([]);
  });

  it("everybody with an account comments under the news", () => {
    const { board } = setup();
    const id = (board.post(DEV, "announcements", "News", "") as Reply<"boardDone">).item;
    expect(board.comment(BOB, id, "Nice").type).toBe("boardDone");
    expect(board.comment(GUEST, id, "Nice").type).toBe("boardError");
    expect(open(board, id).comments).toMatchObject([{ author: "Bob", text: "Nice" }]);
  });

  it("a developer changes a post of the news, nobody else, and nothing on the dev board", () => {
    const { board } = setup();
    const id = (board.post(DEV, "announcements", "News", "Old") as Reply<"boardDone">).item;
    expect(board.edit(ALICE, id, "Mine", "")).toEqual({ type: "boardError", text: "Only the developers can change the news." });
    expect(board.edit(DEV, id, " ", "")).toEqual({ type: "boardError", text: "Give it a title." });
    expect(board.edit(DEV, id, "Better news", "New")).toEqual({ type: "boardDone", done: "edit", item: id });
    expect(open(board, id)).toMatchObject({ item: { title: "Better news" }, text: "New" });
    const idea = post(board, DEV, "Idea", "dev");
    expect(board.edit(DEV, idea, "Changed", "").type).toBe("boardError");
    expect(board.edit(DEV, 999, "Changed", "").type).toBe("boardGone");
  });

  it("gets the patch notes of every new version once, with their date, and keeps what a developer changed", () => {
    const { board } = setup();
    expect(board.addPatchNotes(NOTES)).toEqual(["0.0.1", "0.0.2"]);
    const items = news(board, ALICE, "patchNotes").items;
    expect(items.map((i) => [i.title, i.author])).toEqual([["Patch 0.0.2", PATCH_NOTES_AUTHOR], ["Patch 0.0.1", PATCH_NOTES_AUTHOR]]);
    expect(open(board, items[1].id).text).toBe("- Armour");
    board.edit(DEV, items[1].id, "Patch 0.0.1: armour", "- Elemental armour");
    expect(board.addPatchNotes([...NOTES, { version: "0.0.3", date: "2026-12-22", title: "More to do", text: "- More" }])).toEqual(["0.0.3"]);
    expect(news(board, ALICE, "patchNotes").items[0].title).toBe("Patch 0.0.3: More to do");
    expect(open(board, items[1].id)).toMatchObject({ item: { title: "Patch 0.0.1: armour" }, text: "- Elemental armour" });
  });

  it("does not bring back patch notes that a developer deleted", () => {
    const { board } = setup();
    board.addPatchNotes(NOTES);
    const [newest] = news(board, ALICE, "patchNotes").items;
    expect(board.deleteItem(DEV, newest.id)).toBe(true);
    expect(board.addPatchNotes(NOTES)).toEqual([]);
    expect(news(board, ALICE, "patchNotes").items.map((i) => i.title)).toEqual(["Patch 0.0.1"]);
  });
});

describe("deleting", () => {
  it("is for who wrote it and for developers; an item goes with everything on it", () => {
    const { board } = setup();
    const id = post(board);
    board.vote(BOB, id, 1);
    board.comment(BOB, id, "Yes");
    const [comment] = open(board, id).comments;
    expect([board.deleteItem(BOB, id), board.deleteComment(ALICE, comment.id), board.deleteItem(GUEST, id)]).toEqual([false, null, false]);
    expect(board.deleteComment(DEV, comment.id)).toBe(id);
    expect(open(board, id).comments).toEqual([]);
    expect(board.deleteItem(ALICE, id)).toBe(true);
    expect(board.item(ALICE, id)).toEqual({ type: "boardGone", item: id });
  });
});

describe("an account with another name", () => {
  it("keeps its items, comments, votes and waiting time", () => {
    const { board } = setup();
    const id = post(board);
    board.comment(ALICE, id, "First");
    board.vote(ALICE, id, 1);
    board.rename("Alice", "Anna");
    const anna = { ...ALICE, name: "Anna" };
    expect(open(board, id, anna)).toMatchObject({ item: { author: "Anna", ownVote: 1, score: 100, canDelete: true }, comments: [{ author: "Anna", canDelete: true }] });
    expect(open(board, id).item).toMatchObject({ ownVote: 0, canDelete: false }); // somebody else with the old name
    expect(board.comment(anna, id, "Again").type).toBe("boardError");
  });

  it("replaces a vote that a deleted account with that name left", () => {
    const { board } = setup();
    const id = post(board);
    const anna = { ...ALICE, name: "Anna" };
    board.vote(anna, id, -1);
    board.vote(ALICE, id, 1);
    board.rename("Alice", "Anna");
    expect(open(board, id, anna).item).toMatchObject({ ownVote: 1, score: 100 });
  });
});

it("E at the board in the town opens it", () => {
  const world = testWorld(undefined, TOWN_MAP);
  const progress = { ...parseProgress("{}", "fire"), mapId: "town" as const, position: { x: BOARD_PLACE.x, y: BOARD_PLACE.y + BOARD_PLACE.radius + 12 } };
  world.addPlayer("a", "Alice", { progress });
  expect(world.ownState("a")!.hint).toBe(BOARD_HINT);
  world.jobKey("a", true);
  expect(world.ownState("a")!.events).toEqual([{ type: "board", board: "dev" }]);
});

it("E at the news board in the town opens that one", () => {
  const world = testWorld(undefined, TOWN_MAP);
  const progress = { ...parseProgress("{}", "fire"), mapId: "town" as const, position: { x: NEWS_BOARD_PLACE.x, y: NEWS_BOARD_PLACE.y + NEWS_BOARD_PLACE.radius + 12 } };
  world.addPlayer("a", "Alice", { progress });
  expect(world.ownState("a")!.hint).toBe(NEWS_BOARD_HINT);
  world.jobKey("a", true);
  expect(world.ownState("a")!.events).toEqual([{ type: "board", board: "news" }]);
});

it("the board is kept in its file", () => {
  const dir = mkdtempSync(join(tmpdir(), "board-"));
  try {
    const path = join(dir, "characters.db");
    const first = new Board(path, []);
    const id = post(first);
    first.close();
    const second = new Board(path, []);
    expect(open(second, id).item.title).toBe("More boats");
    second.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});

it("reads the accounts of the developers", () => {
  expect(parseDevAccounts(" StressLess, Bob ,")).toEqual(["StressLess", "Bob"]);
  expect(parseDevAccounts(undefined)).toEqual([]);
});

describe("the messages about the board", () => {
  function desk() {
    const { board, clock } = setup();
    const sent: [string, BoardReply][] = [];
    const members: Record<string, BoardMember> = { a: ALICE, b: BOB, g: GUEST };
    const d = new BoardDesk(board, (id) => members[id] ?? null, (id, reply) => sent.push([id, reply]));
    const take = () => sent.splice(0).map(([id, r]) => `${id}:${r.type}`);
    return { board, clock, desk: d, take, members };
  }

  it("a new post opens, and everybody who looks at an item sees a new comment", () => {
    const { desk: d, take, board } = desk();
    d.handle("a", { type: "boardPost", tab: "community", title: "Boats", text: "" });
    expect(take()).toEqual(["a:boardDone", "a:boardItem"]);
    const id = list(board).items[0].id;
    d.handle("b", { type: "boardOpen", item: id });
    d.handle("g", { type: "boardOpen", item: id });
    d.handle("g", { type: "boardList", tab: "dev", sort: "new", page: 0 });
    take();
    d.handle("b", { type: "boardComment", item: id, text: "Yes" });
    expect(take()).toEqual(["b:boardDone", "a:boardItem", "b:boardItem"]);
    d.leave("b");
    d.handle("a", { type: "boardDelete", item: id });
    expect(take()).toEqual(["a:boardGone"]);
  });

  it("who looks at a deleted item is told that it is gone; who is not in the game gets nothing", () => {
    const { desk: d, take, board } = desk();
    const id = post(board);
    d.handle("b", { type: "boardOpen", item: id });
    d.handle("nobody", { type: "boardOpen", item: id });
    d.handle("b", { type: "boardDelete", item: id }); // not allowed
    d.handle("a", { type: "boardDelete", item: id });
    expect(take()).toEqual(["b:boardItem", "a:boardGone", "b:boardGone"]);
  });

  it("everybody who looks at a post of the news sees it changed", () => {
    const { desk: d, take, board, members } = desk();
    members.d = DEV;
    const id = (board.post(DEV, "announcements", "News", "") as Reply<"boardDone">).item;
    d.handle("a", { type: "boardOpen", item: id });
    take();
    d.handle("d", { type: "boardEdit", item: id, title: "News!", text: "More" });
    expect(take()).toEqual(["d:boardDone", "a:boardItem"]);
  });

  it("everybody who looks at a post sees that it is implemented", () => {
    const { desk: d, take, board, members } = desk();
    members.d = DEV;
    const id = post(board);
    for (const who of ["b", "d"]) d.handle(who, { type: "boardOpen", item: id });
    take();
    d.handle("b", { type: "boardImplemented", item: id, implemented: true }); // not allowed
    expect(take()).toEqual([]);
    d.handle("d", { type: "boardImplemented", item: id, implemented: true });
    expect(take()).toEqual(["b:boardItem", "d:boardItem"]);
  });

  it("older votes count for the new level as soon as the voter uses the board", () => {
    const { desk: d, board, members } = desk();
    const id = post(board);
    d.handle("b", { type: "boardVote", item: id, vote: 1 });
    members.b = { ...BOB, totalLevel: 30 };
    d.handle("b", { type: "boardClose" });
    expect(open(board, id).item.score).toBe(30);
  });
});

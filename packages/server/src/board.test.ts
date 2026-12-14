import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { BOARD_COMMENT_INTERVAL_MS, BOARD_HINT, BOARD_PAGE_SIZE, BOARD_PLACE, BOARD_POST_INTERVAL_MS, TOWN_MAP, type BoardReply } from "@wowrs/shared";
import { Board, parseDevAccounts, type BoardMember } from "./board";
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
const list = (board: Board, member = ALICE, sort: "top" | "new" = "top", page = 0, tab: "dev" | "community" = "community") => board.list(member, tab, sort, page) as Reply<"boardItems">;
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

  it("needs a title, and some time between two posts (not for developers)", () => {
    const { board, clock } = setup();
    expect(board.post(ALICE, "community", "  \n ", "text")).toEqual({ type: "boardError", text: "Give it a title." });
    post(board);
    clock.now += BOARD_POST_INTERVAL_MS - 1;
    expect(board.post(ALICE, "community", "Again", "")).toEqual({ type: "boardError", text: "You can post again in 1 min." });
    clock.now += 1;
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
    expect(board.post(anna, "community", "Again", "").type).toBe("boardError");
  });
});

it("E at the board in the town opens it", () => {
  const world = testWorld(undefined, TOWN_MAP);
  const progress = { ...parseProgress("{}", "fire"), mapId: "town" as const, position: { x: BOARD_PLACE.x, y: BOARD_PLACE.y + BOARD_PLACE.radius + 12 } };
  world.addPlayer("a", "Alice", { progress });
  expect(world.ownState("a")!.hint).toBe(BOARD_HINT);
  world.jobKey("a", true);
  expect(world.ownState("a")!.events).toEqual([{ type: "board" }]);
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

  it("older votes count for the new level as soon as the voter uses the board", () => {
    const { desk: d, board, members } = desk();
    const id = post(board);
    d.handle("b", { type: "boardVote", item: id, vote: 1 });
    members.b = { ...BOB, totalLevel: 30 };
    d.handle("b", { type: "boardClose" });
    expect(open(board, id).item.score).toBe(30);
  });
});

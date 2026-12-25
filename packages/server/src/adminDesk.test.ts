import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it, expect } from "vitest";
import { ADMIN_PAGE_SIZE, tileCenter, xpForLevel, type AdminReply, type AdminRequest, type BoardReply } from "@prymoris/shared";
import { AdminDesk } from "./adminDesk";
import { AdminTables } from "./adminTables";
import { Board, type BoardMember } from "./board";
import { BoardDesk } from "./boardDesk";
import { Characters } from "./characters";
import { SqliteCharacterStore } from "./characterStore";
import { Game } from "./game";
import type { PinHasher } from "./pins";
import { openMap } from "./testBalls";

/** Fast stand-in for scrypt; real hashing is tested in pins.test.ts. */
const FAKE_PINS: PinHasher = {
  hash: async (pin) => `fake$${pin}`,
  verify: async (pin, stored) => stored === `fake$${pin}`,
};
const IP = "203.0.113.1";
const ALICE: BoardMember = { name: "Alice", guest: false, totalLevel: 7 };

const folders: string[] = [];
const open: { close(): void }[] = [];
afterEach(() => {
  for (const db of open.splice(0)) db.close();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

async function setup() {
  const folder = mkdtempSync(join(tmpdir(), "prymoris-admin-"));
  folders.push(folder);
  const path = join(folder, "characters.db");
  const world = new Game(() => 0, { frelyord: openMap(30), town: openMap(20) });
  const store = new SqliteCharacterStore(path, () => "fire");
  const characters = new Characters(world, store, FAKE_PINS);
  characters.devAccounts = new Set(["Dev"]);
  const board = new Board(path, ["Dev"]);
  const tables = new AdminTables(path, {
    devAccounts: characters.devAccounts,
    fallbackElement: () => "fire",
    validPlace: (map, x, y) => world.worlds[map].isValidPlayerPosition(x, y),
    isPlaying: (name) => characters.connectionOf(name) !== undefined,
    onRenamed: () => {},
  });
  open.push(store, board, tables);
  const replies: AdminReply[] = [];
  const events = { changed: [] as [string, string | null][], deleted: [] as string[], items: [] as number[], log: [] as string[] };
  const desk = new AdminDesk(tables, characters, FAKE_PINS, {
    send: (_, reply) => replies.push(reply),
    onChanged: (id, newName) => events.changed.push([id, newName]),
    onDeleted: (id) => events.deleted.push(id),
    onItems: (items) => events.items.push(...items),
    log: (line) => events.log.push(line),
  });
  await characters.register("dev", "Dev", "dev-pin", IP);
  /** What the admin is answered. */
  const ask = async (msg: AdminRequest) => {
    replies.length = 0;
    await desk.handle("dev", msg, IP);
    return replies[0];
  };
  await ask({ type: "adminUnlock", pin: "dev-pin" });
  return { world, store, characters, board, desk, ask, events };
}

describe("the admin window", () => {
  it("is only for developers, after their PIN", async () => {
    const { characters, desk, ask, events } = await setup();
    await characters.register("bob", "Bob", "1234", IP);
    const replies: AdminReply[] = [];
    const other = new AdminDesk((desk as unknown as { tables: AdminTables }).tables, characters, FAKE_PINS, {
      send: (_, reply) => replies.push(reply),
      onChanged: () => {},
      onDeleted: () => {},
      onItems: () => {},
      log: () => {},
    });
    await other.handle("bob", { type: "adminList", table: "characters", search: "", page: 0 }, IP);
    expect(replies).toEqual([]); // not a developer: no answer at all

    await other.handle("dev", { type: "adminList", table: "characters", search: "", page: 0 }, IP);
    await other.handle("dev", { type: "adminUnlock", pin: "wrong" }, IP);
    await other.handle("dev", { type: "adminUnlock", pin: "dev-pin" }, IP);
    expect(replies).toEqual([{ type: "adminLocked" }, { type: "adminError", text: "Wrong PIN." }, { type: "adminUnlocked" }]);
    expect(await ask({ type: "adminList", table: "characters", search: "", page: 0 })).toMatchObject({ type: "adminRows", total: 2 });
    expect(events.log).toEqual(["admin Dev: unlocked"]);
  });

  it("lists rows page by page and searches them", async () => {
    const { store, ask } = await setup();
    const progress = (await import("./progress")).parseProgress("{}", "ice");
    for (let i = 0; i < ADMIN_PAGE_SIZE + 2; i++) store.create(`Player ${i}`, "hash", progress);
    const first = (await ask({ type: "adminList", table: "characters", search: "", page: 0 })) as Extract<AdminReply, { type: "adminRows" }>;
    expect(first.total).toBe(ADMIN_PAGE_SIZE + 3);
    expect(first.rows).toHaveLength(ADMIN_PAGE_SIZE);
    const found = (await ask({ type: "adminList", table: "characters", search: "player 1", page: 0 })) as Extract<AdminReply, { type: "adminRows" }>;
    expect(found.rows.map((r) => r.key).sort()).toEqual(["Player 1", "Player 10", "Player 11", "Player 12", "Player 13", "Player 14", "Player 15", "Player 16", "Player 17", "Player 18", "Player 19"]);
    expect(found.rows.find((r) => r.key === "Player 1")!.cells).toEqual(["Player 1", "account", "21", "0", "town", "", "0", expect.any(String)]);
    // Sorted on a column (the name, from Z), and the reply says so.
    const sorted = (await ask({ type: "adminList", table: "characters", search: "player 1", page: 0, sort: { column: 0, desc: true } })) as Extract<AdminReply, { type: "adminRows" }>;
    expect(sorted.sort).toEqual({ column: 0, desc: true });
    expect(sorted.rows.slice(0, 3).map((r) => r.key)).toEqual(["Player 19", "Player 18", "Player 17"]);
  });

  it("never shows the hash of a PIN or of a guest's token", async () => {
    const { characters, ask } = await setup();
    await characters.guest("g", null, IP);
    const name = characters.connectionOf("Dev") && (await ask({ type: "adminList", table: "characters", search: "guest", page: 0 }));
    const key = (name as Extract<AdminReply, { type: "adminRows" }>).rows[0].key;
    for (const k of [key, "Dev"]) {
      const row = (await ask({ type: "adminOpen", table: "characters", key: k })) as Extract<AdminReply, { type: "adminRow" }>;
      expect(JSON.stringify(row)).not.toMatch(/fake\$|hash|token/);
    }
  });

  it("changes a character that is offline, and checks every value", async () => {
    const { characters, store, ask, events } = await setup();
    await characters.register("bob", "Bob", "1234", IP);
    characters.leave("bob");
    const save = (values: Record<string, string>) => ask({ type: "adminSave", table: "characters", key: "Bob", values });
    expect(await save({ coins: "500", xp_melee_ice: String(xpForLevel(10)), unlocked_spells: "ice, fire", inventory: '["fish", null, "log"]' })).toEqual({ type: "adminSaved", table: "characters", key: "Bob" });
    const { progress } = store.load("Bob")!;
    expect(progress).toMatchObject({ coins: 500, unlockedSpells: ["fire", "ice"] });
    expect(progress.styleXp.melee.ice).toBe(xpForLevel(10));
    expect(progress.inventory.slice(0, 4)).toEqual(["fish", null, "log", null]);
    expect(events.log.at(-1)).toBe('admin Dev: changed characters "Bob": coins="500", xp_melee_ice="1154", unlocked_spells="ice, fire", inventory="[\\"fish\\", null, \\"log\\"]"');

    for (const [values, text] of [
      [{ coins: "-1" }, "Coins: fill in a whole number from 0."],
      [{ coins: "1.5" }, "Coins: fill in a whole number from 0."],
      [{ health: "0" }, "Health: fill in a number above 0."],
      [{ element: "wood" }, "Active element: choose one of fire, lava, earth, nature, ice, water, air."],
      [{ inventory: '["sword"]' }, 'Inventory: "sword" is not an item.'],
      [{ inventory: "[" }, "Inventory: this is not valid JSON."],
      [{ inventory: '["salvage"]' }, "The inventory has an item of Forty Paces, but the character is not at the step of that item. Take it out too, or change the quest."],
      [{ quests: '{"other": {}}' }, "Quests: this is not a valid state of the quests."],
      [{ bank: '["sword"]' }, 'Bank: "sword" is not an item or a stack of items.'],
      [{ bank: '[{"item":"fish","count":0}]' }, 'Bank: {"item":"fish","count":0} is not an item or a stack of items.'],
      [{ bank: "{}" }, "Bank: fill in nothing, or a list of at most 140 items."],
      [{ x: "5", y: "" }, "Fill in both x and y, or neither."],
      [{ map: "frelyord", x: "-5", y: "5" }, "Place x: fill in a number from 0."],
      [{ map: "frelyord", x: "5000", y: "5" }, "Nobody can stand at this place on this map."],
      [{ name: "Dev" }, "This name is not allowed."],
      [{ name: "Guest 12" }, "This name is not allowed."],
    ] as const) {
      expect(await save(values)).toEqual({ type: "adminError", text });
    }
    expect(store.load("Bob")!.progress).toEqual(progress); // nothing of it was saved

    expect(await save({ bank: '["fish", {"item":"log","count":500}]' })).toEqual({ type: "adminSaved", table: "characters", key: "Bob" });
    expect(store.load("Bob")!.progress.bank).toHaveLength(28);
    expect(store.load("Bob")!.progress.bank!.slice(0, 2)).toEqual([{ item: "fish", count: 1 }, { item: "log", count: 500 }]);
    expect(await save({ bank: "" })).toEqual({ type: "adminSaved", table: "characters", key: "Bob" });
    expect(store.load("Bob")!.progress.bank).toBeUndefined();
  });

  it("moves a character to another map, on its player spawn unless a place is given", async () => {
    const { characters, store, ask } = await setup();
    await characters.register("bob", "Bob", "1234", IP);
    characters.leave("bob");
    await ask({ type: "adminSave", table: "characters", key: "Bob", values: { map: "frelyord" } });
    expect(store.load("Bob")!.progress).toMatchObject({ mapId: "frelyord", position: null });
    await ask({ type: "adminSave", table: "characters", key: "Bob", values: { x: String(tileCenter(3)), y: String(tileCenter(4)) } });
    expect(store.load("Bob")!.progress).toMatchObject({ mapId: "frelyord", position: { x: tileCenter(3), y: tileCenter(4) } });
  });

  it("a player in the game goes on with the change right away, and is not undone by the next save", async () => {
    const { world, characters, store, ask, events } = await setup();
    await characters.register("bob", "Bob", "1234", IP);
    world.setInput("bob", { up: false, down: false, left: false, right: true }, 5);
    world.tick(50);
    const seq = world.worlds.town.snapshot().find((b) => b.id === "bob")!.inputSeq;
    expect(await ask({ type: "adminSave", table: "characters", key: "Bob", values: { coins: "77", name: "Robert" } })).toEqual({ type: "adminSaved", table: "characters", key: "Robert" });
    expect(world.playerName("bob")).toBe("Robert");
    expect(world.progress("bob")!.coins).toBe(77);
    // Its steps go on: the client keeps numbering them.
    expect(world.worlds.town.snapshot().find((b) => b.id === "bob")!.inputSeq).toBe(seq);
    expect(events.changed).toEqual([["bob", "Robert"]]);
    characters.saveAll(["bob"]);
    expect(store.load("Robert")!.progress.coins).toBe(77);
    expect(store.load("Bob")).toBeUndefined();
  });

  it("shows the total play time of a character, over all visits and names", async () => {
    const { world, characters, ask } = await setup();
    const playTime = async (key: string) => ((await ask({ type: "adminOpen", table: "characters", key })) as Extract<AdminReply, { type: "adminRow" }>).values.total_play_ms;
    const guest = (await characters.guest("bob", null, IP)) as { name: string };
    characters.tick(1000);
    expect(await playTime(guest.name)).toBe("1000"); // up to now, not up to the last save
    characters.tick(1000);
    await characters.claim("bob", "Bob", "1234");
    characters.tick(1000);
    characters.changeName("bob", "Robert");
    characters.tick(1000);
    await ask({ type: "adminSave", table: "characters", key: "Robert", values: { name: "Rob" } });
    characters.tick(1000);
    characters.leave("bob");
    characters.tick(1000); // not playing
    expect(await playTime("Rob")).toBe("5000");

    await characters.login("bob", "Rob", "1234", IP);
    characters.tick(1000);
    world.damage("bob", 10_000);
    characters.saveDeaths(new Set(["bob"]));
    characters.tick(1000); // dead
    characters.leave("bob");
    expect(await playTime("Rob")).toBe("6000");
    const list = await ask({ type: "adminList", table: "characters", search: "Rob", page: 0 });
    expect((list as Extract<AdminReply, { type: "adminRows" }>).rows[0].cells[6]).toBe("6000");
  });

  it("gives an account a new PIN, but not a guest", async () => {
    const { characters, store, ask } = await setup();
    await characters.register("bob", "Bob", "1234", IP);
    expect(await ask({ type: "adminSave", table: "characters", key: "Bob", values: { pin: "12" } })).toEqual({ type: "adminError", text: "A PIN must be at least 4 characters." });
    await ask({ type: "adminSave", table: "characters", key: "Bob", values: { pin: "5678" } });
    expect(store.load("Bob")!.pinHash).toBe("fake$5678");
    const guest = await characters.guest("g", null, IP);
    const name = (guest as { name: string }).name;
    expect(await ask({ type: "adminSave", table: "characters", key: name, values: { pin: "5678" } })).toMatchObject({ type: "adminError" });
    expect(await ask({ type: "adminSave", table: "characters", key: name, values: { name: "Gary" } })).toMatchObject({ type: "adminError" });
  });

  it("creates an account with a PIN", async () => {
    const { characters, ask } = await setup();
    const blank = (await ask({ type: "adminOpen", table: "characters", key: null })) as Extract<AdminReply, { type: "adminRow" }>;
    expect(blank.values).toMatchObject({ name: "", coins: "0", map: "town", x: "", element: "fire" });
    expect(await ask({ type: "adminSave", table: "characters", key: null, values: { ...blank.values, name: "Carol" } })).toEqual({ type: "adminError", text: "A new account needs a PIN." });
    expect(await ask({ type: "adminSave", table: "characters", key: null, values: { ...blank.values, name: "Carol", pin: "4444", coins: "9" } })).toEqual({ type: "adminSaved", table: "characters", key: "Carol" });
    expect(await characters.login("c", "Carol", "4444", IP)).toMatchObject({ type: "joined", name: "Carol" });
  });

  it("deletes a character, also one in the game, but never a developer", async () => {
    const { world, characters, store, ask, events } = await setup();
    await characters.register("bob", "Bob", "1234", IP);
    expect(await ask({ type: "adminDelete", table: "characters", key: "Bob" })).toEqual({ type: "adminDeleted", table: "characters" });
    expect([store.load("Bob"), world.hasBall("bob"), events.deleted]).toEqual([undefined, false, ["bob"]]);
    characters.leave("bob"); // the connection closes: nothing is saved again
    expect(store.load("Bob")).toBeUndefined();
    expect(await ask({ type: "adminDelete", table: "characters", key: "Dev" })).toMatchObject({ type: "adminError" });
    expect(await ask({ type: "adminSave", table: "characters", key: "Dev", values: { name: "Other" } })).toEqual({ type: "adminError", text: "The account of a developer keeps its name." });
  });

  it("a new name takes the posts, comments and votes along", async () => {
    const { characters, board, ask } = await setup();
    await characters.register("bob", "Alice", "1234", IP);
    characters.leave("bob");
    const item = (board.post(ALICE, "community", "Boats", "") as Extract<BoardReply, { type: "boardDone" }>).item;
    board.comment(ALICE, item, "Yes");
    board.vote(ALICE, item, 1);
    await ask({ type: "adminSave", table: "characters", key: "Alice", values: { name: "Alicia", xp_melee_fire: String(xpForLevel(20)) } });
    const view = board.item({ ...ALICE, name: "Alicia" }, item) as Extract<BoardReply, { type: "boardItem" }>;
    expect(view.item).toMatchObject({ author: "Alicia", ownVote: 1, score: 40 });
    expect(view.comments[0].author).toBe("Alicia");
  });

  it("changes, creates and deletes rows of the dev board, and who looks at a post sees it", async () => {
    const { characters, board, ask, events } = await setup();
    await characters.register("bob", "Alice", "1234", IP);
    const item = (board.post(ALICE, "community", "Boats", "") as Extract<BoardReply, { type: "boardDone" }>).item;
    const seen: BoardReply[] = [];
    const boardDesk = new BoardDesk(board, () => ALICE, (_, reply) => seen.push(reply));
    boardDesk.handle("bob", { type: "boardOpen", item });

    expect(await ask({ type: "adminSave", table: "board_items", key: String(item), values: { title: "  Ships  ", tab: "dev" } })).toMatchObject({ type: "adminSaved", key: String(item) });
    expect(await ask({ type: "adminSave", table: "board_items", key: String(item), values: { title: " " } })).toEqual({ type: "adminError", text: "Give it a title." });
    expect(await ask({ type: "adminSave", table: "board_items", key: String(item), values: { author: "Nobody" } })).toEqual({ type: "adminError", text: "Author: there is no account with this name." });
    for (const id of events.items) boardDesk.refresh(id);
    expect(seen.at(-1)).toMatchObject({ type: "boardItem", item: { title: "Ships", tab: "dev" } });

    const comment = (await ask({ type: "adminSave", table: "board_comments", key: null, values: { item_id: String(item), author: "Dev", text: "Noted" } })) as Extract<AdminReply, { type: "adminSaved" }>;
    expect(await ask({ type: "adminSave", table: "board_comments", key: null, values: { item_id: "999", author: "Dev", text: "x" } })).toEqual({ type: "adminError", text: "There is no post with this id." });
    expect(await ask({ type: "adminSave", table: "board_votes", key: null, values: { item_id: String(item), voter: "Alice", vote: "-1", weight: "40" } })).toEqual({ type: "adminSaved", table: "board_votes", key: `${item}/Alice` });
    expect(await ask({ type: "adminSave", table: "board_votes", key: null, values: { item_id: String(item), voter: "Alice", vote: "1", weight: "4" } })).toEqual({ type: "adminError", text: "This player already has a vote on this post." });
    expect(await ask({ type: "adminOpen", table: "board_votes", key: `${item}/Alice` })).toMatchObject({ values: { vote: "-1", weight: "40" } });
    expect(await ask({ type: "adminOpen", table: "board_comments", key: comment.key })).toMatchObject({ values: { text: "Noted", author: "Dev" } });

    await ask({ type: "adminDelete", table: "board_items", key: String(item) });
    for (const table of ["board_items", "board_votes", "board_comments"] as const) {
      expect(await ask({ type: "adminList", table, search: "", page: 0 })).toMatchObject({ total: 0 });
    }
    boardDesk.refresh(item);
    expect(seen.at(-1)).toEqual({ type: "boardGone", item });
  });
});

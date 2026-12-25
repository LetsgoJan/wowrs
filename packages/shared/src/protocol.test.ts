import { describe, it, expect } from "vitest";
import {
  ADMIN_FIELDS,
  ADMIN_TABLES,
  BOARD_TITLE_MAX,
  MAX_MESSAGE_BYTES,
  NEWS_TEXT_MAX,
  parseClientMessage,
  parseServerMessage,
  encodeKeys,
  decodeKeys,
} from "./index";

describe("parseClientMessage", () => {
  it("accepts what a free camera can watch, and nothing else", () => {
    const parse = (watch: unknown) => parseClientMessage(JSON.stringify({ type: "freeCamera", on: true, watch }));
    expect(parse(undefined)).toEqual({ type: "freeCamera", on: true });
    expect(parse({ mapId: "bank" })).toEqual({ type: "freeCamera", on: true, watch: { mapId: "bank" } });
    expect(parse({ battle: "7" })).toEqual({ type: "freeCamera", on: true, watch: { battle: "7" } });
    for (const wrong of [null, "town", {}, { mapId: "moon" }, { battle: 7 }]) expect(parse(wrong)).toBeNull();
  });

  it("parses valid messages", () => {
    expect(parseClientMessage('{"type":"login","name":"Alice","pin":"1234"}')).toEqual({ type: "login", name: "Alice", pin: "1234" });
    expect(parseClientMessage('{"type":"steps","seq":3,"keys":[9,9,0]}')).toEqual({ type: "steps", seq: 3, keys: [9, 9, 0] });
    expect(parseClientMessage('{"type":"setElement","element":"ice"}')).toEqual({
      type: "setElement",
      element: "ice",
    });
  });

  it("parses the question whether the server is there, and its answer", () => {
    expect(parseClientMessage('{"type":"areYouThere"}')).toEqual({ type: "areYouThere" });
    expect(parseServerMessage('{"type":"here"}')).toEqual({ type: "here" });
  });

  it("parses respawn and respawned", () => {
    expect(parseClientMessage('{"type":"respawn"}')).toEqual({ type: "respawn" });
    expect(parseClientMessage('{"type":"view","width":800,"height":600}')).toEqual({ type: "view", width: 800, height: 600 });
    expect(parseClientMessage('{"type":"view","width":0,"height":600}')).toBeNull();
    expect(parseClientMessage('{"type":"view","width":"800","height":600}')).toBeNull();
    expect(parseServerMessage('{"type":"respawned"}')).toEqual({ type: "respawned" });
  });

  it("parses recall", () => {
    expect(parseClientMessage('{"type":"recall"}')).toEqual({ type: "recall" });
  });

  it("parses an answer in a dialog: its place in the list, or null to close it", () => {
    expect(parseClientMessage('{"type":"answer","option":2}')).toEqual({ type: "answer", option: 2 });
    expect(parseClientMessage('{"type":"answer","option":null}')).toEqual({ type: "answer", option: null });
    for (const bad of ["-1", "9", "0.5", '"0"']) expect(parseClientMessage(`{"type":"answer","option":${bad}}`)).toBeNull();
    expect(parseClientMessage('{"type":"answer"}')).toBeNull();
    expect(parseServerMessage('{"type":"dialog","dialog":null}')).toEqual({ type: "dialog", dialog: null });
  });

  it("parses a request for a page of the leaderboard, and its reply", () => {
    expect(parseClientMessage('{"type":"leaderboard","page":3}')).toEqual({ type: "leaderboard", page: 3, ranking: "totalLevel" });
    for (const bad of ["-1", "0.5", '"0"', "null"]) expect(parseClientMessage(`{"type":"leaderboard","page":${bad}}`)).toBeNull();
    const reply = { type: "leaderboard", ranking: "totalLevel", page: 0, pages: 1, rows: [], own: null };
    expect(parseServerMessage(JSON.stringify(reply))).toEqual(reply);
  });

  it("parses debugDamage", () => {
    expect(parseClientMessage('{"type":"debugDamage"}')).toEqual({ type: "debugDamage" });
  });

  it("parses debugHeal and debugFast", () => {
    expect(parseClientMessage('{"type":"debugHeal"}')).toEqual({ type: "debugHeal" });
    expect(parseClientMessage('{"type":"teleport"}')).toEqual({ type: "teleport" });
    expect(parseClientMessage('{"type":"debugFast"}')).toEqual({ type: "debugFast" });
    expect(parseClientMessage('{"type":"debugStrong"}')).toEqual({ type: "debugStrong" });
  });

  it("parses debugCoins and debugSpells, and changing the name or the PIN of an account", () => {
    expect(parseClientMessage('{"type":"debugCoins"}')).toEqual({ type: "debugCoins" });
    expect(parseClientMessage('{"type":"debugSpells"}')).toEqual({ type: "debugSpells" });
    expect(parseClientMessage('{"type":"changeName","name":"Bob"}')).toEqual({ type: "changeName", name: "Bob" });
    expect(parseClientMessage('{"type":"changeName"}')).toBeNull();
    expect(parseClientMessage('{"type":"changePin","pin":"1234","newPin":"5678"}')).toEqual({ type: "changePin", pin: "1234", newPin: "5678" });
    expect(parseClientMessage('{"type":"changePin","newPin":"5678"}')).toBeNull();
  });

  it("parses debugLevel with a change of 1 or -1 only", () => {
    expect(parseClientMessage('{"type":"debugLevel","change":1}')).toEqual({ type: "debugLevel", change: 1 });
    expect(parseClientMessage('{"type":"debugLevel","change":-1}')).toEqual({ type: "debugLevel", change: -1 });
    expect(parseClientMessage('{"type":"debugLevel","change":5}')).toBeNull();
    expect(parseClientMessage('{"type":"debugLevel"}')).toBeNull();
  });

  it("rejects invalid messages", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parseClientMessage("null")).toBeNull();
    expect(parseClientMessage('{"type":"unknown"}')).toBeNull();
    expect(parseClientMessage('{"type":"login","name":5,"pin":"1234"}')).toBeNull();
    expect(parseClientMessage('{"type":"login","name":"Alice"}')).toBeNull();
    expect(parseClientMessage('{"type":"login","name":"Alice","pin":1234}')).toBeNull();
    expect(parseClientMessage('{"type":"steps","keys":[1]}')).toBeNull();
    // The sequence number must be a whole number of at least 0.
    for (const seq of ["\"1\"", "-1", "1.5", "null"]) {
      expect(parseClientMessage(`{"type":"steps","seq":${seq},"keys":[1]}`)).toBeNull();
    }
    // Keys: 1 to MAX_STEPS_PER_MESSAGE whole numbers from 0 to 15.
    for (const keys of ["[]", "[16]", "[-1]", "[1.5]", "[true]", "5", JSON.stringify(Array(61).fill(1))]) {
      expect(parseClientMessage(`{"type":"steps","seq":1,"keys":${keys}}`)).toBeNull();
    }
    expect(parseClientMessage('{"type":"setElement","element":"wood"}')).toBeNull();
    expect(parseClientMessage('{"type":"choosePet","pet":"wood"}')).toBeNull();
    expect(parseClientMessage('{"type":"choosePet"}')).toBeNull();
  });

  it("parses choosing a pet, or putting it away", () => {
    expect(parseClientMessage('{"type":"choosePet","pet":"ice"}')).toEqual({ type: "choosePet", pet: "ice" });
    expect(parseClientMessage('{"type":"choosePet","pet":null}')).toEqual({ type: "choosePet", pet: null });
  });

  it("does not copy extra fields", () => {
    expect(parseClientMessage('{"type":"login","name":"Alice","pin":"1234","x":5}')).toEqual({ type: "login", name: "Alice", pin: "1234" });
  });
});

describe("job messages", () => {
  it("parses the action key of jobs, pressed or released", () => {
    expect(parseClientMessage('{"type":"jobKey","pressed":true}')).toEqual({ type: "jobKey", pressed: true });
    expect(parseClientMessage('{"type":"jobKey","pressed":false}')).toEqual({ type: "jobKey", pressed: false });
    expect(parseClientMessage('{"type":"jobKey","pressed":"yes"}')).toBeNull();
    expect(parseClientMessage('{"type":"dropItem","slot":27}')).toEqual({ type: "dropItem", slot: 27 });
    expect(parseClientMessage('{"type":"chat","text":"hi"}')).toEqual({ type: "chat", text: "hi" });
    expect(parseClientMessage('{"type":"buy","item":"healthPotion"}')).toEqual({ type: "buy", item: "healthPotion" });
    expect(parseClientMessage('{"type":"buy","item":"teleportScroll"}')).toEqual({ type: "buy", item: "teleportScroll" });
    expect(parseClientMessage('{"type":"buy","item":"fish"}')).toBeNull(); // not sold in the shop
    expect(parseClientMessage('{"type":"useItem","slot":3}')).toEqual({ type: "useItem", slot: 3 });
    expect(parseClientMessage('{"type":"useItem","slot":28}')).toBeNull();
    expect(parseServerMessage('{"type":"shop"}')).toEqual({ type: "shop" });
    expect(parseClientMessage('{"type":"chat","text":5}')).toBeNull();
    for (const reply of [{ type: "chat", line: { kind: "system", text: "hi" } }, { type: "chatHistory", lines: [] }]) expect(parseServerMessage(JSON.stringify(reply))).toEqual(reply);
    for (const slot of ["-1", "28", "1.5", '"3"']) expect(parseClientMessage(`{"type":"dropItem","slot":${slot}}`)).toBeNull();
  });

  it("parses moving an item between two inventory slots", () => {
    expect(parseClientMessage('{"type":"moveItem","from":0,"to":27}')).toEqual({ type: "moveItem", from: 0, to: 27 });
    for (const slot of ["-1", "28", "1.5", '"3"', "null"]) {
      expect(parseClientMessage(`{"type":"moveItem","from":${slot},"to":1}`)).toBeNull();
      expect(parseClientMessage(`{"type":"moveItem","from":1,"to":${slot}}`)).toBeNull();
    }
  });

  it("parses moving items to, from and in the bank", () => {
    for (const msg of [
      { type: "bankDeposit", slot: 27 },
      { type: "bankDeposit", slot: 0, to: 139 },
      { type: "bankWithdraw", slot: 139 },
      { type: "bankWithdraw", slot: 3, to: 27, all: true },
      { type: "bankMove", from: 0, to: 139 },
    ]) expect(parseClientMessage(JSON.stringify(msg))).toEqual(msg);
    for (const msg of [
      { type: "bankDeposit", slot: 28 },
      { type: "bankDeposit", slot: 0, to: 140 },
      { type: "bankWithdraw", slot: 140 },
      { type: "bankWithdraw", slot: 0, to: 28 },
      { type: "bankWithdraw", slot: 0, to: "1" },
      { type: "bankMove", from: 0, to: 140 },
      { type: "bankMove", from: -1, to: 1 },
    ]) expect(parseClientMessage(JSON.stringify(msg))).toBeNull();
  });

  it("parses creating an account, playing as a guest and saving a guest", () => {
    for (const type of ["register", "claim"]) expect(parseClientMessage(`{"type":"${type}","name":"Al","pin":"1234"}`)).toEqual({ type, name: "Al", pin: "1234" });
    expect(parseClientMessage(`{"type":"guest","token":null}`)).toEqual({ type: "guest", token: null });
    expect(parseClientMessage(`{"type":"guest","token":"abc"}`)).toEqual({ type: "guest", token: "abc" });
    expect(parseClientMessage(`{"type":"guest"}`)).toBeNull();
  });

  it("parses the server's own messages for a player: notice, jobReward and you", () => {
    expect(parseServerMessage('{"type":"notice","text":"You need Water to fish. Change your element at the Wizard."}')).toEqual({ type: "notice", text: "You need Water to fish. Change your element at the Wizard." });
    expect(parseServerMessage('{"type":"jobReward","job":"fishing","xp":112,"coins":224}')).toEqual({ type: "jobReward", job: "fishing", xp: 112, coins: 224 });
    expect(parseServerMessage('{"type":"jobReward","job":"dancing","xp":1,"coins":2}')).toBeNull();
    expect(parseServerMessage('{"type":"you","coins":5,"inventory":[],"job":null}')).not.toBeNull();
    expect(parseServerMessage('{"type":"potionCooldown","ms":3000}')).toEqual({ type: "potionCooldown", ms: 3000 });
    expect(parseServerMessage('{"type":"potionCooldown"}')).toBeNull();
    expect(parseServerMessage('{"type":"hint","text":null}')).toEqual({ type: "hint", text: null });
  });
});

describe("the biggest messages", () => {
  const bytes = (msg: unknown) => new TextEncoder().encode(JSON.stringify(msg)).length;

  it("the longest news fits, also with only emoji", () => {
    expect(bytes({ type: "boardPost", tab: "announcements", title: "😀".repeat(BOARD_TITLE_MAX), text: "😀".repeat(NEWS_TEXT_MAX) })).toBeLessThan(MAX_MESSAGE_BYTES);
  });

  it("a change of every field of a row in the admin window fits, also when every character is a quote", () => {
    for (const table of ADMIN_TABLES) {
      const values = Object.fromEntries(ADMIN_FIELDS[table].filter((f) => f.edit).map((f) => [f.name, '"'.repeat(f.max ?? 100)]));
      expect(bytes({ type: "adminSave", table, key: "x", values })).toBeLessThan(MAX_MESSAGE_BYTES);
    }
  });
});

describe("encodeKeys", () => {
  it("makes one number of the keys, and decodeKeys gives them back", () => {
    expect(encodeKeys({ up: false, down: false, left: false, right: false })).toBe(0);
    expect(encodeKeys({ up: true, down: false, left: false, right: true })).toBe(9);
    for (let keys = 0; keys < 16; keys++) expect(encodeKeys(decodeKeys(keys))).toBe(keys);
  });
});

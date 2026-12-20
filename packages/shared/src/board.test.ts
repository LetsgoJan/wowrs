import { describe, it, expect } from "vitest";
import { BOARD_PLACE, BOARD_TEXT_MAX, BOARD_TITLE_MAX, cleanBoardText, cleanBoardTitle } from "./board";
import { TILE_SIZE } from "./constants";
import { isBlocked } from "./map";
import { TOWN_MAP } from "./maps";
import { parseClientMessage } from "./protocol";
import { mapObstacles } from "./workObjects";

const parse = (msg: object) => parseClientMessage(JSON.stringify(msg));

describe("messages about the dev board", () => {
  it("are read when they are right, without anything extra", () => {
    const good = [
      { type: "boardList", tab: "dev", sort: "top", page: 0 },
      { type: "boardList", tab: "implemented", sort: "new", page: 1 },
      { type: "boardOpen", item: 3 },
      { type: "boardClose" },
      { type: "boardVote", item: 3, vote: -1 },
      { type: "boardPost", tab: "community", title: "A", text: "" },
      { type: "boardComment", item: 3, text: "Yes" },
      { type: "boardDelete", item: 3 },
      { type: "boardDeleteComment", comment: 8 },
      { type: "boardImplemented", item: 3, implemented: true },
    ];
    for (const msg of good) expect(parse({ ...msg, extra: 1 })).toEqual(msg);
  });

  it("are refused when they are not", () => {
    for (const msg of [
      { type: "boardList", tab: "secret", sort: "top", page: 0 },
      { type: "boardList", tab: "dev", sort: "old", page: 0 },
      { type: "boardList", tab: "dev", sort: "top", page: -1 },
      { type: "boardOpen", item: "3" },
      { type: "boardVote", item: 3, vote: 100 },
      { type: "boardVote", item: 1.5, vote: 1 },
      { type: "boardPost", tab: "dev", title: 5, text: "" },
      { type: "boardPost", tab: "implemented", title: "A", text: "" },
      { type: "boardImplemented", item: 3, implemented: 1 },
      { type: "boardComment", item: 3 },
      { type: "boardDeleteComment", comment: 0 },
    ]) expect(parse(msg)).toBeNull();
  });
});

describe("texts on the dev board", () => {
  it("a title is one line, a text has at most one empty line in a row, and both have a limit", () => {
    expect(cleanBoardTitle("  More \n boats  ")).toBe("More boats");
    expect(cleanBoardText(" a  \r\n\r\n\r\n\r\nb\n", BOARD_TEXT_MAX)).toBe("a\n\nb");
    expect(cleanBoardTitle("x".repeat(200))).toHaveLength(BOARD_TITLE_MAX);
    expect([...cleanBoardText("🐟".repeat(20), 10)]).toHaveLength(10);
  });
});

describe("the dev board on the map", () => {
  it("stands on the square, where a player can walk around it, and blocks", () => {
    const reach = Math.ceil((BOARD_PLACE.radius + 20) / TILE_SIZE);
    const tile = { x: Math.floor(BOARD_PLACE.x / TILE_SIZE), y: Math.floor(BOARD_PLACE.y / TILE_SIZE) };
    for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) expect(isBlocked(TOWN_MAP, tile.x + dx, tile.y + dy)).toBe(false);
    expect(mapObstacles(TOWN_MAP)).toContainEqual(BOARD_PLACE);
  });
});

import { describe, it, expect } from "vitest";
import { BOARD_PLACE, BOARD_TEXT_MAX, BOARD_TITLE_MAX, NEWS_BOARD_PLACE, cleanBoardText, cleanBoardTitle, mapBoards } from "./board";
import { BALL_RADIUS, TILE_SIZE } from "./constants";
import { isBlocked } from "./map";
import { TOWN_MAP } from "./maps";
import { parseClientMessage } from "./protocol";
import { mapObstacles, mapPlaceLabels } from "./workObjects";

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
      { type: "boardList", tab: "patchNotes", sort: "new", page: 0 },
      { type: "boardPost", tab: "announcements", title: "A", text: "B" },
      { type: "boardEdit", item: 3, title: "A", text: "B" },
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
      { type: "boardEdit", item: 3, title: "A" },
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

describe("the boards on the map", () => {
  it("stand on the square, where a player can walk around them, and block", () => {
    for (const place of [BOARD_PLACE, NEWS_BOARD_PLACE]) {
      const reach = Math.ceil((place.radius + 20) / TILE_SIZE);
      const tile = { x: Math.floor(place.x / TILE_SIZE), y: Math.floor(place.y / TILE_SIZE) };
      for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) expect(isBlocked(TOWN_MAP, tile.x + dx, tile.y + dy)).toBe(false);
      expect(mapObstacles(TOWN_MAP)).toContainEqual(place);
    }
  });

  it("leave room for a player between them and everything else that blocks", () => {
    for (const place of [BOARD_PLACE, NEWS_BOARD_PLACE]) {
      for (const o of mapObstacles(TOWN_MAP)) {
        if (o.x === place.x && o.y === place.y) continue;
        expect(Math.hypot(o.x - place.x, o.y - place.y) - o.radius - place.radius).toBeGreaterThan(2 * BALL_RADIUS);
      }
    }
  });

  it("are the dev board and the news board, both named on the map", () => {
    expect(mapBoards(TOWN_MAP).map((b) => b.kind)).toEqual(["dev", "news"]);
    const labels = mapPlaceLabels(TOWN_MAP).map((l) => l.text);
    expect(labels).toContain("Dev board");
    expect(labels).toContain("News board");
  });
});

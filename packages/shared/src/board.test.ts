import { describe, it, expect } from "vitest";
import { BOARD_PLACE, BOSS_BOARDS, BOSS_BOARD_PLACES, BOARD_TEXT_MAX, BOARD_TITLE_MAX, NEWS_BOARD_PLACE, cleanBoardText, cleanBoardTitle, mapBoards } from "./board";
import { BALL_RADIUS, TILE_SIZE } from "./constants";
import { isBlocked } from "./map";
import { TOWN_MAP } from "./maps";
import { parseClientMessage } from "./protocol";
import { mapObstacles, mapPlaceLabels } from "./workObjects";
import { GROVE_MARGIN, inGrove } from "./eldergroveBoss";
import { NPC_TYPES } from "./npcs";
import { SOLO_BOSSES, SOLO_PLACES } from "./solo";
import { JOB_START_RANGE } from "./jobs";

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
      { type: "boardList", tab: "implemented:wire", sort: "top", page: 0 },
      { type: "boardPost", tab: "boss:wire", title: "A", text: "B" },
    ];
    for (const msg of good) expect(parse({ ...msg, extra: 1 })).toEqual(msg);
  });

  it("are refused when they are not", () => {
    for (const msg of [
      { type: "boardPost", tab: "implemented:wire", title: "A", text: "" },
      { type: "boardList", tab: "boss:goblin", sort: "top", page: 0 },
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

/** All boards that block: not that of the Tide Warden, that not everybody sees. */
const { warden, ...BLOCKING } = BOSS_BOARD_PLACES;
const PLACES = [BOARD_PLACE, NEWS_BOARD_PLACE, ...Object.values(BLOCKING)];

describe("the boards on the map", () => {
  it("stand where a player can walk around them, and block", () => {
    for (const place of PLACES) {
      const reach = Math.ceil((place.radius + 20) / TILE_SIZE);
      const tile = { x: Math.floor(place.x / TILE_SIZE), y: Math.floor(place.y / TILE_SIZE) };
      for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) expect(isBlocked(TOWN_MAP, tile.x + dx, tile.y + dy)).toBe(false);
      expect(mapObstacles(TOWN_MAP)).toContainEqual(place);
    }
  });

  it("leave room for a player between them and everything else that blocks", () => {
    for (const place of PLACES) {
      for (const o of mapObstacles(TOWN_MAP)) {
        if (o.x === place.x && o.y === place.y) continue;
        expect(Math.hypot(o.x - place.x, o.y - place.y) - o.radius - place.radius).toBeGreaterThan(2 * BALL_RADIUS);
      }
    }
  });

  it("are the dev board, the news board and those of the bosses; the dev board and the news board are named on the map", () => {
    expect(mapBoards(TOWN_MAP).map((b) => b.kind)).toEqual(["dev", "news", ...BOSS_BOARDS.filter((b) => b !== "warden")]);
    const labels = mapPlaceLabels(TOWN_MAP).map((l) => l.text);
    expect(labels).toContain("Dev board");
    expect(labels).toContain("News board");
  });
});

describe("the boss boards", () => {
  it("stand close to where the fight begins, but E at one of them never means the other", () => {
    for (const boss of SOLO_BOSSES) {
      const [board, start] = [BOSS_BOARD_PLACES[boss], SOLO_PLACES[boss]];
      const between = Math.hypot(board.x - start.x, board.y - start.y) - board.radius - start.radius;
      expect(between, boss).toBeGreaterThan(2 * BALL_RADIUS);
      expect(between, boss).toBeLessThan(100);
    }
  });

  it("can be read without a boss that attacks: from all sides", () => {
    const reach = 14 + BALL_RADIUS + JOB_START_RANGE;
    const dragon = TOWN_MAP.markers.find((m) => m.type === "dragonSpawn")!;
    const { x, y } = BOSS_BOARD_PLACES.dragon;
    const away = Math.hypot(x - (dragon.tileX + 0.5) * TILE_SIZE, y - (dragon.tileY + 0.5) * TILE_SIZE);
    expect(away - reach).toBeGreaterThan(NPC_TYPES.find((t) => t.name === "Dragon")!.aggroRange!);
    const { ancient } = BOSS_BOARD_PLACES;
    for (let a = 0; a < 2 * Math.PI; a += 0.2) expect(inGrove({ x: ancient.x + Math.cos(a) * (reach + GROVE_MARGIN), y: ancient.y + Math.sin(a) * (reach + GROVE_MARGIN) })).toBe(false);
  });

  it("that of the Tide Warden does not block and has no name on the map: only who defeated him sees it", () => {
    expect(mapObstacles(TOWN_MAP)).not.toContainEqual(warden);
    expect(isBlocked(TOWN_MAP, Math.floor(warden.x / TILE_SIZE), Math.floor(warden.y / TILE_SIZE))).toBe(false);
    expect(mapPlaceLabels(TOWN_MAP).some((l) => l.x === warden.x)).toBe(false);
  });
});

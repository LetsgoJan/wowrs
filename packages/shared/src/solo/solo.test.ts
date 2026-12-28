import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS } from "../map";
import { TOWN_MAP } from "../maps";
import { NPC_TYPES } from "../npcs";
import { isBlockedAt } from "../terrainShape";
import { mapObstacles } from "../workObjects";
import { ARENA_MAPS, ARENA_MIDDLE, ARENA_VIEW, SOLO_BOSSES, arenaCamera, arenaDepth, insideArena } from "./arenas";
import { BONES, BONE_KINDS, SKELETONS, addBone, boneOf, bonesOf, countBones, parseBoneBank, skeletonHealth, skeletonLevel, takeBones, type BoneBank } from "./bones";
import { SOLO_PLACES } from "./places";

describe("the arenas", () => {
  it("are one floor, with rock all around", () => {
    for (const boss of SOLO_BOSSES) {
      const { width, height, terrain } = ARENA_MAPS[boss];
      const open = terrain.map((t) => !BLOCKING_TERRAINS.has(t));
      for (let x = 0; x < width; x++) expect(open[x] || open[(height - 1) * width + x]).toBe(false);
      const seen = new Set([open.indexOf(true)]);
      for (const i of seen) for (const j of [i - 1, i + 1, i - width, i + width]) if (open[j]) seen.add(j);
      expect(seen.size).toBe(open.filter(Boolean).length);
    }
  });

  it("fit on the screen, also on a phone, and the taken pixels at the bottom stay free", () => {
    for (const screen of [{ width: 1920, height: 950 }, { width: 740, height: 340 }, { width: 900, height: 1400 }]) {
      const { x, y, zoom } = arenaCamera(screen, 60);
      expect(ARENA_VIEW.width * zoom).toBeLessThanOrEqual(screen.width + 1e-6);
      expect((ARENA_MIDDLE.y + ARENA_VIEW.height / 2 - y) * zoom + screen.height / 2).toBeLessThanOrEqual(screen.height - 60 + 1e-6);
      expect(x).toBe(ARENA_MIDDLE.x);
    }
  });

  it("keep a boss on the floor", () => {
    for (const boss of SOLO_BOSSES) {
      for (let a = 0; a < 6.28; a += 0.1) {
        const p = insideArena(boss, 500 + Math.cos(a) * 900, 380 + Math.sin(a) * 900, 40);
        expect(arenaDepth(boss, p.x, p.y)).toBeLessThan(1);
        expect(isBlockedAt(ARENA_MAPS[boss], p.x, p.y)).toBe(false);
      }
      expect(insideArena(boss, 500, 380, 40)).toEqual({ x: 500, y: 380 });
    }
  });
});

describe("the places of the solo bosses", () => {
  it("leave room to stand next to them", () => {
    for (const boss of SOLO_BOSSES) {
      const p = SOLO_PLACES[boss];
      const free = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const [x, y] = [p.x + Math.cos(a) * (p.radius + 14), p.y + Math.sin(a) * (p.radius + 14)];
        return !isBlockedAt(TOWN_MAP, x, y) && mapObstacles(TOWN_MAP).every((o) => Math.hypot(o.x - x, o.y - y) >= o.radius + 9);
      }).filter(Boolean).length;
      expect([boss, free > 3]).toEqual([boss, true]);
    }
  });
});

describe("bones", () => {
  it("come from every creature that comes back, but the Giant, one kind each", () => {
    const names = BONE_KINDS.flatMap((kind) => BONES[kind].from);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(names)).toEqual(new Set(NPC_TYPES.map((t) => t.name).filter((n) => n !== "Giant")));
    expect(boneOf("Crab")).toBe("club");
    expect(boneOf("Giant")).toBeNull();
  });

  it("every skeleton can be built from bones that creatures leave", () => {
    for (const { bones } of SKELETONS) for (const kind of bones) expect(BONES[kind].from.length).toBeGreaterThan(0);
  });

  it("make a skeleton of three times their level", () => {
    expect(skeletonLevel([20, 20, 20, 20])).toBe(60);
    expect(skeletonLevel([1, 6, 6, 4])).toBe(13);
    expect(skeletonHealth(60)).toBe(18_630);
  });

  it("are kept per level, and gone once used", () => {
    const bank: BoneBank = {};
    for (const [kind, level] of [["ram", 1], ["hooves", 6], ["club", 4], ["hooves", 24]] as const) addBone(bank, { kind, level });
    expect(bonesOf(bank, "hooves")).toEqual([{ level: 24, count: 1 }, { level: 6, count: 1 }]);
    expect(takeBones(bank, 0, [1, 6, 6, 4])).toBe(false); // there is only one of level 6
    expect(countBones(bank)).toBe(4);
    expect(takeBones(bank, 0, [1, 6, 24, 4])).toBe(true);
    expect(bank).toEqual({});
    expect(takeBones(bank, 9, [1, 1, 1, 1])).toBe(false);
  });

  it("are read defensively", () => {
    expect(parseBoneBank({ ram: { 4: 2, x: 1, 5: -1, 0: 3 }, nothing: { 1: 1 }, club: 3 })).toEqual({ ram: { 4: 2 } });
    expect(parseBoneBank(null)).toEqual({});
  });
});

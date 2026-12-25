import { describe, it, expect } from "vitest";
import { ANCIENT_BRANCH, ANCIENT_ENT, BANKER, CAPTAIN, COMING_NPC_TYPES, SHOPKEEPER, JOB_NPC_NAMES, NPC_TYPES, QUEST_NPC_NAMES, WIZARD_NAME } from "@prymoris/shared";
import { NPC_DRAWINGS, npcDrawing, phaseColor, type Shapes } from "./npcSprites";

/** Records the points a drawing covers (shape centers and edges, line points). */
function record(name: string) {
  const points: { x: number; y: number }[] = [];
  let shapes = 0;
  let translucent = false;
  const s: Shapes = {
    circle(x, y, r) {
      shapes++;
      points.push({ x: x - r, y }, { x: x + r, y }, { x, y: y - r }, { x, y: y + r });
    },
    ellipse(x, y, rx, ry) {
      shapes++;
      const r = Math.max(rx, ry);
      points.push({ x: x - r, y }, { x: x + r, y }, { x, y: y - r }, { x, y: y + r });
    },
    poly(p) {
      shapes++;
      for (let i = 0; i < p.length; i += 2) points.push({ x: p[i], y: p[i + 1] });
    },
    line(p) {
      shapes++;
      for (let i = 0; i < p.length; i += 2) points.push({ x: p[i], y: p[i + 1] });
    },
    translucent() {
      translucent = true;
    },
    opaque() {
      translucent = false;
    },
  };
  npcDrawing(name)!(s);
  return { points, shapes, endsOpaque: !translucent };
}

/** Every NPC type, the Wizard, the Banker, the Shopkeeper, the Captain, the job NPCs and the people of the quests. */
const DRAWN = [...NPC_TYPES.map((t) => t.name), ...COMING_NPC_TYPES.map((t) => t.name), WIZARD_NAME, BANKER, SHOPKEEPER, CAPTAIN, ...JOB_NPC_NAMES, ...QUEST_NPC_NAMES, ANCIENT_ENT, ANCIENT_BRANCH].map((name) => ({ name }));

describe("NPC_DRAWINGS", () => {
  it("has a drawing for every NPC type, the Wizard and the job NPCs", () => {
    for (const type of DRAWN) expect(npcDrawing(type.name), type.name).toBeDefined();
  });

  it("draws a baby NPC like its grown-up version, but the Baby Giant has its own drawing", () => {
    expect(npcDrawing("Baby Goblin")).toBe(NPC_DRAWINGS.Goblin);
    expect(npcDrawing("Baby Snow Fox")).toBe(NPC_DRAWINGS["Snow Fox"]);
    expect(npcDrawing("Baby Giant")).toBe(NPC_DRAWINGS["Baby Giant"]);
    expect(npcDrawing("Baby Nobody")).toBeUndefined();
  });

  it("draws every NPC with a few simple shapes, about as big as its ball", () => {
    for (const type of DRAWN) {
      const { points, shapes, endsOpaque } = record(type.name);
      expect(shapes, type.name).toBeGreaterThanOrEqual(3);
      expect(shapes, type.name).toBeLessThanOrEqual(40);
      expect(endsOpaque, type.name).toBe(true);
      for (const p of points) expect(Math.hypot(p.x, p.y), type.name).toBeLessThanOrEqual(1.3);
      // It fills its ball: it reaches at least most of the way to the edge.
      expect(Math.max(...points.map((p) => Math.hypot(p.x, p.y))), type.name).toBeGreaterThan(0.8);
    }
  });

  it("draws every NPC facing right, so it can be turned to where it goes", () => {
    for (const type of DRAWN) {
      const { points } = record(type.name);
      // Something reaches the front, and the drawing is mirror-symmetric across the x axis.
      expect(Math.max(...points.map((p) => p.x)), type.name).toBeGreaterThan(0.7);
      const ys = points.map((p) => p.y);
      expect(Math.max(...ys) + Math.min(...ys), type.name).toBeCloseTo(0, 1);
    }
  });
});

describe("the phases of a fight", () => {
  it("make an NPC a bit darker every time", () => {
    expect([0, 1, 2].map((phase) => phaseColor("#64c80a", phase))).toEqual(["#64c80a", "#50a008", "#408006"]);
  });

  it("can darken every color of the Tide Warden", () => {
    const colors: string[] = [];
    const add = (color: string) => void colors.push(color);
    npcDrawing("Tide Warden")!({
      circle: (_x, _y, _r, color) => add(color),
      ellipse: (_x, _y, _rx, _ry, color) => add(color),
      poly: (_points, color) => add(color),
      line: (_points, _width, color) => add(color),
      translucent() {},
      opaque() {},
    });
    for (const color of colors) expect(phaseColor(color, 2)).toMatch(/^#[0-9a-f]{6}$/);
  });
});

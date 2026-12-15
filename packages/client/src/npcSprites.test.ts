import { describe, it, expect } from "vitest";
import { BANKER, JOB_NPC_NAMES, NPC_TYPES, MAREN, QUEST_NPC_NAMES, WIZARD_NAME } from "@wowrs/shared";
import { NPC_DRAWINGS, npcDrawing, type Shapes } from "./npcSprites";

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

/** Every NPC type, the Wizard, the Banker, the job NPCs and the people of the quests (Maren stays in her house). */
const DRAWN = [...NPC_TYPES.map((t) => t.name), WIZARD_NAME, BANKER, ...JOB_NPC_NAMES, ...QUEST_NPC_NAMES.filter((name) => name !== MAREN)].map((name) => ({ name }));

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

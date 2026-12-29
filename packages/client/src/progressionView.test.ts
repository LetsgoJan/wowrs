import { describe, expect, it } from "vitest";
import { NO_MATCHES, PROGRESSION_BRANCHES, emptyStyleXp, progressionTree } from "@prymoris/shared";
import { DOTS_BELOW, wrapText } from "./progressionDrawing";
import { progressionLayout } from "./progressionLayout";
import { MAX_ZOOM, branchView, keepOnBoard, nodeAt, wholeBoard, zoomAt } from "./progressionView";
import { detailTitle, progressText } from "./progressionWindow";

const board = progressionLayout(progressionTree({ styleXp: emptyStyleXp(), counts: { kills: 140 }, feats: {}, tutorial: {}, quest: "none", spells: [], teleport: false, bankSlots: 0, arena: null, matches: NO_MATCHES }));
const node = (name: string, sub: string) => board.nodes.find((n) => n.node.name === name && n.sub === sub)!;

describe.each([[1500, 800], [700, 300]])("looking at the board in a window of %i x %i", (width, height) => {
  const size = { width, height };
  const screen = (view: { x: number; y: number; zoom: number }, n: { x: number; y: number }) => [(n.x - view.x) * view.zoom + width / 2, (n.y - view.y) * view.zoom + height / 2] as const;

  it("begins with the whole board", () => {
    const view = wholeBoard(board, size);
    for (const n of board.nodes) {
      const [x, y] = screen(view, n);
      expect(x > 0 && x < width && y > 0 && y < height, n.node.id).toBe(true);
    }
  });

  it("zooms at the mouse, and not too far", () => {
    const view = zoomAt(wholeBoard(board, size), 4, width * 0.4, height * 0.5, board, size);
    const point = { x: view.x - (width * 0.1) / view.zoom, y: view.y };
    const closer = zoomAt(view, 1.5, width * 0.4, height * 0.5, board, size);
    expect(screen(closer, point)[0]).toBeCloseTo(width * 0.4);
    expect(zoomAt(view, 1000, 0, 0, board, size).zoom).toBe(MAX_ZOOM);
    const [far, whole] = [zoomAt(view, 0.001, 0, 0, board, size), wholeBoard(board, size)];
    for (const key of ["x", "y", "zoom"] as const) expect(far[key]).toBeCloseTo(whole[key]);
  });

  it("does not leave the board", () => {
    const view = keepOnBoard({ x: 1e6, y: -1e6, zoom: 1 }, board, size);
    expect([view.x + width / 2, view.y - height / 2]).toEqual([board.right, board.top]);
  });

  it("goes to a branch, with its beginning in the picture and large enough to read", () => {
    for (const branch of PROGRESSION_BRANCHES) {
      const view = branchView(board, branch, size);
      const [x, y] = screen(view, board.nodes.find((n) => n.branch === branch && n.node.kind === "main")!);
      expect(x > 0 && x < width && y > 0 && y < height, branch).toBe(true);
      expect(view.zoom).toBeGreaterThanOrEqual(DOTS_BELOW);
    }
  });

  it("finds the node under the mouse", () => {
    const dragon = node("Dragon", "Bosses");
    const view = keepOnBoard({ x: dragon.x, y: dragon.y, zoom: 1 }, board, size);
    const [x, y] = screen(view, dragon);
    expect(nodeAt(board, view, x + 20, y, size, false)).toBe(dragon);
    expect(nodeAt(board, view, x + 60, y - 60, size, false)).toBeNull();
  });
});

describe("the details", () => {
  it("say what a step is of", () => {
    expect(detailTitle(node("1,000", "Slayer"))).toBe("Kills: 1,000");
    expect(detailTitle(node("Dragon", "Bosses"))).toBe("Dragon");
    expect(detailTitle(board.nodes.find((n) => n.sub === "Labour" && n.node.kind === "step")!)).toBe("Labour: 100");
  });

  it("say how far it is", () => {
    expect(progressText(node("1,000", "Slayer").node)).toBe("140 / 1,000");
    expect(progressText(node("Dragon", "Bosses").node)).toBe("Not begun");
    expect(progressText(node("Bosses", "Bosses").node)).toBe("0 of 3 done");
    expect(progressText(node("???", "Relics").node)).toBe("A secret");
  });
});

it("wraps a name over lines", () => {
  expect(wrapText("Hand in 5", 8, (t) => t.length)).toEqual(["Hand in", "5"]);
  expect(wrapText("Woodcutter", 5, (t) => t.length)).toEqual(["Woodcutter"]);
});

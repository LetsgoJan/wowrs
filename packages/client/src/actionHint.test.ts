import { describe, it, expect } from "vitest";
import { drawActionHints, gapAboveBall } from "./actionHint";

describe("the action hints", () => {
  it("fit between the name and what is drawn above them, the first one lowest, a locked one in another color", () => {
    const boxes: number[][] = [];
    const texts: string[] = [];
    const colors: string[] = [];
    const ctx = {
      fillStyle: "",
      save() {},
      restore() {},
      beginPath() {},
      fill() {},
      measureText: () => ({ width: 100 }),
      roundRect: (...box: number[]) => boxes.push(box.slice(0, 4)),
      fillText(this: { fillStyle: string }, text: string) {
        texts.push(text);
        colors.push(this.fillStyle);
      },
    } as unknown as CanvasRenderingContext2D;
    drawActionHints(ctx, 200, 300, [{ text: "Press E to shop" }, { text: "Press T to teleport", locked: true }]);
    expect(texts).toEqual(["Press E to shop", "Press T to teleport"]);
    expect(colors[0]).not.toBe(colors[1]);
    const [left, top, width, height] = boxes[0];
    expect(left + width / 2).toBe(200);
    expect(top + height).toBeLessThan(300 - gapAboveBall(0));
    expect(top).toBeGreaterThan(300 - gapAboveBall(1));
    const [, top2, , height2] = boxes[1];
    expect(top2 + height2).toBeLessThan(top);
    expect(top2).toBeGreaterThan(300 - gapAboveBall(2));
  });
});

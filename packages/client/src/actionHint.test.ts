import { describe, it, expect } from "vitest";
import { drawActionHint, gapAboveBall } from "./actionHint";

describe("the action hint", () => {
  it("fits between the name and what is drawn above it", () => {
    const boxes: number[][] = [];
    const texts: string[] = [];
    const ctx = {
      save() {},
      restore() {},
      beginPath() {},
      fill() {},
      measureText: () => ({ width: 100 }),
      roundRect: (...box: number[]) => boxes.push(box.slice(0, 4)),
      fillText: (text: string) => texts.push(text),
    } as unknown as CanvasRenderingContext2D;
    drawActionHint(ctx, 200, 300, "Press E to talk");
    expect(texts).toEqual(["Press E to talk"]);
    const [left, top, width, height] = boxes[0];
    expect(left + width / 2).toBe(200);
    expect(top + height).toBeLessThan(300 - gapAboveBall(false));
    expect(top).toBeGreaterThan(300 - gapAboveBall(true));
  });
});

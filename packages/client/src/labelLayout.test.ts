import { describe, expect, it } from "vitest";
import { LABEL_GAP, LABEL_HEIGHT, LabelLayout, type Label, type LabelRank, type Obstacle, type PlacedLabel } from "./labelLayout";

const measure = (text: string) => text.length * 8;
const label = (id: string, x: number, top: number, rank: LabelRank = "other", distance = 0): Label => ({ id, rank, x, top, distance, text: `Goblin ${id} (1)`, short: "(1)" });
const by = (placed: PlacedLabel[], id: string) => placed.find((p) => p.id === id);

function expectApart(placed: PlacedLabel[]): void {
  for (const [i, a] of placed.entries()) {
    for (const b of placed.slice(i + 1)) {
      const beside = Math.abs(a.x - b.x) >= (measure(a.text) + measure(b.text)) / 2;
      expect(beside || Math.abs(a.y - b.y) >= LABEL_HEIGHT, `${a.text} and ${b.text}`).toBe(true);
    }
  }
}

describe("LabelLayout", () => {
  it("leaves labels that are apart right above their balls", () => {
    const placed = new LabelLayout().place(0, [label("a", 0, 100), label("b", 200, 100)], [], measure);
    expect(placed.map((p) => [p.lift, p.y, p.alpha])).toEqual(Array(2).fill([0, 100 - LABEL_GAP - LABEL_HEIGHT / 2, 1]));
  });

  it("never lets labels cover each other, however many there are", () => {
    const crowd = Array.from({ length: 40 }, (_, i) => label(String(i), (i * 37) % 300, 100 + ((i * 53) % 90), i % 9 ? "other" : "player", i));
    const placed = new LabelLayout().place(0, crowd, [], measure);
    expect(placed.length).toBeGreaterThan(5);
    expectApart(placed);
  });

  it("moves the less important one up, then makes it shorter, then hides it", () => {
    const at = (n: number) => new LabelLayout().place(0, ["own", "player", "other", "other", "other"].slice(0, n).map((rank, i) => label(String(i), 0, 100, rank as LabelRank, i)), [], measure);
    expect(by(at(2), "0")!.lift).toBe(0);
    expect(by(at(2), "1")!.lift).toBe(LABEL_HEIGHT + 2);
    expect(by(at(3), "2")!.lift).toBe(2 * (LABEL_HEIGHT + 2));
    expect(by(at(4), "3")).toBeUndefined();
    // Next to a label there is room for only the level.
    const placed = new LabelLayout().place(0, [...[0, 1, 2].map((i) => label(String(i), 0, 100, "player", i)), label("x", 70, 100)], [], measure);
    expect(by(placed, "x")).toMatchObject({ text: "(1)", lift: 0 });
  });

  it("always shows the whole name of who is pointed at", () => {
    const crowd = Array.from({ length: 5 }, (_, i) => label(String(i), 0, 100 - i * 20, i ? "fighting" : "own"));
    const walls: Obstacle[] = [{ id: "bubble", left: -90, right: 90, top: -100, bottom: 95 }];
    const placed = new LabelLayout().place(0, [...crowd, label("x", 0, 100, "pointed")], walls, measure);
    expect(by(placed, "x")!.text).toBe("Goblin x (1)");
    expect(by(placed, "x")!.y).toBeLessThan(-100);
  });

  it("goes around health bars and speech bubbles of others, not its own", () => {
    const bar = { left: -20, right: 20, top: 80, bottom: 85 };
    expect(by(new LabelLayout().place(0, [label("a", 0, 100)], [{ ...bar, id: "b" }], measure), "a")!.lift).toBeGreaterThan(0);
    expect(by(new LabelLayout().place(0, [label("a", 0, 100)], [{ ...bar, id: "a" }], measure), "a")!.lift).toBe(0);
  });

  it("does not move into the speech bubble of its own ball", () => {
    const bubble: Obstacle = { id: "b", left: -80, right: 80, top: 20, bottom: 74 };
    const placed = new LabelLayout().place(0, [label("a", -66, 100, "own"), label("b", 0, 100, "player")], [bubble], measure);
    expect(by(placed, "b")).toMatchObject({ text: "(1)", lift: 0 });
  });

  it("keeps its place until another has room to spare, and glides there", () => {
    const layout = new LabelLayout();
    const width = measure("Goblin a (1)");
    const lifts = (now: number, x: number) => by(layout.place(now, [label("a", 0, 100, "player"), label("b", x, 100)], [], measure), "b")!.lift;
    expect(lifts(0, width - 5)).toBe(LABEL_HEIGHT + 2);
    // Just free now: it stays.
    expect(lifts(1000, width + 3)).toBe(LABEL_HEIGHT + 2);
    const gliding = lifts(1016, width + 20);
    expect(gliding).toBeGreaterThan(0);
    expect(gliding).toBeLessThan(LABEL_HEIGHT + 2);
    expect(lifts(3000, width + 20)).toBe(0);
    // And it stays there until it is really in the way.
    expect(lifts(4000, width + 3)).toBe(0);
  });
});

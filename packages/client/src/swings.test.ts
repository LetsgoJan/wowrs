import { describe, expect, it } from "vitest";
import type { MeleeSwing } from "@prymoris/shared";
import { SWING_SHOWN_MS, SwingView } from "./swings";

const swing = (id: string, at: number): MeleeSwing => ({ id, element: "fire", x: 0, y: 0, angle: 0, range: 40, at });

describe("SwingView", () => {
  it("shows the swing of another ball at the time the balls are shown", () => {
    const view = new SwingView();
    view.receive(5000, [swing("n", 1000)]);
    expect(view.visible(5000, 950, "me").size).toBe(0); // not yet
    expect(view.visible(5100, 1000 + SWING_SHOWN_MS / 2, "me").get("n")!.progress).toBeCloseTo(0.5);
    expect(view.visible(5300, 1000 + SWING_SHOWN_MS, "me").size).toBe(0);
  });

  it("shows an own swing as soon as it arrives", () => {
    const view = new SwingView();
    view.receive(5000, [swing("me", 1000)]);
    expect(view.visible(5000, 900, "me").get("me")!.progress).toBe(0);
    expect(view.visible(5000 + SWING_SHOWN_MS, 1100, "me").size).toBe(0);
  });

  it("forgets everything when cleared", () => {
    const view = new SwingView();
    view.receive(0, [swing("n", 0)]);
    view.clear();
    expect(view.visible(0, 0, null).size).toBe(0);
  });
});

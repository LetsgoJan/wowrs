import { describe, it, expect } from "vitest";
import { ZONE_TITLE_AGAIN_MS, ZONE_TITLE_MS, ZoneTitle } from "./zoneTitle";

describe("the name of a zone", () => {
  it("shows when the player comes in, fades in and out, and is gone after a few seconds", () => {
    const title = new ZoneTitle();
    title.update(0, null);
    expect(title.visible(0)).toBeNull();
    title.update(1000, "Coast");
    expect(title.visible(1000)).toEqual({ text: "Coast", alpha: 0 });
    title.update(2500, "Coast");
    expect(title.visible(2500)).toEqual({ text: "Coast", alpha: 1 });
    expect(title.visible(1000 + ZONE_TITLE_MS)).toBeNull();
  });

  it("does not show again when the player steps out and back in, but does after a while", () => {
    const title = new ZoneTitle();
    title.update(0, "Coast");
    title.update(10_000, "Coast");
    title.update(11_000, null);
    title.update(12_000, "Coast");
    expect(title.visible(12_500)).toBeNull();
    title.update(13_000, null);
    const back = 12_000 + ZONE_TITLE_AGAIN_MS + 1;
    title.update(back, "Coast");
    expect(title.visible(back + 1000)?.text).toBe("Coast");
  });
});

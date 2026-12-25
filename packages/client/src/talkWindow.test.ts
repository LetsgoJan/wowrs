import { describe, expect, it, vi } from "vitest";
import type { BallState } from "@prymoris/shared";
import { TalkWindow } from "./talkWindow";

const me = { id: "me" } as BallState;

describe("TalkWindow", () => {
  it("clicks when it opens and when it closes, but not when it was closed already", () => {
    const click = vi.fn();
    const window = new TalkWindow(() => true, click);
    expect(window.close()).toBe(false);
    expect(click).not.toHaveBeenCalled();
    window.show();
    expect(window.open).toBe(true);
    expect(window.close()).toBe(true);
    expect(window.open).toBe(false);
    expect(click).toHaveBeenCalledTimes(2);
  });

  it("closes when the player walks away", () => {
    let near = true;
    const window = new TalkWindow(() => near, () => {});
    window.show();
    window.update(me, [me]);
    expect(window.open).toBe(true);
    near = false;
    window.update(me, [me]);
    expect(window.open).toBe(false);
  });

  it("resets without a click", () => {
    const click = vi.fn();
    const window = new TalkWindow(() => true, click);
    window.show();
    window.reset();
    expect(window.open).toBe(false);
    expect(click).toHaveBeenCalledTimes(1);
  });
});

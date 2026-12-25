import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RETURN_WAIT_MS, ReturnCheck } from "./returnCheck";

describe("coming back to the page", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("finds out that the connection is gone when nothing arrives", () => {
    const onLost = vi.fn();
    const ask = vi.fn();
    new ReturnCheck(ask, onLost).returned();
    expect(ask).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RETURN_WAIT_MS - 1);
    expect(onLost).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onLost).toHaveBeenCalledTimes(1);
  });

  it("goes on when something arrives", () => {
    const onLost = vi.fn();
    const check = new ReturnCheck(() => {}, onLost);
    check.returned();
    check.stop();
    vi.advanceTimersByTime(RETURN_WAIT_MS * 2);
    expect(onLost).not.toHaveBeenCalled();
  });
});

import { describe, it, expect } from "vitest";
import { INSPECT_QUIET_MS } from "@wowrs/shared";
import { InspectMode } from "./inspect";

describe("InspectMode", () => {
  it("is active only while held", () => {
    const m = new InspectMode();
    expect(m.active).toBe(false);
    m.press(0);
    expect(m.active).toBe(true);
    m.release(100);
    expect(m.active).toBe(false);
  });

  it("is quiet for 5 seconds after release, not while held", () => {
    const m = new InspectMode();
    expect(m.isQuiet(0)).toBe(false);
    m.press(0);
    expect(m.isQuiet(10)).toBe(false);
    m.release(1000);
    expect(INSPECT_QUIET_MS).toBe(5000);
    expect(m.isQuiet(1000)).toBe(true);
    expect(m.isQuiet(1000 + INSPECT_QUIET_MS - 1)).toBe(true);
    expect(m.isQuiet(1000 + INSPECT_QUIET_MS)).toBe(false);
  });

  it("pressing again during the quiet period ends it", () => {
    const m = new InspectMode();
    m.press(0);
    m.release(100);
    m.press(200);
    expect(m.isQuiet(300)).toBe(false);
  });

  it("calls enter and exit listeners once per press/release", () => {
    const m = new InspectMode();
    const calls: string[] = [];
    m.onEnter((now) => calls.push(`enter@${now}`));
    m.onExit((now) => calls.push(`exit@${now}`));
    m.press(1);
    m.press(2); // key repeat: ignored
    m.release(3);
    m.release(4); // already released: ignored
    expect(calls).toEqual(["enter@1", "exit@3"]);
  });

  it("reset clears the state but keeps listeners", () => {
    const m = new InspectMode();
    let exits = 0;
    m.onExit(() => exits++);
    m.press(0);
    m.reset();
    expect(m.active).toBe(false);
    expect(m.isQuiet(0)).toBe(false);
    m.press(1);
    m.release(2);
    expect(exits).toBe(1);
  });
});

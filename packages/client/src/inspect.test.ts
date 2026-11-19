import { describe, it, expect } from "vitest";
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
    m.press(1);
    m.release(2);
    expect(exits).toBe(1);
  });
});

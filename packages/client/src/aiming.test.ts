import { describe, expect, it } from "vitest";
import { AIM_SEND_MS, Aiming, screenToWorld } from "./aiming";

describe("aiming with the mouse", () => {
  it("finds the point of the world under the mouse, around the camera and with the zoom", () => {
    const size = { width: 800, height: 600 };
    expect(screenToWorld({ x: 400, y: 300 }, size, { x: 1000, y: 2000 }, 1)).toEqual({ x: 1000, y: 2000 });
    expect(screenToWorld({ x: 500, y: 200 }, size, { x: 1000, y: 2000 }, 2)).toEqual({ x: 1050, y: 1950 });
  });

  it("tells the server where to shoot while the button is held, and when it is let go", () => {
    const aiming = new Aiming();
    expect(aiming.update(0, { x: 1, y: 1 })).toBeNull(); // not held
    expect(aiming.press(0, { x: 10, y: 20 })).toEqual({ type: "shoot", at: { x: 10, y: 20 } });
    expect(aiming.shooting).toBe(true);
    expect(aiming.update(10, { x: 50, y: 20 })).toBeNull(); // too soon
    expect(aiming.update(AIM_SEND_MS, { x: 11, y: 20 })).toBeNull(); // hardly moved
    expect(aiming.update(AIM_SEND_MS, { x: 50, y: 20 })).toEqual({ type: "shoot", at: { x: 50, y: 20 } });
    expect(aiming.release()).toEqual({ type: "shoot", at: null });
    expect(aiming.release()).toBeNull();
  });
});

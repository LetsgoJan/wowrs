import { describe, it, expect } from "vitest";
import { FREE_CAMERA_SPEED, TOWN_MAP, worldSize } from "@prymoris/shared";
import { FreeCamera } from "./freeCamera";

const NONE = { up: false, down: false, left: false, right: false };

describe("the free camera", () => {
  it("is off until the server turns it on", () => {
    const camera = new FreeCamera();
    expect(camera.on).toBe(false);
    expect(camera.update(0, TOWN_MAP)).toBeNull();
    camera.start(1000, 1000);
    expect(camera.position).toEqual({ x: 1000, y: 1000 });
  });

  it("moves with the keys at its speed, and tells the server where it is", () => {
    const camera = new FreeCamera();
    camera.start(1000, 1000);
    camera.update(0, TOWN_MAP);
    camera.setKeys({ ...NONE, right: true });
    expect(camera.update(200, TOWN_MAP)).toEqual({ x: 1000 + FREE_CAMERA_SPEED * 0.2, y: 1000 });
  });

  it("tells the server at most every 100 ms, and nothing when it stands still", () => {
    const camera = new FreeCamera();
    camera.start(1000, 1000);
    expect(camera.update(0, TOWN_MAP)).toEqual({ x: 1000, y: 1000 });
    camera.setKeys({ ...NONE, down: true });
    expect(camera.update(50, TOWN_MAP)).toBeNull();
    expect(camera.update(110, TOWN_MAP)).toEqual(camera.position);
    camera.setKeys(NONE);
    expect(camera.update(400, TOWN_MAP)).toBeNull();
  });

  it("tells the server right away where it starts on another map", () => {
    const camera = new FreeCamera();
    camera.start(1000, 1000);
    camera.update(0, TOWN_MAP);
    camera.start(300, 400);
    expect(camera.update(10, TOWN_MAP)).toEqual({ x: 300, y: 400 });
  });

  it("does not go off the map", () => {
    const camera = new FreeCamera();
    camera.start(10, 10);
    camera.update(0, TOWN_MAP);
    camera.setKeys({ ...NONE, up: true, left: true });
    camera.update(200, TOWN_MAP);
    expect(camera.position).toEqual({ x: 0, y: 0 });
    const { width, height } = worldSize(TOWN_MAP);
    camera.start(width - 1, height - 1);
    camera.update(1000, TOWN_MAP);
    camera.setKeys({ ...NONE, down: true, right: true });
    camera.update(1200, TOWN_MAP);
    expect(camera.position).toEqual({ x: width, y: height });
  });

  it("is off again when stopped", () => {
    const camera = new FreeCamera();
    camera.start(10, 10);
    camera.stop();
    expect(camera.on).toBe(false);
    expect(camera.position).toBeNull();
  });
});

import { describe, it, expect } from "vitest";
import { World } from "./world";
import { handleMessage } from "./handleMessage";

const DEV = { debug: true };
const PROD = { debug: false };

describe("handleMessage", () => {
  it("laat een speler joinen", () => {
    const world = new World();
    expect(handleMessage(world, "a", { type: "join", name: "Jan" }, DEV)).toEqual({ type: "joined", id: "a" });
    expect(world.hasPlayer("a")).toBe(true);
  });

  it("meldt een fout bij een dubbele naam", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" }, DEV);
    expect(handleMessage(world, "b", { type: "join", name: "Jan" }, DEV)).toEqual({
      type: "joinError",
      error: "bestaat-al",
    });
    expect(world.hasPlayer("b")).toBe(false);
  });

  it("negeert een tweede join van dezelfde verbinding", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" }, DEV);
    expect(handleMessage(world, "a", { type: "join", name: "Piet" }, DEV)).toBeNull();
    expect(world.snapshot().map((p) => p.name)).toEqual(["Jan"]);
  });

  it("negeert input en element van een verbinding die nog niet gejoind is", () => {
    const world = new World();
    expect(
      handleMessage(world, "a", { type: "input", up: true, down: false, left: false, right: false }, DEV),
    ).toBeNull();
    expect(handleMessage(world, "a", { type: "setElement", element: "ijs" }, DEV)).toBeNull();
    expect(world.snapshot()).toEqual([]);
  });

  it("verwerkt input en element wisselen", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" }, DEV);
    const before = world.snapshot()[0];
    handleMessage(world, "a", { type: "setElement", element: "water" }, DEV);
    handleMessage(world, "a", { type: "input", up: false, down: false, left: false, right: true }, DEV);
    world.tick(50);
    const after = world.snapshot()[0];
    expect(after.element).toBe("water");
    expect(after.x).not.toBe(before.x);
  });

  it("doet 20 schade op jezelf met debugDamage in ontwikkelmodus", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" }, DEV);
    handleMessage(world, "a", { type: "debugDamage" }, DEV);
    expect(world.snapshot()[0].health).toBe(80);
  });

  it("negeert debugDamage in productie", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" }, PROD);
    handleMessage(world, "a", { type: "debugDamage" }, PROD);
    expect(world.snapshot()[0].health).toBe(100);
  });
});

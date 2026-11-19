import { describe, it, expect } from "vitest";
import { World } from "./world";
import { handleMessage } from "./handleMessage";

describe("handleMessage", () => {
  it("laat een speler joinen", () => {
    const world = new World();
    expect(handleMessage(world, "a", { type: "join", name: "Jan" })).toEqual({ type: "joined", id: "a" });
    expect(world.hasPlayer("a")).toBe(true);
  });

  it("meldt een fout bij een dubbele naam", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" });
    expect(handleMessage(world, "b", { type: "join", name: "Jan" })).toEqual({
      type: "joinError",
      error: "bestaat-al",
    });
    expect(world.hasPlayer("b")).toBe(false);
  });

  it("negeert een tweede join van dezelfde verbinding", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" });
    expect(handleMessage(world, "a", { type: "join", name: "Piet" })).toBeNull();
    expect(world.snapshot().map((p) => p.name)).toEqual(["Jan"]);
  });

  it("negeert input en element van een verbinding die nog niet gejoind is", () => {
    const world = new World();
    expect(
      handleMessage(world, "a", { type: "input", up: true, down: false, left: false, right: false }),
    ).toBeNull();
    expect(handleMessage(world, "a", { type: "setElement", element: "ijs" })).toBeNull();
    expect(world.snapshot()).toEqual([]);
  });

  it("verwerkt input en element wisselen", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Jan" });
    const before = world.snapshot()[0];
    handleMessage(world, "a", { type: "setElement", element: "water" });
    handleMessage(world, "a", { type: "input", up: false, down: false, left: false, right: true });
    world.tick(50);
    const after = world.snapshot()[0];
    expect(after.element).toBe("water");
    expect(after.x).not.toBe(before.x);
  });
});

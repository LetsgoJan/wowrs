import { describe, it, expect } from "vitest";
import { INTERIORS } from "./maps";
import { parseClientMessage } from "./protocol";
import { townPlace } from "./mapPlayers";

describe("players on the world map", () => {
  it("are at their place in the town, at the door of the house they are in, and not on it in Frelyord", () => {
    expect(townPlace("town", 1234, 5678)).toEqual({ x: 1234, y: 5678 });
    expect(townPlace("kitchen", 50, 50)).toEqual({ x: INTERIORS.kitchen.outside.x, y: INTERIORS.kitchen.outside.y });
    expect(townPlace("frelyord", 1234, 5678)).toBeNull();
  });

  it("are asked for with a message without anything else", () => {
    expect(parseClientMessage(JSON.stringify({ type: "mapPlayers", extra: 1 }))).toEqual({ type: "mapPlayers" });
  });
});

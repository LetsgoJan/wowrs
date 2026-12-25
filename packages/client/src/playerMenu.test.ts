import { describe, expect, it } from "vitest";
import { ARENA, type BallState } from "@prymoris/shared";
import { playerAt } from "./playerMenu";

const ball = (id: string, x: number, y = 0, isNpc = false) => ({ id, x, y, radius: 20, isNpc }) as BallState;

describe("the player that is clicked", () => {
  const balls = [ball("me", 0), ball("bob", 100), ball("carol", 130)];
  it("is the closest other player under the mouse", () => {
    expect(playerAt({ x: 90, y: 0 }, balls, "me", "frelyord")?.id).toBe("bob");
    expect(playerAt({ x: 118, y: 0 }, balls, "me", "frelyord")?.id).toBe("carol");
    expect(playerAt({ x: 0, y: 0 }, balls, "me", "frelyord")).toBeNull();
    expect(playerAt({ x: 75, y: 0 }, balls, "me", "frelyord")).toBeNull();
    expect(playerAt({ x: 75, y: 0 }, balls, "me", "frelyord", 10)?.id).toBe("bob");
  });

  it("is nobody where the click is an attack: on an NPC, or in the arena", () => {
    expect(playerAt({ x: 90, y: 0 }, [...balls, ball("goblin", 80, 0, true)], "me", "frelyord")).toBeNull();
    expect(playerAt(ARENA, [ball("bob", ARENA.x, ARENA.y)], "me", "town")).toBeNull();
  });
});

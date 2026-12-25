import { describe, it, expect } from "vitest";
import { flames, lifeDrops, poisonBubbles } from "./statusEffects";

const ball = { x: 100, y: 200, radius: 10 };
const times = [0, 130, 480, 999, 5000];

describe("status effects", () => {
  it("flames stay close to the burning ball and move", () => {
    for (const t of times) {
      for (const f of flames(ball, t)) {
        expect(Math.hypot(f.x - ball.x, f.y - ball.y)).toBeLessThan(ball.radius + 16);
        expect(f.size).toBeGreaterThan(0);
      }
    }
    expect(flames(ball, 0)).not.toEqual(flames(ball, 100));
  });

  it("more stacks of poison give more bubbles", () => {
    const counts = [0, 1, 3, 5].map((stacks) => poisonBubbles(ball, stacks, 0).length);
    expect(counts).toEqual([0, 2, 6, 10]);
    for (const t of times) for (const b of poisonBubbles(ball, 5, t)) expect(b.alpha >= 0 && b.alpha <= 1).toBe(true);
  });

  it("stolen life flows from the player to the NPC", () => {
    const npc = { x: 200, y: 200, radius: 12 };
    const [now] = lifeDrops(ball, npc, 0);
    const [later] = lifeDrops(ball, npc, 200);
    expect(now.x).toBeCloseTo(ball.x);
    expect(later.x).toBeGreaterThan(now.x);
    for (const t of times) for (const d of lifeDrops(ball, npc, t)) expect(d.x >= ball.x && d.x <= npc.x).toBe(true);
  });
});

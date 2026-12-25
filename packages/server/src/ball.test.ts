import { describe, expect, it } from "vitest";
import { DEFAULT_PLAYER_STATS, emptyStyleXp, xpForLevel } from "@prymoris/shared";
import { addXp, createBall, levelsOf, setStyleXp, totalLevelOf, updatePlayerStats } from "./ball";

function player() {
  const ball = createBall("a", "Alice", 0, 0, "fire", false, DEFAULT_PLAYER_STATS);
  updatePlayerStats(ball);
  return ball;
}

describe("a player's levels in the three combat styles", () => {
  it("XP goes to the element in the active combat style", () => {
    const ball = player();
    ball.style = "ranged";
    addXp(ball, "fire", 100);
    expect([ball.styleXp!.ranged.fire, ball.styleXp!.melee.fire, ball.elementXp.fire]).toEqual([100, 0, 100]);
  });

  it("the element level is the best style; the total level counts all 21; attack and health follow", () => {
    const ball = player();
    const xp = emptyStyleXp();
    xp.ranged.fire = xpForLevel(40);
    xp.magic.fire = xpForLevel(20);
    xp.melee.fire = xpForLevel(10);
    setStyleXp(ball, xp);
    ball.style = "ranged";
    updatePlayerStats(ball);
    expect([levelsOf(ball).fire, totalLevelOf(ball)]).toEqual([40, 18 + 70]);
    expect(ball.attack).toBeCloseTo(39); // 9 + 0.6 x 40 + 0.2 x 20 + 0.2 x 10
    expect(ball.maxHealth).toBe(65 + Math.floor((5 * 88) / 3));
  });

  it("NPCs get no XP", () => {
    const npc = createBall("n", "Goblin", 0, 0, "earth", true, DEFAULT_PLAYER_STATS);
    addXp(npc, "earth", 100);
    expect(npc.elementXp.earth).toBe(0);
  });
});

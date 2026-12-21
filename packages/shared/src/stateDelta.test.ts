import { describe, it, expect } from "vitest";
import { StateReceiver, ballChange, changedBall } from "./stateDelta";
import type { BallState } from "./protocol";
import { DEFAULT_PLAYER_STATS, cloneStats, elementLevels } from "./stats";
import { NO_WORK } from "./jobs";

function ball(id: string, more: Partial<BallState> = {}): BallState {
  const stats = cloneStats(DEFAULT_PLAYER_STATS);
  return {
    ...stats, id, name: id, x: 1, y: 2, radius: 10, element: "fire", style: "melee", isNpc: false, health: 100, inCombat: false, friendly: false,
    elementLevels: elementLevels(stats.elementXp), totalLevel: 7, frozen: false, availableSpells: [], inputSeq: 0, vx: 0, vy: 0, speedFactor: 1, ...more,
  };
}

describe("ball changes", () => {
  it("have only the values that changed", () => {
    expect(ballChange(ball("a"), ball("a", { x: 5, availableSpells: ["ice"] }))).toEqual({ id: "a", x: 5, availableSpells: ["ice"] });
  });

  it("are null when nothing changed, also when its lists and objects are copies", () => {
    expect(ballChange(ball("a"), ball("a", { shielded: undefined }))).toBeNull();
  });

  it("give the new ball back, also when a value comes or goes", () => {
    const plain = ball("a");
    const recalling = ball("a", { recall: 0.5 });
    for (const [from, to] of [[plain, recalling], [recalling, plain]]) {
      const change = JSON.parse(JSON.stringify(ballChange(from, to)));
      expect(changedBall(from, change)).toEqual(to);
    }
  });
});

describe("StateReceiver", () => {
  const message = { type: "state" as const, mapId: "town" as const, time: 50, shots: [], hits: [] };

  it("keeps the work objects, replaces one that changed and forgets the ones that went", () => {
    const receiver = new StateReceiver();
    const first = receiver.receive({ ...message, work: { bubbles: [{ id: 1, x: 5, y: 5 }], stumps: [{ x: 1, y: 2 }], rocks: [{ x: 3, y: 4, crack: 0 }] } });
    expect(first.work).toEqual({ bubbles: [{ id: 1, x: 5, y: 5 }], stumps: [{ x: 1, y: 2 }], rocks: [{ x: 3, y: 4, crack: 0 }] });
    const second = receiver.receive({ ...message, work: { rocks: [{ x: 3, y: 4, crack: null }], gone: ["b1", "s1,2"] } });
    expect(second.work).toEqual({ bubbles: [], stumps: [], rocks: [{ x: 3, y: 4, crack: null }] });
    expect(first.work.rocks[0].crack).toBe(0); // earlier states do not change
    expect(receiver.receive(message).work).toBe(second.work); // nothing changed: the same object
  });

  it("fills in what is left out, and forgets what is gone", () => {
    const receiver = new StateReceiver();
    const work = { ...NO_WORK, stumps: [{ x: 1, y: 1 }] };
    const first = receiver.receive({ ...message, balls: [ball("a"), ball("n", { isNpc: true })], work });
    expect(first.balls.map((b) => b.id)).toEqual(["n", "a"]); // players last
    const second = receiver.receive({ ...message, balls: [], changed: [{ id: "a", x: 9 }] });
    expect(second.balls).toEqual([ball("n", { isNpc: true }), ball("a", { x: 9 })]);
    expect(second.work).toEqual(work);
    expect(first.balls[1].x).toBe(1); // earlier states do not change
    expect(receiver.receive({ ...message, balls: [], gone: ["n"] }).balls.map((b) => b.id)).toEqual(["a"]);
  });
});

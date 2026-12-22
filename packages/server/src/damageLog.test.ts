import { describe, expect, it } from "vitest";
import { DamageLog } from "./damageLog";

const ball = { id: "a", x: 1, y: 2 };
const alive = () => true;

describe("DamageLog", () => {
  it("tells every hit right away, once", () => {
    const log = new DamageLog();
    log.add(ball, 10, false, 50);
    log.add(ball, 4, false, 50);
    expect(log.take()).toEqual([
      { ...ball, amount: 10, at: 50 },
      { ...ball, amount: 4, at: 50 },
    ]);
    expect(log.take()).toEqual([]);
  });

  it("adds damage over time up, and tells it every second", () => {
    const log = new DamageLog();
    for (let at = 50; at <= 2000; at += 50) {
      log.add(ball, 0.25, true, at);
      log.tick(at, 50, alive);
    }
    expect(log.take()).toEqual([
      { ...ball, amount: 5, at: 1000 },
      { ...ball, amount: 5, at: 2000 },
    ]);
  });

  it("tells it with the next hit, when it stops, and when the ball dies", () => {
    const log = new DamageLog();
    log.add(ball, 2, true, 50);
    log.tick(50, 50, alive);
    log.add(ball, 11, false, 100);
    log.tick(100, 50, alive);
    expect(log.take()).toEqual([{ ...ball, amount: 13, at: 100 }]);
    log.add(ball, 2, true, 150);
    log.tick(150, 50, alive);
    expect(log.take()).toEqual([]);
    log.tick(200, 50, alive);
    expect(log.take()).toEqual([{ ...ball, amount: 2, at: 200 }]);
    log.add(ball, 3, true, 250);
    log.tick(250, 50, () => false);
    expect(log.take()).toEqual([{ ...ball, amount: 3, at: 250 }]);
  });
});

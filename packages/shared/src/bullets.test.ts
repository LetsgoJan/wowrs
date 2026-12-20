import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  BULLET_LIFETIME_MS,
  BULLET_RADIUS,
  BULLET_RANGE,
  BULLET_SPEED,
  bulletFlying,
  bulletHitTime,
  bulletPosition,
  type BulletShot,
} from "./index";

const shot: BulletShot = { id: 1, x: 100, y: 100, dx: 1, dy: 0, firedAt: 1000 };

describe("fire bullets", () => {
  it("fly in a straight line at BULLET_SPEED", () => {
    expect(bulletPosition(shot, 1000)).toEqual({ x: 100, y: 100 });
    expect(bulletPosition(shot, 1500)).toEqual({ x: 100 + BULLET_SPEED / 2, y: 100 });
  });

  it("fly until they have travelled BULLET_RANGE", () => {
    expect(BULLET_LIFETIME_MS).toBe((BULLET_RANGE / BULLET_SPEED) * 1000);
    expect(bulletFlying(shot, 999)).toBe(false);
    expect(bulletFlying(shot, 1000 + BULLET_LIFETIME_MS)).toBe(true);
    expect(bulletFlying(shot, 1001 + BULLET_LIFETIME_MS)).toBe(false);
  });

  it("hit a ball when they first touch it, also between two ticks", () => {
    const touch = BALL_RADIUS + BULLET_RADIUS;
    // A ball 200 ahead: touched after 200 - touch units.
    const expected = 1000 + ((200 - touch) / BULLET_SPEED) * 1000;
    expect(bulletHitTime(shot, 1000, 2000, 300, 100)).toBeCloseTo(expected);
    // Passing by at a distance of touch - 1: still a hit; touch + 1: a miss.
    expect(bulletHitTime(shot, 1000, 2000, 300, 100 + touch - 1)).not.toBeNull();
    expect(bulletHitTime(shot, 1000, 2000, 300, 100 + touch + 1)).toBeNull();
  });

  it("do not hit outside the interval, behind them, or after their range", () => {
    expect(bulletHitTime(shot, 1000, 1100, 300, 100)).toBeNull(); // not there yet
    expect(bulletHitTime(shot, 1000, 2000, 50, 100)).toBeNull(); // behind the spitter
    expect(bulletHitTime(shot, 1000, 5000, 100 + BULLET_RANGE + 50, 100)).toBeNull(); // too far
    expect(bulletHitTime(shot, 0, 999, 100, 100)).toBeNull(); // before it was fired
  });

  it("hit right away a ball they start inside of", () => {
    expect(bulletHitTime(shot, 1200, 1300, bulletPosition(shot, 1200).x + 3, 100)).toBe(1200);
  });
});

import { describe, it, expect } from "vitest";
import { PlaybackClock } from "./playbackClock";

describe("PlaybackClock", () => {
  it("knows nothing before the first message", () => {
    expect(new PlaybackClock(0).time(100)).toBeNull();
  });

  it("stays behind the latest message by the extra delay when everything arrives evenly", () => {
    const clock = new PlaybackClock(75);
    for (let t = 0; t <= 1000; t += 50) clock.receive(t, t + 9000);
    expect(clock.time(10_000)).toBe(925);
  });

  it("falls back for late messages, but never stops or runs back", () => {
    const clock = new PlaybackClock(0);
    clock.receive(0, 0);
    let before = clock.time(0)!;
    clock.receive(50, 150); // 100 ms late
    for (let at = 10; at <= 1500; at += 10) {
      const time = clock.time(at)!;
      expect(time - before).toBeGreaterThanOrEqual(8);
      expect(time - before).toBeLessThanOrEqual(12);
      before = time;
    }
    expect(before).toBeCloseTo(1400); // 100 ms behind now
  });

  it("catches up once the late messages are a while ago", () => {
    const clock = new PlaybackClock(0);
    clock.receive(0, 100);
    for (let t = 50; t <= 5000; t += 50) {
      clock.receive(t, t);
      clock.time(t);
    }
    expect(clock.time(5000)).toBe(5000);
  });

  it("does not wait for one that is extremely late", () => {
    const clock = new PlaybackClock(0);
    clock.receive(0, 0);
    clock.time(0);
    clock.receive(50, 1050);
    for (let at = 1050; at < 3000; at += 10) clock.time(at);
    expect(clock.time(3000)).toBeCloseTo(2800); // 200 behind, not 1000
  });

  it("jumps when the sender stood still for long", () => {
    const clock = new PlaybackClock(0);
    for (let t = 0; t <= 500; t += 50) clock.receive(t, t);
    clock.time(500);
    for (let t = 550; t <= 3500; t += 50) clock.receive(t, t + 5000);
    expect(clock.time(8500)).toBe(3500);
  });
});

import { describe, expect, it } from "vitest";
import { REPEAT_XP_MS } from "@prymoris/shared";
import { RepeatXp, repeatXpNotice } from "./repeatXp";

function clock() {
  const c = { ms: 0, now: () => c.ms };
  return c;
}

describe("RepeatXp", () => {
  it("remembers a spawn per player for REPEAT_XP_MS, with why", () => {
    const c = clock();
    const r = new RepeatXp(c.now);
    r.mark("Alice", "frelyord:10,20", "killed");
    expect(r.check("Alice", "frelyord:10,20")).toEqual({ reason: "killed", msLeft: REPEAT_XP_MS });
    expect(r.check("Alice", "frelyord:10,21")).toBeNull();
    expect(r.check("Bob", "frelyord:10,20")).toBeNull();
    c.ms = REPEAT_XP_MS - 1;
    expect(r.check("Alice", "frelyord:10,20")?.msLeft).toBe(1);
    c.ms = REPEAT_XP_MS;
    expect(r.check("Alice", "frelyord:10,20")).toBeNull();
  });

  it("a new kill or reset starts the time over, with the new reason", () => {
    const c = clock();
    const r = new RepeatXp(c.now);
    r.mark("Alice", "s", "killed");
    c.ms = REPEAT_XP_MS - 60_000;
    r.mark("Alice", "s", "reset");
    c.ms = 2 * (REPEAT_XP_MS - 60_000);
    expect(r.check("Alice", "s")).toEqual({ reason: "reset", msLeft: 60_000 });
  });

  it("clear: the player gets full XP everywhere again, others do not", () => {
    const r = new RepeatXp(clock().now);
    for (const spawn of ["frelyord:1,1", "town:2,2"]) for (const name of ["Alice", "Bob"]) r.mark(name, spawn, "killed");
    r.clear("Alice");
    expect(["frelyord:1,1", "town:2,2"].map((s) => r.check("Alice", s))).toEqual([null, null]);
    expect(r.check("Bob", "town:2,2")).not.toBeNull();
  });

  it("forgets what has run out, so memory does not keep growing", () => {
    const c = clock();
    const r = new RepeatXp(c.now);
    r.mark("Alice", "s", "killed");
    c.ms = 2 * REPEAT_XP_MS;
    r.mark("Bob", "s", "killed");
    expect(r.size).toBe(1);
  });
});

describe("the repeat XP notice", () => {
  it("says why, and how many minutes are left (rounded up)", () => {
    expect(repeatXpNotice("Goblin", { reason: "killed", msLeft: 2 * 60_000 + 1 })).toBe(
      "You killed this Goblin recently: you get only 50% XP from it for 3 more minutes.",
    );
    expect(repeatXpNotice("Wolf", { reason: "reset", msLeft: 30_000 })).toBe(
      "This Wolf reset after a fight with you recently: you get only 50% XP from it for 1 more minute.",
    );
  });
});

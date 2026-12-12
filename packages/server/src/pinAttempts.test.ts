import { describe, it, expect } from "vitest";
import { MAX_WRONG_PINS, PIN_ATTEMPT_WINDOW_MS } from "@wowrs/shared";
import { PinAttempts } from "./pinAttempts";

describe("PIN attempts", () => {
  it("allows 10 checks per name in 5 minutes", () => {
    expect(MAX_WRONG_PINS).toBe(10);
    expect(PIN_ATTEMPT_WINDOW_MS).toBe(300_000);
    const attempts = new PinAttempts();
    for (let i = 0; i < 10; i++) expect(attempts.start("Alice", i * 1000)).toBe(i * 1000);
    expect(attempts.start("Alice", 10_000)).toBe(false);
    expect(attempts.start("Bob", 10_000)).toBe(10_000);
  });

  it("allows a new check once the oldest is more than 5 minutes ago", () => {
    const attempts = new PinAttempts();
    for (let i = 0; i < 10; i++) attempts.start("Alice", i * 1000);
    expect(attempts.start("Alice", PIN_ATTEMPT_WINDOW_MS)).toBe(false);
    expect(attempts.start("Alice", PIN_ATTEMPT_WINDOW_MS + 1)).toBe(PIN_ATTEMPT_WINDOW_MS + 1);
    expect(attempts.start("Alice", PIN_ATTEMPT_WINDOW_MS + 2)).toBe(false);
  });

  it("refused checks do not count", () => {
    const attempts = new PinAttempts();
    for (let i = 0; i < 10; i++) attempts.start("Alice", 0);
    for (let i = 0; i < 50; i++) attempts.start("Alice", 1000);
    expect(attempts.start("Alice", PIN_ATTEMPT_WINDOW_MS + 1)).not.toBe(false);
  });

  it("a right PIN does not count", () => {
    const attempts = new PinAttempts();
    for (let i = 0; i < 20; i++) {
      const t = attempts.start("Alice", i);
      expect(t).not.toBe(false);
      attempts.forget("Alice", t as number);
    }
  });
});

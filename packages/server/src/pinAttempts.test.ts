import { describe, it, expect } from "vitest";
import { MAX_WRONG_PINS, PIN_ATTEMPT_WINDOW_MS } from "@prymoris/shared";
import { PinAttempts } from "./pinAttempts";

describe("PIN attempts", () => {
  it("allows 10 checks per IP address in 5 minutes", () => {
    expect(MAX_WRONG_PINS).toBe(10);
    expect(PIN_ATTEMPT_WINDOW_MS).toBe(300_000);
    const attempts = new PinAttempts();
    for (let i = 0; i < 10; i++) expect(attempts.start("203.0.113.1", i * 1000)).toBe(i * 1000);
    expect(attempts.start("203.0.113.1", 10_000)).toBe(false);
    expect(attempts.start("203.0.113.2", 10_000)).toBe(10_000);
  });

  it("allows a new check once the oldest is more than 5 minutes ago", () => {
    const attempts = new PinAttempts();
    for (let i = 0; i < 10; i++) attempts.start("203.0.113.1", i * 1000);
    expect(attempts.start("203.0.113.1", PIN_ATTEMPT_WINDOW_MS)).toBe(false);
    expect(attempts.start("203.0.113.1", PIN_ATTEMPT_WINDOW_MS + 1)).toBe(PIN_ATTEMPT_WINDOW_MS + 1);
    expect(attempts.start("203.0.113.1", PIN_ATTEMPT_WINDOW_MS + 2)).toBe(false);
  });

  it("refused checks do not count", () => {
    const attempts = new PinAttempts();
    for (let i = 0; i < 10; i++) attempts.start("203.0.113.1", 0);
    for (let i = 0; i < 50; i++) attempts.start("203.0.113.1", 1000);
    expect(attempts.start("203.0.113.1", PIN_ATTEMPT_WINDOW_MS + 1)).not.toBe(false);
  });

  it("a right PIN does not count", () => {
    const attempts = new PinAttempts();
    for (let i = 0; i < 20; i++) {
      const t = attempts.start("203.0.113.1", i);
      expect(t).not.toBe(false);
      attempts.forget("203.0.113.1", t as number);
    }
  });

  it("forgets addresses without recent checks", () => {
    const attempts = new PinAttempts();
    attempts.start("203.0.113.1", PIN_ATTEMPT_WINDOW_MS);
    attempts.start("203.0.113.2", PIN_ATTEMPT_WINDOW_MS);
    expect(attempts.size).toBe(2);
    attempts.start("203.0.113.3", 3 * PIN_ATTEMPT_WINDOW_MS);
    expect(attempts.size).toBe(1);
  });
});

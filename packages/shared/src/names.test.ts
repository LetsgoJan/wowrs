import { describe, it, expect } from "vitest";
import {
  isGuestName,
  validateName,
  MAX_NAME_LENGTH,
} from "./index";

describe("names", () => {
  it("accepts a valid name and trims whitespace", () => {
    expect(validateName("  Alice  ", [])).toEqual({ ok: true, name: "Alice" });
  });

  it("rejects an empty name", () => {
    expect(validateName("   ", [])).toEqual({ ok: false, error: "empty" });
  });

  it("rejects a name that is too long", () => {
    expect(validateName("a".repeat(MAX_NAME_LENGTH), []).ok).toBe(true);
    expect(validateName("a".repeat(MAX_NAME_LENGTH + 1), [])).toEqual({ ok: false, error: "too-long" });
  });

  it("rejects a duplicate name", () => {
    expect(validateName("Alice", ["Bob", "Alice"])).toEqual({ ok: false, error: "taken" });
    expect(validateName(" Alice ", ["Alice"])).toEqual({ ok: false, error: "taken" });
  });

  it("rejects NPC names, in any capitalization", () => {
    for (const name of ["Goblin", "goblin", "GOBLIN", " Goblin ", "Frog", "ENT", "Wizard", "wizard", "Banker", "Shopkeeper", "captain"]) {
      expect(validateName(name, [])).toEqual({ ok: false, error: "forbidden" });
    }
    expect(validateName("Goblin2", []).ok).toBe(true);
  });

  it("lets a character that exists already keep the name of an NPC", () => {
    expect(validateName("Banker", [], true)).toEqual({ ok: true, name: "Banker" });
    expect(validateName("Banker", ["Banker"], true)).toEqual({ ok: false, error: "taken" });
  });

  it("knows the names of guests", () => {
    expect(["Guest 4821", "guest 1", "GUEST12"].map(isGuestName)).toEqual([true, true, true]);
    expect(["Guest", "Guesty 5", "My guest 5", "Guest 5x"].map(isGuestName)).toEqual([false, false, false, false]);
  });

  it("is case-sensitive for duplicate names", () => {
    expect(validateName("alice", ["Alice"]).ok).toBe(true);
  });
});

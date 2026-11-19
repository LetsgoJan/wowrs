import { describe, it, expect } from "vitest";
import {
  ELEMENTS,
  ELEMENT_COLORS,
  elementForKey,
  validateName,
  parseClientMessage,
  MAX_NAME_LENGTH,
  DEFAULT_PLAYER_STATS,
  NPC_TYPES,
  cloneStats,
  regenPerSecond,
  totalLevel,
} from "./index";

describe("elementen", () => {
  it("heeft 7 elementen, elk met een kleur", () => {
    expect(ELEMENTS).toHaveLength(7);
    for (const e of ELEMENTS) expect(ELEMENT_COLORS[e]).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("koppelt toetsen 1 t/m 7 aan de elementen", () => {
    expect(elementForKey("1")).toBe("vuur");
    expect(elementForKey("7")).toBe("stoom");
    expect(elementForKey("0")).toBeNull();
    expect(elementForKey("8")).toBeNull();
    expect(elementForKey("w")).toBeNull();
  });
});

describe("namen", () => {
  it("accepteert een geldige naam en trimt spaties", () => {
    expect(validateName("  Jan  ", [])).toEqual({ ok: true, name: "Jan" });
  });

  it("weigert een lege naam", () => {
    expect(validateName("   ", [])).toEqual({ ok: false, error: "leeg" });
  });

  it("weigert een te lange naam", () => {
    expect(validateName("a".repeat(MAX_NAME_LENGTH), []).ok).toBe(true);
    expect(validateName("a".repeat(MAX_NAME_LENGTH + 1), [])).toEqual({ ok: false, error: "te-lang" });
  });

  it("weigert een dubbele naam", () => {
    expect(validateName("Jan", ["Piet", "Jan"])).toEqual({ ok: false, error: "bestaat-al" });
    expect(validateName(" Jan ", ["Jan"])).toEqual({ ok: false, error: "bestaat-al" });
  });

  it("weigert NPC-namen, ook met andere hoofdletters", () => {
    for (const name of ["Goblin", "goblin", "GOBLIN", " Goblin "]) {
      expect(validateName(name, [])).toEqual({ ok: false, error: "verboden" });
    }
    expect(validateName("Goblin2", []).ok).toBe(true);
  });

  it("is hoofdlettergevoelig bij dubbele namen", () => {
    expect(validateName("jan", ["Jan"]).ok).toBe(true);
  });
});

describe("parseClientMessage", () => {
  it("parset geldige berichten", () => {
    expect(parseClientMessage('{"type":"join","name":"Jan"}')).toEqual({ type: "join", name: "Jan" });
    expect(
      parseClientMessage('{"type":"input","up":true,"down":false,"left":false,"right":true}'),
    ).toEqual({ type: "input", up: true, down: false, left: false, right: true });
    expect(parseClientMessage('{"type":"setElement","element":"ijs"}')).toEqual({
      type: "setElement",
      element: "ijs",
    });
  });

  it("parset debugDamage", () => {
    expect(parseClientMessage('{"type":"debugDamage"}')).toEqual({ type: "debugDamage" });
  });

  it("weigert ongeldige berichten", () => {
    expect(parseClientMessage("geen json")).toBeNull();
    expect(parseClientMessage("null")).toBeNull();
    expect(parseClientMessage('{"type":"onbekend"}')).toBeNull();
    expect(parseClientMessage('{"type":"join","name":5}')).toBeNull();
    expect(parseClientMessage('{"type":"input","up":true}')).toBeNull();
    expect(parseClientMessage('{"type":"setElement","element":"lucht"}')).toBeNull();
  });

  it("neemt geen extra velden over", () => {
    expect(parseClientMessage('{"type":"join","name":"Jan","x":5}')).toEqual({ type: "join", name: "Jan" });
  });
});

describe("stats", () => {
  it("geeft spelers standaard 100 max health, 5% regen, 0 armour, 10 attack en elk element level 1", () => {
    expect(DEFAULT_PLAYER_STATS).toEqual({
      maxHealth: 100,
      regenPercent: 5,
      armour: 0,
      attack: 10,
      elementLevels: { vuur: 1, lava: 1, aarde: 1, natuur: 1, ijs: 1, water: 1, stoom: 1 },
    });
  });

  it("total level is de som van alle element levels", () => {
    expect(totalLevel(DEFAULT_PLAYER_STATS.elementLevels)).toBe(7);
    expect(totalLevel({ vuur: 3, lava: 0, aarde: 2, natuur: 0, ijs: 0, water: 5, stoom: 1 })).toBe(11);
  });

  it("berekent health regen in HP per seconde", () => {
    expect(regenPerSecond({ maxHealth: 100, regenPercent: 5 })).toBe(5);
    expect(regenPerSecond({ maxHealth: 50, regenPercent: 5 })).toBe(2.5);
  });

  it("kopieert stats zonder gedeelde objecten", () => {
    const copy = cloneStats(DEFAULT_PLAYER_STATS);
    copy.elementLevels.vuur = 99;
    expect(DEFAULT_PLAYER_STATS.elementLevels.vuur).toBe(1);
  });

  it("Goblin: 50 max health, 5% regen, 0 armour, 5 attack, alleen aarde level 1", () => {
    const goblin = NPC_TYPES.find((t) => t.name === "Goblin")!;
    expect(goblin.element).toBe("aarde");
    expect(goblin.stats).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5 });
    expect(goblin.stats.elementLevels.aarde).toBe(1);
    expect(totalLevel(goblin.stats.elementLevels)).toBe(1);
  });
});

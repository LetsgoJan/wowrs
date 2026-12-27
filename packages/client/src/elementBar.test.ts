import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { touchMode } from "./touchMode";
import { ELEMENTS } from "@prymoris/shared";
import { ELEMENT_BAR_RADIUS, RECALL_RADIUS, SPELL_PARTS, STYLE_RADIUS, XP_BAR_HEIGHT, elementBarLayout, matchupPercent, matchupText, recallSpellPosition, spellAt, spellButtonsLeft, spellLocked, styleButtonAt, styleButtonPositions } from "./elementBar";

describe("the recall spell", () => {
  it("is small, right of the last elemental spell without touching it", () => {
    const last = elementBarLayout(1600, 900)[6];
    const recall = recallSpellPosition(1600, 900);
    expect(recall.y).toBe(last.y);
    expect(recall.x - RECALL_RADIUS).toBeGreaterThan(last.x + ELEMENT_BAR_RADIUS);
    expect(RECALL_RADIUS).toBeLessThan(ELEMENT_BAR_RADIUS / 2);
  });
});

describe("the spell under the mouse", () => {
  it("is the ball the mouse is on: an elemental spell or the recall", () => {
    for (const s of elementBarLayout(1600, 900)) {
      expect(spellAt(1600, 900, s.x, s.y)).toBe(s.element);
      expect(spellAt(1600, 900, s.x - ELEMENT_BAR_RADIUS + 1, s.y)).toBe(s.element);
    }
    const recall = recallSpellPosition(1600, 900);
    expect(spellAt(1600, 900, recall.x, recall.y)).toBe("recall");
  });

  it("is null between the balls, next to their round edge and elsewhere on the screen", () => {
    const [first, second] = elementBarLayout(1600, 900);
    expect(spellAt(1600, 900, (first.x + second.x) / 2, first.y)).toBeNull();
    expect(spellAt(1600, 900, first.x + ELEMENT_BAR_RADIUS - 2, first.y - ELEMENT_BAR_RADIUS + 2)).toBeNull();
    expect(spellAt(1600, 900, 800, 300)).toBeNull();
  });
});

describe("elementBarLayout", () => {
  const slots = elementBarLayout(1600, 900);

  it("has the 7 elements in the circle of +50% damage, from earth on", () => {
    const order = slots.map((s) => s.element);
    expect(order).toEqual(["earth", "air", "lava", "nature", "water", "fire", "ice"]);
    order.forEach((e, i) => expect(matchupPercent(e, order[(i + 1) % order.length])).toBe(50));
  });

  it("is horizontally centered", () => {
    const middle = (slots[0].x + slots[6].x) / 2;
    expect(middle).toBeCloseTo(800);
  });

  it("is at the bottom, inside the screen, without overlap", () => {
    for (const s of slots) {
      expect(s.y).toBe(slots[0].y);
      expect(s.y + ELEMENT_BAR_RADIUS).toBeLessThan(900);
      expect(s.y).toBeGreaterThan(900 - 2 * ELEMENT_BAR_RADIUS - 40);
    }
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].x - slots[i - 1].x).toBeGreaterThan(2 * ELEMENT_BAR_RADIUS);
    }
  });

  it("has room for the level and XP bar below each ball, inside the screen", () => {
    for (const s of slots) {
      expect(s.levelY).toBeGreaterThan(s.y + ELEMENT_BAR_RADIUS);
      expect(s.xpBarY).toBeGreaterThan(s.levelY);
      expect(s.xpBarY + XP_BAR_HEIGHT).toBeLessThan(900);
    }
  });
});

describe("spell parts", () => {
  it("fit inside the ball: the symbol on top, then the lock, then the key number", () => {
    const { symbol, lock, key } = SPELL_PARTS;
    expect(Math.abs(symbol.dy) + symbol.radius).toBeLessThan(ELEMENT_BAR_RADIUS);
    expect(symbol.dy + symbol.radius).toBeLessThan(lock.dy - lock.height / 2 + 2 - lock.shackle);
    expect(lock.dy - lock.height / 2 + 2 + lock.height).toBeLessThan(key.dy - key.size / 2);
    expect(Math.hypot(key.size / 2, key.dy + key.size / 2)).toBeLessThan(ELEMENT_BAR_RADIUS);
  });
});

describe("the matchup in a spell", () => {
  it("is the bonus on your damage, or below 0 the bonus of the other element against you", () => {
    expect(matchupPercent("fire", "ice")).toBe(50);
    expect(matchupPercent("fire", "earth")).toBe(25);
    expect(matchupPercent("fire", "water")).toBe(-50);
    expect(matchupPercent("fire", "lava")).toBe(-25);
    expect(matchupPercent("fire", "fire")).toBe(0);
  });

  it("is there for every other element, and the opposite seen from the other side", () => {
    for (const a of ELEMENTS) for (const b of ELEMENTS) if (a !== b) expect([a, b, Math.abs(matchupPercent(a, b)) >= 25, matchupPercent(a, b) + matchupPercent(b, a)]).toEqual([a, b, true, 0]);
  });

  it("is written with its sign", () => {
    expect([matchupText(50), matchupText(-25)]).toEqual(["+50%", "+25%"]);
  });

  it("fits inside the ball, right of the lock and the key number and halfway between them", () => {
    const { matchup, lock, key } = SPELL_PARTS;
    expect(Math.hypot(matchup.dx + matchup.width / 2, matchup.dy + matchup.size / 2)).toBeLessThan(ELEMENT_BAR_RADIUS);
    expect(matchup.dx - matchup.width / 2).toBeGreaterThan(Math.max(lock.width / 2, key.size / 3));
    expect(matchup.dy).toBe((lock.dy + key.dy) / 2);
  });
});

describe("spellLocked", () => {
  it("is true for spells the player cannot switch to", () => {
    expect(spellLocked("fire", ["water"])).toBe(true);
    expect(spellLocked("water", ["water"])).toBe(false);
    expect(spellLocked("fire", [])).toBe(true);
  });

  it("is false without a player", () => {
    expect(spellLocked("fire", null)).toBe(false);
  });
});

describe("the buttons of the combat styles", () => {
  it("are a column left of the elemental spells, melee, ranged and magic from top to bottom, and a click finds them", () => {
    const buttons = styleButtonPositions(1600, 900);
    const first = elementBarLayout(1600, 900)[0];
    expect(buttons.map((b) => b.style)).toEqual(["melee", "ranged", "magic"]);
    for (const b of buttons) {
      expect(b.x).toBe(buttons[0].x);
      expect(b.x + STYLE_RADIUS).toBeLessThan(first.x - ELEMENT_BAR_RADIUS);
      expect(b.y + STYLE_RADIUS).toBeLessThan(900);
    }
    expect(buttons[1].y).toBe(first.y); // ranged is exactly next to the spells
    expect(buttons[1].y - buttons[0].y).toBeGreaterThan(2 * STYLE_RADIUS);
    expect(buttons[2].y - buttons[1].y).toBeGreaterThan(2 * STYLE_RADIUS);
    expect(spellButtonsLeft(1600)).toBeLessThan(buttons[0].x - STYLE_RADIUS);
    for (const b of buttons) expect(styleButtonAt(1600, 900, b.x, b.y)).toBe(b.style);
    expect(styleButtonAt(1600, 900, first.x, first.y)).toBeNull();
  });
});

describe("the bar on a touch screen", () => {
  beforeEach(() => void (touchMode.on = true));
  afterEach(() => void (touchMode.on = false));

  it("is one row without overlap, with room for a thumb on both sides of a small phone", () => {
    const [w, h] = [667, 330];
    const spells = elementBarLayout(w, h);
    const styles = styleButtonPositions(w, h);
    const recall = recallSpellPosition(w, h);
    const radius = (spells[1].x - spells[0].x) / 2;
    const row = [...styles.map((b) => ({ x: b.x, y: b.y, r: STYLE_RADIUS })), ...spells.map((s) => ({ x: s.x, y: s.y, r: radius })), { ...recall, r: RECALL_RADIUS }];
    expect(new Set(row.map((b) => b.y)).size).toBe(1);
    for (let i = 1; i < row.length; i++) expect(row[i].x - row[i].r).toBeGreaterThanOrEqual(row[i - 1].x + row[i - 1].r);
    expect(row[0].x - row[0].r).toBeGreaterThan(60);
    expect(row.at(-1)!.x + row.at(-1)!.r).toBeLessThan(w - 64);
  });

  it("is hit where it is drawn", () => {
    const [w, h] = [844, 390];
    for (const s of elementBarLayout(w, h)) expect(spellAt(w, h, s.x + 15, s.y)).toBe(s.element);
    for (const b of styleButtonPositions(w, h)) expect(styleButtonAt(w, h, b.x, b.y)).toBe(b.style);
  });
});

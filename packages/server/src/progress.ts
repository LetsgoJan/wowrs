import { ELEMENTS, isElement, type Element, type PerElement } from "@wowrs/shared";

/** What is saved of a character (see Characters and saving in docs/DESIGN.md). */
export interface SavedProgress {
  elementXp: PerElement;
  /** The elemental spells unlocked at altars (not the ones only available near the Wizard). */
  unlockedSpells: Element[];
  /** The active element. */
  element: Element;
  /** Where the character was; null: start on the player spawn (e.g. after dying). */
  position: { x: number; y: number } | null;
  /** Current health; null: start with full health (e.g. after dying). */
  health: number | null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Reads saved progress from JSON. Defensive: a field that is missing or invalid gets its
 * value for a fresh start (0 XP, no spells, the player spawn, full health); a missing or
 * invalid active element becomes `fallbackElement`.
 */
export function parseProgress(json: string, fallbackElement: Element): SavedProgress {
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
  } catch {
    // corrupt: start fresh
  }

  const xp = (typeof raw.elementXp === "object" && raw.elementXp !== null ? raw.elementXp : {}) as Record<string, unknown>;
  const elementXp = Object.fromEntries(
    ELEMENTS.map((e) => [e, isFiniteNumber(xp[e]) && xp[e] > 0 ? xp[e] : 0]),
  ) as PerElement;

  const unlockedSpells = Array.isArray(raw.unlockedSpells)
    ? ELEMENTS.filter((e) => (raw.unlockedSpells as unknown[]).includes(e))
    : [];

  const pos = raw.position as Record<string, unknown> | null | undefined;
  const position = pos && isFiniteNumber(pos.x) && isFiniteNumber(pos.y) ? { x: pos.x, y: pos.y } : null;

  return {
    elementXp,
    unlockedSpells,
    element: isElement(raw.element) ? raw.element : fallbackElement,
    position,
    health: isFiniteNumber(raw.health) && raw.health > 0 ? raw.health : null,
  };
}

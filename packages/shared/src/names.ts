import { MAX_NAME_LENGTH } from "./constants";
import { isNpcName } from "./npcs";

export type NameError = "empty" | "too-long" | "forbidden" | "taken";

export type NameResult = { ok: true; name: string } | { ok: false; error: NameError };

/** Is this a name like the game gives to guests ("Guest 4821")? Accounts cannot have one. */
export function isGuestName(name: string): boolean {
  return /^guest\s*\d+$/i.test(name.trim());
}

/**
 * Validates a name. Leading and trailing whitespace is removed.
 * NPC names are forbidden (case-insensitive), except for a character that exists already (`existing`):
 * it may be older than the NPC with its name.
 * `takenNames` are the names already in use (case-sensitive).
 */
export function validateName(raw: string, takenNames: Iterable<string>, existing = false): NameResult {
  const name = raw.trim();
  if (name.length === 0) return { ok: false, error: "empty" };
  if ([...name].length > MAX_NAME_LENGTH) return { ok: false, error: "too-long" };
  if (!existing && isNpcName(name)) return { ok: false, error: "forbidden" };
  for (const taken of takenNames) {
    if (taken === name) return { ok: false, error: "taken" };
  }
  return { ok: true, name };
}

export const NAME_ERROR_TEXT: Record<NameError, string> = {
  empty: "Please enter a name.",
  "too-long": `A name can be at most ${MAX_NAME_LENGTH} characters.`,
  forbidden: "This name is not allowed.",
  taken: "This name is already taken.",
};

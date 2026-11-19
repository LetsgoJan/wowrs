import { MAX_NAME_LENGTH } from "./constants";
import { isNpcName } from "./npcs";

export type NameError = "leeg" | "te-lang" | "verboden" | "bestaat-al";

export type NameResult = { ok: true; name: string } | { ok: false; error: NameError };

/**
 * Controleert een naam. Spaties aan begin en eind worden weggehaald.
 * NPC-namen zijn verboden (niet hoofdlettergevoelig).
 * `takenNames` zijn de namen die al in gebruik zijn (hoofdlettergevoelig).
 */
export function validateName(raw: string, takenNames: Iterable<string>): NameResult {
  const name = raw.trim();
  if (name.length === 0) return { ok: false, error: "leeg" };
  if ([...name].length > MAX_NAME_LENGTH) return { ok: false, error: "te-lang" };
  if (isNpcName(name)) return { ok: false, error: "verboden" };
  for (const taken of takenNames) {
    if (taken === name) return { ok: false, error: "bestaat-al" };
  }
  return { ok: true, name };
}

export const NAME_ERROR_TEXT: Record<NameError, string> = {
  leeg: "Vul een naam in.",
  "te-lang": `Een naam mag maximaal ${MAX_NAME_LENGTH} tekens hebben.`,
  verboden: "Deze naam is niet toegestaan.",
  "bestaat-al": "Deze naam is al in gebruik.",
};

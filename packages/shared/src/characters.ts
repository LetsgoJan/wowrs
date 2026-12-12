import { MAX_PIN_LENGTH, MIN_PIN_LENGTH } from "./constants";
import { NAME_ERROR_TEXT, type NameError } from "./names";

export type PinError = "pin-too-short" | "pin-too-long";

/**
 * Why a join was refused: a bad name, a bad PIN, the wrong PIN for an existing character, or too
 * many wrong PINs for that name lately.
 */
export type JoinError = NameError | PinError | "wrong-pin" | "too-many-attempts";

/**
 * Validates a PIN: MIN_PIN_LENGTH to MAX_PIN_LENGTH characters, any characters allowed.
 * The PIN is used exactly as typed (no trimming). Returns null when it is valid.
 */
export function validatePin(pin: string): PinError | null {
  const length = [...pin].length;
  if (length < MIN_PIN_LENGTH) return "pin-too-short";
  if (length > MAX_PIN_LENGTH) return "pin-too-long";
  return null;
}

export const JOIN_ERROR_TEXT: Record<JoinError, string> = {
  ...NAME_ERROR_TEXT,
  "pin-too-short": `A PIN must be at least ${MIN_PIN_LENGTH} characters.`,
  "pin-too-long": `A PIN can be at most ${MAX_PIN_LENGTH} characters.`,
  "wrong-pin": "Wrong PIN.",
  "too-many-attempts": "Too many wrong PINs. Try again later.",
};

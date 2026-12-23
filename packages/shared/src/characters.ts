import { MAX_PIN_LENGTH, MIN_PIN_LENGTH } from "./constants";
import { NAME_ERROR_TEXT, type NameError } from "./names";

export type PinError = "pin-too-short" | "pin-too-long";

/**
 * Why logging in, creating an account, playing as a guest or saving a guest was refused: a bad
 * name, a bad PIN, no account with that name, the wrong PIN, too many wrong PINs or new
 * characters lately, the character is in the game already, or it is an account of a developer (its name stays).
 */
export type JoinError = NameError | PinError | "no-account" | "wrong-pin" | "too-many-attempts" | "too-many-characters" | "playing" | "dev-name";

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
  "no-account": "There is no account with this name.",
  "wrong-pin": "Wrong PIN.",
  "too-many-attempts": "Too many wrong PINs. Try again later.",
  "too-many-characters": "Too many new characters. Try again later.",
  playing: "This character is already in the game.",
  "dev-name": "The account of a developer keeps its name.",
};

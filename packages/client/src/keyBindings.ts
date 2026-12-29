import { COMBAT_STYLES, ELEMENTS, type CombatStyle, type Element, type MoveInput } from "@prymoris/shared";

/**
 * Which key does what (see Controls in docs/DESIGN.md). The player chooses the keys in the settings and the browser
 * remembers them. A key is its place on the keyboard (`KeyboardEvent.code`), so it works with every keyboard layout.
 */

type MoveAction = keyof MoveInput;
export const DEBUG_ACTIONS = ["debugFast", "debugLevelUp", "debugLevelDown", "debugHeal", "debugDamage"] as const;
export type KeyAction = MoveAction | "action" | "drinkPotion" | "teleport" | "recall" | "trade" | "inventory" | "questLog" | "map" | "inspect" | "chat" | CombatStyle | Element | (typeof DEBUG_ACTIONS)[number];

export const DEFAULT_KEYS: Readonly<Record<KeyAction, string>> = {
  up: "KeyW",
  left: "KeyA",
  down: "KeyS",
  right: "KeyD",
  melee: "KeyZ",
  ranged: "KeyX",
  magic: "KeyC",
  // The spells in the order they have on the screen (SPELL_ORDER).
  earth: "Digit1",
  air: "Digit2",
  lava: "Digit3",
  nature: "Digit4",
  water: "Digit5",
  fire: "Digit6",
  ice: "Digit7",
  action: "KeyE",
  drinkPotion: "Space",
  teleport: "KeyT",
  recall: "KeyB",
  trade: "KeyG",
  inventory: "Tab",
  questLog: "KeyQ",
  map: "KeyM",
  inspect: "KeyI",
  chat: "Enter",
  debugFast: "KeyF",
  debugLevelUp: "Equal",
  debugLevelDown: "Minus",
  debugHeal: "KeyY",
  debugDamage: "KeyU",
};
export const KEY_ACTIONS = Object.keys(DEFAULT_KEYS) as KeyAction[];

/** The arrow keys always walk too. */
const ARROWS: Record<string, MoveAction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

export const isMove = (action: KeyAction): action is MoveAction => ["up", "down", "left", "right"].includes(action);
export const isElementAction = (action: KeyAction): action is Element => (ELEMENTS as readonly string[]).includes(action);
export const isStyleAction = (action: KeyAction): action is CombatStyle => (COMBAT_STYLES as readonly string[]).includes(action);

/** What the keys are called. Only these keys (with the letters and digits) can be chosen. */
const LABELS: Record<string, string> = {
  Space: "Space",
  Tab: "Tab",
  Enter: "Enter",
  Backspace: "Backspace",
  Insert: "Insert",
  Delete: "Delete",
  Home: "Home",
  End: "End",
  PageUp: "Page Up",
  PageDown: "Page Down",
  Equal: "+",
  Minus: "-",
  Backquote: "`",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  IntlBackslash: "<",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
};

/** The keys of the number pad are the same as those with the same sign on the rest of the keyboard. */
export function sameKey(code: string): string {
  if (code === "NumpadEnter") return "Enter";
  if (code === "NumpadAdd") return "Equal";
  if (code === "NumpadSubtract") return "Minus";
  return code.replace(/^Numpad(?=\d$)/, "Digit");
}

/** The name of a key, or null when it cannot be chosen (Escape, Shift, F5, the arrows, ...). */
export function keyLabel(code: string): string | null {
  return /^(?:Key([A-Z])|Digit(\d))$/.exec(code)?.slice(1).find(Boolean) ?? LABELS[code] ?? null;
}

const STORAGE_KEY = "prymoris-keys";
type KeyStorage = Pick<Storage, "getItem" | "setItem">;

export class KeyBindings {
  private codes: Record<KeyAction, string>;
  private storage: () => KeyStorage;
  private listeners: (() => void)[] = [];
  /** What the letters are called on the keyboard of this player, by code. */
  private layout: ReadonlyMap<string, string> = new Map();

  constructor(storage: () => KeyStorage) {
    this.storage = storage;
    let saved: unknown = null;
    try {
      saved = JSON.parse(storage().getItem(STORAGE_KEY) ?? "null");
    } catch {
      // not readable, or the browser blocks storage
    }
    this.codes = validKeys(saved);
  }

  code(action: KeyAction): string {
    return this.codes[action];
  }

  /** What this key does, or null. */
  actionFor(code: string): KeyAction | null {
    const key = sameKey(code);
    return ARROWS[key] ?? KEY_ACTIONS.find((a) => this.codes[a] === key) ?? null;
  }

  /** The name of the key of an action: "E". */
  label(action: KeyAction): string {
    const code = this.codes[action];
    return (code.startsWith("Key") && this.layout.get(code)?.toUpperCase()) || keyLabel(code)!;
  }

  /** Gives an action another key; the action that had it gets the old key. False: this key cannot be chosen. */
  bind(action: KeyAction, code: string): boolean {
    const key = sameKey(code);
    if (keyLabel(key) === null) return false;
    const other = KEY_ACTIONS.find((a) => this.codes[a] === key);
    if (other) this.codes[other] = this.codes[action];
    this.codes[action] = key;
    this.save();
    return true;
  }

  reset(): void {
    this.codes = { ...DEFAULT_KEYS };
    this.save();
  }

  /** The names of the letters on another keyboard layout (AZERTY, ...), if the browser tells. */
  setLayout(layout: ReadonlyMap<string, string>): void {
    this.layout = layout;
    this.changed();
  }

  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  /** Fills in the keys in a text: "Press {action} to talk" becomes "Press E to talk". */
  text(text: string): string {
    return text.replace(/\{(\w+)\}/g, (all, name: string) => (Object.hasOwn(DEFAULT_KEYS, name) ? this.label(name as KeyAction) : all));
  }

  private save(): void {
    const chosen = Object.fromEntries(KEY_ACTIONS.filter((a) => this.codes[a] !== DEFAULT_KEYS[a]).map((a) => [a, this.codes[a]]));
    try {
      this.storage().setItem(STORAGE_KEY, JSON.stringify(chosen));
    } catch {
      // The browser blocks storage: the keys only last as long as this visit.
    }
    this.changed();
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}

/** The saved keys, with the default for the rest. Every action has a key, and no key does two things. */
function validKeys(saved: unknown): Record<KeyAction, string> {
  const chosen = (typeof saved === "object" && saved !== null ? saved : {}) as Partial<Record<KeyAction, unknown>>;
  const codes: Partial<Record<KeyAction, string>> = {};
  const used = new Set<string>();
  const give = (action: KeyAction, code: unknown) => {
    if (codes[action] !== undefined || typeof code !== "string" || keyLabel(code) === null || used.has(code)) return;
    codes[action] = code;
    used.add(code);
  };
  for (const a of KEY_ACTIONS) give(a, chosen[a]);
  for (const a of KEY_ACTIONS) give(a, DEFAULT_KEYS[a]);
  // Its default was chosen for something else: a default that is free now.
  for (const a of KEY_ACTIONS) for (const code of Object.values(DEFAULT_KEYS)) give(a, code);
  return codes as Record<KeyAction, string>;
}

/** The keys of this player. */
export const keys = new KeyBindings(() => localStorage);

interface KeyboardApi {
  getLayoutMap?(): Promise<ReadonlyMap<string, string>>;
}

/** Asks the browser what the letters are called on this keyboard (not every browser can tell). */
export async function loadKeyboardLayout(): Promise<void> {
  try {
    const layout = await (navigator as { keyboard?: KeyboardApi }).keyboard?.getLayoutMap?.();
    if (layout) keys.setLayout(layout);
  } catch {
    // not allowed: the names of a QWERTY keyboard
  }
}

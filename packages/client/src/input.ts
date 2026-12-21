import { COMBAT_STYLES, NO_INPUT, elementForKey, type CombatStyle, type Element, type MoveInput } from "@wowrs/shared";

const MOVE_KEYS: Record<string, keyof MoveInput> = {
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/** Key(s) that hold inspect mode. */
const INSPECT_KEYS = new Set(["KeyI"]);

export interface InputHandlers {
  onMove(input: MoveInput): void;
  onElement(element: Element): void;
  /** Shift + 1, 2, 3: fight in melee, ranged, magic. */
  onStyle(style: CombatStyle): void;
  /** Key T: teleport to the other map (the server only does it near a Wizard). */
  onTeleport(): void;
  /** Key B: start a recall to the starter town. */
  onRecall(): void;
  /** Debug key U: damage yourself. */
  onDebugDamage(): void;
  /** Debug key Y: heal to max health. */
  onDebugHeal(): void;
  /** Debug key F: switch walking faster on or off. */
  onDebugFast(): void;
  /** Debug keys + and -: one level up or down for the active element. */
  onDebugLevel(change: 1 | -1): void;
  /** Key E (the action key of jobs) pressed or released. */
  onJobKey(pressed: boolean): void;
  /** Space: drink a health potion (the server finds one in the inventory). */
  onDrinkPotion(): void;
  /** Key Tab: open or close the inventory screen. */
  onInventory(): void;
  /** Key Q: open or close the quest log. */
  onQuestLog(): void;
  /** A number key: returns whether it chose an answer in a dialog (then it does not switch element). */
  onAnswer(number: number): boolean;
  /** Key Enter: open the line to type a chat message in. */
  onChatOpen(): void;
  /** Key Escape: close what is open (the shop). */
  onEscape(): void;
  /** Inspect key pressed / released. */
  onInspectStart(): void;
  onInspectEnd(): void;
}

/** Debug level key: + (or = , the same key without Shift) is one level up, - is one level down. */
export function debugLevelChange(key: string): 1 | -1 | null {
  if (key === "+" || key === "=") return 1;
  if (key === "-") return -1;
  return null;
}

/** Shift + 1, 2, 3: the combat style of that key (not an element), or null. */
export function styleForKey(digit: string, shift: boolean): CombatStyle | null {
  if (!shift || digit === "") return null;
  return COMBAT_STYLES[Number(digit) - 1] ?? null;
}

/** Is the key going to a text field or a button (the chat line, saving a guest)? Then it is not for the game. */
export function isTypingTarget(target: { tagName?: string } | null): boolean {
  return ["INPUT", "TEXTAREA", "BUTTON", "SELECT"].includes(target?.tagName ?? "");
}

/**
 * Listens to the keyboard. Only sends the state of the keys when it changes;
 * the server computes the movement. Keys typed in a text field are not for the game, and no key is
 * while `inGame` is false (the title screen).
 * Returns a function that releases every held key (e.g. when the chat line opens).
 */
export function listenToKeyboard(handlers: InputHandlers, inGame: () => boolean): () => void {
  let current: MoveInput = { ...NO_INPUT };
  let inspecting = false;
  let jobKeyHeld = false;

  function setKey(key: keyof MoveInput, pressed: boolean) {
    if (current[key] === pressed) return;
    current = { ...current, [key]: pressed };
    handlers.onMove(current);
  }

  window.addEventListener("keydown", (e) => {
    if (!inGame() || isTypingTarget(e.target as HTMLElement | null)) return;
    if (e.code === "Enter" || e.code === "NumpadEnter") {
      e.preventDefault(); // the Enter must not land in the chat line that opens
      releaseAll();
      handlers.onChatOpen();
      return;
    }
    if (e.code === "Escape") {
      handlers.onEscape();
      return;
    }
    if (INSPECT_KEYS.has(e.code)) {
      if (!inspecting) {
        inspecting = true;
        handlers.onInspectStart();
      }
      return;
    }
    const move = MOVE_KEYS[e.code];
    const digit = e.code.startsWith("Digit") ? e.code.slice(5) : e.code.startsWith("Numpad") ? e.code.slice(6) : "";
    const element = elementForKey(digit);
    if (move) {
      e.preventDefault(); // the arrow keys would scroll the page
      setKey(move, true);
      return;
    }
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) handlers.onDrinkPotion();
      return;
    }
    if (e.code === "KeyE") {
      if (!jobKeyHeld) {
        jobKeyHeld = true;
        handlers.onJobKey(true);
      }
      return;
    }
    if (e.code === "Tab") {
      e.preventDefault(); // do not move the focus away from the game
      if (!e.repeat) handlers.onInventory();
      return;
    }
    if (e.code === "KeyQ") {
      if (!e.repeat) handlers.onQuestLog();
      return;
    }
    const style = styleForKey(digit, e.shiftKey);
    if (style) {
      if (!e.repeat) handlers.onStyle(style);
      return;
    }
    if (digit !== "" && !e.repeat && handlers.onAnswer(Number(digit))) return;
    if (e.code === "KeyU") {
      if (!e.repeat) handlers.onDebugDamage();
      return;
    }
    if (e.code === "KeyY") {
      if (!e.repeat) handlers.onDebugHeal();
      return;
    }
    if (e.code === "KeyT") {
      if (!e.repeat) handlers.onTeleport();
      return;
    }
    if (e.code === "KeyB") {
      if (!e.repeat) handlers.onRecall();
      return;
    }
    if (e.code === "KeyF") {
      if (!e.repeat) handlers.onDebugFast();
      return;
    }
    const levelChange = debugLevelChange(e.key);
    if (levelChange) {
      handlers.onDebugLevel(levelChange);
      return;
    }
    if (element && !e.repeat) handlers.onElement(element);
  });

  window.addEventListener("keyup", (e) => {
    if (isTypingTarget(e.target as HTMLElement | null)) return;
    if (INSPECT_KEYS.has(e.code)) {
      if (inspecting) {
        inspecting = false;
        handlers.onInspectEnd();
      }
      return;
    }
    if (e.code === "KeyE") {
      if (jobKeyHeld) {
        jobKeyHeld = false;
        handlers.onJobKey(false);
      }
      return;
    }
    const move = MOVE_KEYS[e.code];
    if (move) setKey(move, false);
  });

  /** Releases every held key, as if they were let go. */
  function releaseAll() {
    if (Object.values(current).some(Boolean)) {
      current = { ...NO_INPUT };
      handlers.onMove(current);
    }
    if (inspecting) {
      inspecting = false;
      handlers.onInspectEnd();
    }
    if (jobKeyHeld) {
      jobKeyHeld = false;
      handlers.onJobKey(false);
    }
  }

  // Window lost focus? Then keyups are missed: release everything.
  window.addEventListener("blur", releaseAll);
  return releaseAll;
}

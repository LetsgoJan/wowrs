import { NO_INPUT, elementForKey, type Element, type MoveInput } from "@wowrs/shared";

const MOVE_KEYS: Record<string, keyof MoveInput> = {
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

/** Key(s) that hold inspect mode. */
const INSPECT_KEYS = new Set(["KeyI"]);

export interface InputHandlers {
  onMove(input: MoveInput): void;
  onElement(element: Element): void;
  /** Key T: teleport to the other map (the server only does it near a Wizard). */
  onTeleport(): void;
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
  /** Key Tab: open or close the inventory screen. */
  onInventory(): void;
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

/**
 * Listens to the keyboard. Only sends the state of the keys when it changes;
 * the server computes the movement.
 */
export function listenToKeyboard(handlers: InputHandlers): void {
  let current: MoveInput = { ...NO_INPUT };
  let inspecting = false;
  let jobKeyHeld = false;

  function setKey(key: keyof MoveInput, pressed: boolean) {
    if (current[key] === pressed) return;
    current = { ...current, [key]: pressed };
    handlers.onMove(current);
  }

  window.addEventListener("keydown", (e) => {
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
      setKey(move, true);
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

  // Window lost focus? Then keyups are missed: release everything.
  window.addEventListener("blur", () => {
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
  });
}

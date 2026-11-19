import { NO_INPUT, elementForKey, type Element, type MoveInput } from "@wowrs/shared";

const MOVE_KEYS: Record<string, keyof MoveInput> = {
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

/**
 * Key(s) that hold inspect mode. Note: browsers do not let a page block some
 * Ctrl shortcuts (Ctrl+W closes the tab, Ctrl+1..7 switch tabs).
 */
const INSPECT_KEYS = new Set(["ControlLeft", "ControlRight"]);

export interface InputHandlers {
  onMove(input: MoveInput): void;
  onElement(element: Element): void;
  /** Debug key U: damage yourself. */
  onDebugDamage(): void;
  /** Inspect key pressed / released. */
  onInspectStart(): void;
  onInspectEnd(): void;
}

/**
 * Listens to the keyboard. Only sends the state of the keys when it changes;
 * the server computes the movement.
 */
export function listenToKeyboard(handlers: InputHandlers): void {
  let current: MoveInput = { ...NO_INPUT };
  let inspecting = false;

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
    // Block browser shortcuts (e.g. Ctrl+D, Ctrl+S) for game keys where the browser allows it.
    const move = MOVE_KEYS[e.code];
    const digit = e.code.startsWith("Digit") ? e.code.slice(5) : e.code.startsWith("Numpad") ? e.code.slice(6) : "";
    const element = elementForKey(digit);
    if (e.ctrlKey && (move || element || e.code === "KeyU")) e.preventDefault();

    if (move) {
      setKey(move, true);
      return;
    }
    if (e.code === "KeyU") {
      if (!e.repeat) handlers.onDebugDamage();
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
  });
}

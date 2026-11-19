import { NO_INPUT, elementForKey, type Element, type MoveInput } from "@wowrs/shared";

const MOVE_KEYS: Record<string, keyof MoveInput> = {
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
};

export interface InputHandlers {
  onMove(input: MoveInput): void;
  onElement(element: Element): void;
  /** Testtoets U: schade op jezelf. */
  onDebugDamage(): void;
}

/**
 * Luistert naar het toetsenbord. Stuurt alleen de toestand van de toetsen door
 * als die verandert; de server rekent de beweging uit.
 */
export function listenToKeyboard(handlers: InputHandlers): void {
  let current: MoveInput = { ...NO_INPUT };

  function setKey(key: keyof MoveInput, pressed: boolean) {
    if (current[key] === pressed) return;
    current = { ...current, [key]: pressed };
    handlers.onMove(current);
  }

  window.addEventListener("keydown", (e) => {
    const move = MOVE_KEYS[e.code];
    if (move) {
      setKey(move, true);
      return;
    }
    if (e.code === "KeyU") {
      if (!e.repeat) handlers.onDebugDamage();
      return;
    }
    const digit = e.code.startsWith("Digit") ? e.code.slice(5) : e.code.startsWith("Numpad") ? e.code.slice(6) : "";
    const element = elementForKey(digit);
    if (element && !e.repeat) handlers.onElement(element);
  });

  window.addEventListener("keyup", (e) => {
    const move = MOVE_KEYS[e.code];
    if (move) setKey(move, false);
  });

  // Venster kwijt? Dan worden keyup's gemist: alles loslaten.
  window.addEventListener("blur", () => {
    if (Object.values(current).some(Boolean)) {
      current = { ...NO_INPUT };
      handlers.onMove(current);
    }
  });
}

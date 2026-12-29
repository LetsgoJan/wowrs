import { NO_INPUT, type CombatStyle, type Element, type MoveInput } from "@prymoris/shared";
import { isElementAction, isMove, isStyleAction, sameKey, type KeyAction, type KeyBindings } from "./keyBindings";

/** What the keys do. Which key it is, is up to the player (see keyBindings.ts). */
export interface InputHandlers {
  onMove(input: MoveInput): void;
  onElement(element: Element): void;
  /** Fight in melee, ranged, magic. */
  onStyle(style: CombatStyle): void;
  /** Teleport to the other map (the server only does it near a Wizard). */
  onTeleport(): void;
  /** Start a recall to the starter town. */
  onRecall(): void;
  /** Debug: damage yourself. */
  onDebugDamage(): void;
  /** Debug: heal to max health. */
  onDebugHeal(): void;
  /** Debug: switch walking faster on or off. */
  onDebugFast(): void;
  /** Debug: one level up or down for the active element. */
  onDebugLevel(change: 1 | -1): void;
  /** The action key (of jobs, talking, ...) pressed or released. */
  onJobKey(pressed: boolean): void;
  /** Drink a health potion (the server finds one in the inventory). */
  onDrinkPotion(): void;
  /** Ask the nearest player to trade, or accept its request. */
  onTrade(): void;
  /** Open or close the inventory screen. */
  onInventory(): void;
  /** Open or close the quest log. */
  onQuestLog(): void;
  /** Open or close the map. */
  onMap(): void;
  /** A number key: returns whether it chose an answer in a dialog (then it does not switch element). */
  onAnswer(number: number): boolean;
  /** Open the line to type a chat message in. */
  onChatOpen(): void;
  /** Key Escape: close what is open (the shop). */
  onEscape(): void;
  /** Inspect key pressed / released. */
  onInspectStart(): void;
  onInspectEnd(): void;
}

/** The digit of a key, "Digit3" or "Numpad3", or null. */
export function digitOf(code: string): number | null {
  const digit = /^Digit(\d)$/.exec(sameKey(code));
  return digit && Number(digit[1]);
}

/** The actions that a key does once, however long it stays down. */
function pressOnce(action: KeyAction, handlers: InputHandlers): void {
  if (isElementAction(action)) handlers.onElement(action);
  else if (isStyleAction(action)) handlers.onStyle(action);
  else if (action === "drinkPotion") handlers.onDrinkPotion();
  else if (action === "inventory") handlers.onInventory();
  else if (action === "questLog") handlers.onQuestLog();
  else if (action === "map") handlers.onMap();
  else if (action === "teleport") handlers.onTeleport();
  else if (action === "recall") handlers.onRecall();
  else if (action === "trade") handlers.onTrade();
  else if (action === "debugDamage") handlers.onDebugDamage();
  else if (action === "debugHeal") handlers.onDebugHeal();
  else if (action === "debugFast") handlers.onDebugFast();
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
export function listenToKeyboard(handlers: InputHandlers, keys: KeyBindings, inGame: () => boolean): () => void {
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
    if (e.code === "Escape") {
      handlers.onEscape();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return; // for the browser, such as Ctrl + C to copy from the chat
    // In a dialog the digits are answers, whatever else they do.
    const digit = digitOf(e.code);
    if (digit !== null && !e.repeat && handlers.onAnswer(digit)) return;
    const action = keys.actionFor(e.code);
    if (!action) return;
    e.preventDefault(); // no scrolling, no moving the focus away from the game, and no letter in the chat line that opens
    if (action === "chat") {
      releaseAll();
      handlers.onChatOpen();
    } else if (action === "inspect") {
      if (inspecting) return;
      inspecting = true;
      handlers.onInspectStart();
    } else if (action === "action") {
      if (jobKeyHeld) return;
      jobKeyHeld = true;
      handlers.onJobKey(true);
    } else if (isMove(action)) setKey(action, true);
    else if (action === "debugLevelUp") handlers.onDebugLevel(1);
    else if (action === "debugLevelDown") handlers.onDebugLevel(-1);
    else if (!e.repeat) pressOnce(action, handlers);
  });

  window.addEventListener("keyup", (e) => {
    if (isTypingTarget(e.target as HTMLElement | null)) return;
    const action = keys.actionFor(e.code);
    if (action === "inspect" && inspecting) {
      inspecting = false;
      handlers.onInspectEnd();
    } else if (action === "action" && jobKeyHeld) {
      jobKeyHeld = false;
      handlers.onJobKey(false);
    } else if (action && isMove(action)) setKey(action, false);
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

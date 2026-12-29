import { keys, type KeyAction } from "./keyBindings";
import { touchMode } from "./touchMode";

/** Texts that tell how to do something: with the keys of the player, or on a touch screen with the buttons there. */

/** What does on a touch screen what this key does. */
const BUTTONS: Partial<Record<KeyAction, string>> = {
  action: "the round button",
  teleport: '"Teleport"',
  trade: '"Trade"',
  recall: "the little house",
  questLog: "the book",
  map: "the map in the menu",
  inventory: "the bag",
  chat: "the speech bubble",
  drinkPotion: "the potion",
  melee: "the sword",
  ranged: "the bow",
  magic: "the staff",
  inspect: "your stats",
};

/** "Press {action} to talk" becomes "Tap the round button to talk", and "Click it" becomes "Tap it". */
export function touchText(text: string): string {
  return text
    .replace(/, then \{action\} again\b/g, ", then tap it again")
    .replace(/\b([Pp])ress(es)?(?= \{)/g, (_, p: string, es?: string) => `${p === "P" ? "Tap" : "tap"}${es ? "s" : ""}`)
    // Only as a verb with something after it: a player can be called Click.
    .replace(/\b([Cc])lick(?= (the|a|an|it|items|again)\b)/g, (_, c: string) => (c === "C" ? "Tap" : "tap"))
    .replace(/\{(\w+)\}/g, (all, name: string) => BUTTONS[name as KeyAction] ?? all);
}

/** A text for how the player plays now. */
export const controlText = (text: string) => (touchMode.on ? touchText(text) : keys.text(text));

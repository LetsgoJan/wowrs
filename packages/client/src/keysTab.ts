import { button, element } from "./dom";
import { DEBUG_ACTIONS, KEY_ACTIONS, type KeyAction, type KeyBindings } from "./keyBindings";

/** The tab of the settings to choose the keys in (see Menu in docs/DESIGN.md): click a key and press the new one. */

/** What the actions are called, in groups. */
export const KEY_GROUPS: readonly { title: string; debug?: boolean; actions: readonly (readonly [KeyAction, string])[] }[] = [
  { title: "Walking", actions: [["up", "Up"], ["left", "Left"], ["down", "Down"], ["right", "Right"]] },
  { title: "Combat styles", actions: [["melee", "Melee"], ["ranged", "Ranged"], ["magic", "Magic"]] },
  {
    title: "Elements",
    actions: [["earth", "Earth"], ["air", "Air"], ["lava", "Lava"], ["nature", "Nature"], ["water", "Water"], ["fire", "Fire"], ["ice", "Ice"]],
  },
  {
    title: "Other",
    actions: [
      ["action", "Talk, work, enter"],
      ["drinkPotion", "Drink a potion"],
      ["teleport", "Teleport"],
      ["recall", "Recall"],
      ["trade", "Trade with a player"],
      ["inventory", "Inventory"],
      ["questLog", "Quest log"],
      ["map", "Map"],
      ["inspect", "All stats (hold)"],
      ["chat", "Chat"],
    ],
  },
  {
    title: "Debug",
    debug: true,
    actions: [["debugFast", "Walk fast"], ["debugLevelUp", "Level up"], ["debugLevelDown", "Level down"], ["debugHeal", "Full health"], ["debugDamage", "Take damage"]],
  },
];

const NAMES = Object.fromEntries(KEY_GROUPS.flatMap((g) => g.actions)) as Record<KeyAction, string>;
const INTRO = "Click a key and press the new one. Escape cancels. The arrow keys always walk too.";

/** What to tell after `action` got the key that `other` had (null: it was free). `debug`: the player can use the debug keys. */
export function swapMessage(keys: KeyBindings, action: KeyAction, other: KeyAction | null, debug: boolean): string {
  if (!other || other === action || (!debug && (DEBUG_ACTIONS as readonly string[]).includes(other))) return INTRO;
  return `${NAMES[action]} is now ${keys.label(action)}, and ${NAMES[other]} is ${keys.label(other)}.`;
}

export class KeysTab {
  private keys: KeyBindings;
  private message = element("p", "keys-message", INTRO);
  private buttons = new Map<KeyAction, HTMLButtonElement>();
  private debugGroup!: HTMLElement;
  /** The action that waits for its new key, or null. */
  private waiting: KeyAction | null = null;

  constructor(parent: HTMLElement, keys: KeyBindings) {
    this.keys = keys;
    this.message.setAttribute("role", "status");
    parent.append(this.message);
    for (const group of KEY_GROUPS) {
      const rows = group.actions.map(([action, name]) => {
        const key = button("key", "", () => this.wait(action));
        this.buttons.set(action, key);
        return element("div", "key-row", element("span", "", name), key);
      });
      const section = element("section", "", element("h3", "", group.title), element("div", "key-rows", ...rows));
      if (group.debug) this.debugGroup = section;
      parent.append(section);
    }
    this.debugGroup.hidden = true;
    parent.append(
      button("plank small", "Reset all keys", () => {
        keys.reset();
        this.message.textContent = INTRO;
      }),
    );
    keys.onChange(() => this.draw());
    // Before the game and the menu see the key.
    window.addEventListener("keydown", (e) => this.pressed(e), { capture: true });
    // A click anywhere stops waiting (a click on another key then waits for that one).
    window.addEventListener("pointerdown", () => this.stop(), { capture: true });
    this.draw();
  }

  /** The debug keys are only shown where the debug features work. */
  showDebug(shown: boolean): void {
    this.debugGroup.hidden = !shown;
  }

  private wait(action: KeyAction): void {
    this.waiting = action;
    this.buttons.get(action)!.blur(); // so that Enter and Space do not click it again
    this.message.textContent = `Press the new key for ${NAMES[action]}, or Escape to cancel.`;
    this.draw();
  }

  private stop(): void {
    if (!this.waiting) return;
    this.waiting = null;
    this.message.textContent = INTRO;
    this.draw();
  }

  private pressed(e: KeyboardEvent): void {
    const action = this.waiting;
    if (!action) return;
    e.stopImmediatePropagation();
    if (e.code === "Escape") {
      this.stop();
      return;
    }
    // Combinations and keys such as F5 stay with the browser.
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const other = this.keys.actionFor(e.code);
    this.waiting = null;
    if (!this.keys.bind(action, e.code)) {
      this.waiting = action;
      if (!e.repeat) this.message.textContent = `That key cannot be used. Press another one for ${NAMES[action]}, or Escape to cancel.`;
      return;
    }
    e.preventDefault();
    this.message.textContent = swapMessage(this.keys, action, other, !this.debugGroup.hidden);
  }

  private draw(): void {
    for (const action of KEY_ACTIONS) {
      const key = this.buttons.get(action)!;
      const waiting = action === this.waiting;
      key.textContent = waiting ? "..." : this.keys.label(action);
      key.classList.toggle("waiting", waiting);
      key.setAttribute("aria-label", `${NAMES[action]}: ${waiting ? "press the new key" : this.keys.label(action)}`);
    }
  }
}

/**
 * The first time somebody plays in a browser, as a guest or with a new account (see Start of the game in
 * docs/DESIGN.md): the menu is folded out, a big arrow points at the i (how to play), and nothing else works
 * until it is clicked.
 */

const KEY = "wowrs-started";

type StartStorage = Pick<Storage, "getItem" | "setItem">;

export function isFirstStart(storage: () => StartStorage): boolean {
  try {
    return storage().getItem(KEY) === null;
  } catch {
    return false; // the browser blocks storage: do not ask again on every visit
  }
}

export function rememberStart(storage: () => StartStorage): void {
  try {
    storage().setItem(KEY, "yes");
  } catch {
    // The browser blocks storage (see isFirstStart).
  }
}

/** The arrow that points at the i. The menu itself opens the help on the click. */
export class FirstStartGuide {
  private storage: () => StartStorage;
  private menu = document.querySelector<HTMLElement>("#menu")!;
  private help = this.menu.querySelector<HTMLButtonElement>('[data-window="help"]')!;
  private guide = document.querySelector<HTMLElement>("#first-start")!;

  constructor(storage: () => StartStorage) {
    this.storage = storage;
    this.help.addEventListener("click", () => {
      if (!this.isActive()) return;
      this.stop();
      rememberStart(storage);
    });
  }

  /** While it is, the keys of the game do nothing. */
  isActive(): boolean {
    return !this.guide.hidden;
  }

  /** Shows the arrow, unless the i was clicked before in this browser. */
  start(): void {
    if (!isFirstStart(this.storage)) return;
    this.menu.querySelector<HTMLElement>("#menu-items")!.hidden = false;
    this.menu.querySelector("#menu-toggle")!.setAttribute("aria-expanded", "true");
    this.setActive(true);
    this.help.focus();
  }

  /** Takes the arrow away (also when the connection is lost: then it comes back the next time). */
  stop(): void {
    this.setActive(false);
  }

  private setActive(active: boolean): void {
    this.guide.hidden = !active;
    this.menu.classList.toggle("guided", active);
    // Inert: neither the mouse nor the keyboard does anything there.
    const others = [...document.body.children].filter((el) => el !== this.menu && el !== this.guide);
    const buttons = [...this.menu.querySelectorAll("button")].filter((b) => b !== this.help);
    for (const el of [...others, ...buttons]) el.toggleAttribute("inert", active);
  }
}

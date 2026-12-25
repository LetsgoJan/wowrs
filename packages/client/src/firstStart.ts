/**
 * The first time somebody plays in a browser, as a guest or with a new account (see Start of the game in
 * docs/DESIGN.md): the menu is folded out, a big arrow points at the i (how to play), and nothing else works
 * until it is clicked.
 */

const KEY = "prymoris-started";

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

/** The size of the arrow (its viewBox in index.html), the gap above it, and the width of the text below it. */
const ARROW = { width: 120, height: 170 };
const ARROW_GAP = 2;
const TEXT_GAP = 26;
const TEXT_WIDTH = 190;
/** Two or three lines. */
const TEXT_HEIGHT = 97;
const MARGIN = 8;

/**
 * Where the arrow and its text go (left and top, pixels): the arrow right below the middle of the i (`button`), the text
 * below it, also in the middle but kept on the screen. On a low screen, where that does not fit, it is next to the arrow.
 */
export function guidePlacement(button: { left: number; bottom: number; width: number }, screenWidth: number, screenHeight: number) {
  const middle = button.left + button.width / 2;
  const arrow = { left: middle - ARROW.width / 2, top: button.bottom + ARROW_GAP };
  const top = arrow.top + ARROW.height + TEXT_GAP;
  if (top + TEXT_HEIGHT > screenHeight) {
    const before = arrow.left - TEXT_GAP - TEXT_WIDTH;
    return { arrow, text: { left: before >= MARGIN ? before : arrow.left + ARROW.width + TEXT_GAP, top: arrow.top + (ARROW.height - TEXT_HEIGHT) / 2 } };
  }
  const textLeft = Math.max(MARGIN, Math.min(screenWidth - MARGIN - TEXT_WIDTH, middle - TEXT_WIDTH / 2));
  return { arrow, text: { left: textLeft, top } };
}

/** Where an element is on the screen once it stands still: the menu slides while it folds out, and getBoundingClientRect would follow that. */
function restingPlace(el: HTMLElement): { left: number; bottom: number; width: number } {
  let [left, top] = [0, 0];
  for (let at: HTMLElement | null = el; at; at = at.offsetParent as HTMLElement | null) {
    left += at.offsetLeft + (at === el ? 0 : at.clientLeft);
    top += at.offsetTop + (at === el ? 0 : at.clientTop);
  }
  return { left, bottom: top + el.offsetHeight, width: el.offsetWidth };
}

/** The arrow that points at the i. The menu itself opens the help on the click. */
export class FirstStartGuide {
  private storage: () => StartStorage;
  private menu = document.querySelector<HTMLElement>("#menu")!;
  private help = this.menu.querySelector<HTMLButtonElement>('[data-window="help"]')!;
  private guide = document.querySelector<HTMLElement>("#first-start")!;

  constructor(storage: () => StartStorage) {
    this.storage = storage;
    window.addEventListener("resize", () => this.isActive() && this.place());
    // Another button in the menu moves the i.
    new ResizeObserver(() => this.isActive() && this.place()).observe(this.menu);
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
    this.place();
    this.help.focus();
  }

  /** Puts the arrow below the i, wherever the i is (the menu has more buttons now and then). */
  private place(): void {
    const { arrow, text } = guidePlacement(restingPlace(this.help), window.innerWidth, window.innerHeight);
    const svg = this.guide.querySelector<SVGElement>("svg")!;
    const p = this.guide.querySelector<HTMLElement>("p")!;
    Object.assign(svg.style, { left: `${arrow.left}px`, top: `${arrow.top}px` });
    Object.assign(p.style, { left: `${text.left}px`, top: `${text.top}px` });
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
    const buttons = [...this.menu.querySelectorAll<HTMLElement>("button, a")].filter((b) => b !== this.help);
    for (const el of [...others, ...buttons]) el.toggleAttribute("inert", active);
  }
}

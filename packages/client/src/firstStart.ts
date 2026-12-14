/**
 * The first time the game is opened in a browser (see Start of the game in docs/DESIGN.md): the menu
 * is folded out, a big arrow points at the i (how to play), and nothing else works until it is clicked.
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

/** Shows the arrow when this is the first start. The menu itself opens the help on the click. */
export function guideFirstStart(storage: () => StartStorage): void {
  if (!isFirstStart(storage)) return;
  const menu = document.querySelector<HTMLElement>("#menu")!;
  const help = menu.querySelector<HTMLButtonElement>('[data-window="help"]')!;
  const guide = document.querySelector<HTMLElement>("#first-start")!;
  // Inert: neither the mouse nor the keyboard does anything there.
  const blocked = [document.querySelector<HTMLElement>("#title")!, ...[...menu.querySelectorAll("button")].filter((b) => b !== help)];
  const setActive = (active: boolean) => {
    for (const el of blocked) el.inert = active;
    guide.hidden = !active;
    menu.classList.toggle("guided", active);
  };
  document.querySelector<HTMLElement>("#menu-items")!.hidden = false;
  document.querySelector("#menu-toggle")!.setAttribute("aria-expanded", "true");
  setActive(true);
  help.focus();
  help.addEventListener(
    "click",
    () => {
      setActive(false);
      rememberStart(storage);
    },
    { once: true },
  );
}

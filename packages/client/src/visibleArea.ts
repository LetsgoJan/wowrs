import { touchMode } from "./touchMode";

/**
 * The part of the page that shows on a phone (see On a touch screen in docs/DESIGN.md). The keyboard on the screen lies over the
 * page without making it smaller, so the windows ask here how much room there is (the CSS variables --view-top and --view-height).
 */

/** What the browser tells of the part that shows (window.visualViewport). */
export interface Viewport {
  height: number;
  offsetTop: number;
  scale: number;
}

export interface VisibleArea {
  top: number;
  height: number;
  /** The keyboard is open: it takes a large part of the page. */
  keyboard: boolean;
}

/** The part of a page of this height that shows; zoomed in by the player it counts as whole. */
export function visibleArea(pageHeight: number, viewport: Viewport | null): VisibleArea {
  if (!viewport || viewport.scale > 1.01) return { top: 0, height: pageHeight, keyboard: false };
  return { top: viewport.offsetTop, height: viewport.height, keyboard: viewport.height < pageHeight * 0.75 };
}

/** Keeps the page up to date, and the field the player types in in sight. */
export function watchVisibleArea(): void {
  const viewport = window.visualViewport;
  let hadKeyboard = false;
  const update = () => {
    const { top, height, keyboard } = visibleArea(window.innerHeight, viewport);
    document.body.style.setProperty("--view-top", `${top}px`);
    document.body.style.setProperty("--view-height", `${height}px`);
    document.body.classList.toggle("keyboard", keyboard && touchMode.on);
    // Some phones leave the page moved up when the keyboard closes.
    if (hadKeyboard && !keyboard) window.scrollTo(0, 0);
    if (keyboard && !hadKeyboard) showField();
    hadKeyboard = keyboard;
  };
  const showField = () => {
    const field = document.activeElement;
    if (touchMode.on && field instanceof HTMLElement && field.matches("input, textarea")) field.scrollIntoView({ block: "center" });
  };
  update();
  viewport?.addEventListener("resize", update);
  viewport?.addEventListener("scroll", update);
  window.addEventListener("resize", update);
  // The next field, with the keyboard already open.
  document.addEventListener("focusin", () => document.body.classList.contains("keyboard") && showField());
}

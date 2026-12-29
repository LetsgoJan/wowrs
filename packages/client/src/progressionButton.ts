import { button } from "./dom";

/** The picture of the progression board: a medal with a star, on a ribbon. The same as on its button in the menu. */
export const PROGRESSION_ICON =
  '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0 -10.8A7.4 7.4 0 1 1 0 4A7.4 7.4 0 1 1 0 -10.8ZM0 -7.8L1.1 -4.9L4.2 -4.8L1.8 -2.8L2.6 0.2L0 -1.6L-2.6 0.2L-1.8 -2.8L-4.2 -4.8L-1.1 -4.9Z" fill="currentColor" fill-rule="evenodd" /><path d="M-6 3.4L-8 10.4L-4.9 9.8L-2.8 11.8L-0.8 5.6ZM6 3.4L8 10.4L4.9 9.8L2.8 11.8L0.8 5.6Z" fill="currentColor" /></svg>';

/** A small button that opens the progression board of a player (see Progression in docs/DESIGN.md). */
export function progressionButton(name: string, onView: (name: string) => void): HTMLButtonElement {
  const el = button("see-progression", "", () => onView(name));
  el.innerHTML = PROGRESSION_ICON;
  el.title = el.ariaLabel = `See the progression of ${name}`;
  return el;
}

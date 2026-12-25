import { button } from "./dom";

/** The picture of the progression board: three dots tied to a middle one. The same as on its button in the menu. */
export const PROGRESSION_ICON =
  '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0 0V-7M0 0L-7 5M0 0L7 5" fill="none" stroke="currentColor" stroke-width="2.2" /><g fill="currentColor"><circle r="3.4" /><circle cy="-8" r="2.8" /><circle cx="-7.6" cy="5.6" r="2.8" /><circle cx="7.6" cy="5.6" r="2.8" /></g></svg>';

/** A small button that opens the progression board of a player (see Progression in docs/DESIGN.md). */
export function progressionButton(name: string, onView: (name: string) => void): HTMLButtonElement {
  const el = button("see-progression", "", () => onView(name));
  el.innerHTML = PROGRESSION_ICON;
  el.title = el.ariaLabel = `See the progression of ${name}`;
  return el;
}

/**
 * Which part of a map a player is sent (see World and view in docs/DESIGN.md): what is on its
 * screen, with a margin around it.
 */

/** The size of a player's screen, in units (one unit is one CSS pixel). */
export interface ViewSize {
  width: number;
  height: number;
}

/** Until the client told how large its screen is. */
export const DEFAULT_VIEW: ViewSize = { width: 1920, height: 1080 };
/** Larger screens get no more than this. */
export const MAX_VIEW: ViewSize = { width: 5120, height: 2880 };
/**
 * Balls are sent this far outside the screen too. Enough for what the client draws later than it
 * gets it, for large balls and their names, and for debug walking.
 */
export const VIEW_MARGIN = 300;

export function clampView(view: ViewSize): ViewSize {
  return { width: Math.min(MAX_VIEW.width, view.width), height: Math.min(MAX_VIEW.height, view.height) };
}

/** Is `place` on a screen of this size around `center`, or at most `margin` outside it? */
export function inView(center: { x: number; y: number }, view: ViewSize, place: { x: number; y: number }, margin = VIEW_MARGIN): boolean {
  return Math.abs(place.x - center.x) <= view.width / 2 + margin && Math.abs(place.y - center.y) <= view.height / 2 + margin;
}

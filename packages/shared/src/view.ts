/**
 * Which part of a map a player is sent (see World and view in docs/DESIGN.md): what is on its
 * screen, with a margin around it.
 */

/** The size of the part of the world on a player's screen, in units (in the normal view one unit is one CSS pixel, unless the screen is small). */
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

/** On a small screen (a phone) the normal view zooms out, so a player sees at least this many units both ways: a bit further than its shots fly. */
export const MIN_VIEW = 540;

/** How many times bigger than one CSS pixel a unit is in the normal view on a screen of this size: 1, or less on a small screen. */
export function normalZoom(screen: ViewSize): number {
  const smallest = Math.min(screen.width, screen.height);
  return smallest > 0 ? Math.min(1, smallest / MIN_VIEW) : 1;
}

/** The part of the world (units) that a screen of this size (CSS pixels) shows in the normal view. */
export function normalView(screen: ViewSize): ViewSize {
  const zoom = normalZoom(screen);
  return { width: screen.width / zoom, height: screen.height / zoom };
}

export function clampView(view: ViewSize): ViewSize {
  return { width: Math.min(MAX_VIEW.width, view.width), height: Math.min(MAX_VIEW.height, view.height) };
}

/** Is `place` on a screen of this size around `center`, or at most `margin` outside it? */
export function inView(center: { x: number; y: number }, view: ViewSize, place: { x: number; y: number }, margin = VIEW_MARGIN): boolean {
  return Math.abs(place.x - center.x) <= view.width / 2 + margin && Math.abs(place.y - center.y) <= view.height / 2 + margin;
}

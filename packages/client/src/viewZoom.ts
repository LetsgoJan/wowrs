import { INTERIOR_IDS, MAPS, normalZoom, type GameMap, type ViewSize } from "@prymoris/shared";

/** Inside a house the camera zooms in (see World and view in docs/DESIGN.md): the world is drawn this many times bigger than in the normal view. */
export const INTERIOR_ZOOM = 2;
/** On the big maps the player zooms with the mouse wheel or two fingers: from the normal view to this many times bigger. */
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
/** Turning the wheel this far (in pixels; one notch is about 100) goes from the normal view to 2 times bigger. */
const WHEEL_PER_DOUBLING = 500;
/** Some browsers give the wheel in lines or pages instead of pixels (WheelEvent.deltaMode 1 and 2). */
const PIXELS_PER_DELTA_MODE = [1, 33, 500];
/** The view glides to the new zoom: after this time about a third of the way is left. */
const GLIDE_MS = 60;
/** This close to the chosen zoom the view is there. */
const CLOSE_ENOUGH = 0.002;

const INTERIOR_MAPS: ReadonlySet<GameMap> = new Set(INTERIOR_IDS.map((id) => MAPS[id]));

/** How far the camera is zoomed in: chosen with the mouse wheel or two fingers on the big maps, fixed inside a house. */
export class ViewZoom {
  /** What the player chose, and what is shown now (it glides there). */
  private chosen = MIN_ZOOM;
  private shown = MIN_ZOOM;
  private updatedAt: number | null = null;
  /** The normal view: less than 1 on a small screen. */
  private normal = 1;

  /** The size of the screen now: a small one zooms out by itself (see normalZoom). */
  fit(screen: ViewSize): void {
    this.normal = normalZoom(screen);
  }

  /** The mouse wheel turned over the game: up (negative) zooms in. Inside a house it does nothing. */
  wheel(map: GameMap, deltaY: number, deltaMode = 0): void {
    const pixels = deltaY * (PIXELS_PER_DELTA_MODE[deltaMode] ?? 1);
    this.zoomBy(map, 2 ** (-pixels / WHEEL_PER_DOUBLING));
  }

  /** Zooms in (more than 1) or out by this factor, as two fingers do. Inside a house it does nothing. */
  zoomBy(map: GameMap, factor: number): void {
    if (INTERIOR_MAPS.has(map)) return;
    this.chosen = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.chosen * factor));
  }

  /** Lets the view glide to the chosen zoom; once per frame. */
  update(now: number): void {
    const passed = this.updatedAt === null ? 0 : now - this.updatedAt;
    this.updatedAt = now;
    this.shown = this.chosen + (this.shown - this.chosen) * Math.exp(-passed / GLIDE_MS);
    if (Math.abs(this.shown - this.chosen) < CLOSE_ENOUGH) this.shown = this.chosen;
  }

  /** How many times bigger the world is drawn on this map now. */
  on(map: GameMap): number {
    return this.normal * (INTERIOR_MAPS.has(map) ? INTERIOR_ZOOM : this.shown);
  }
}

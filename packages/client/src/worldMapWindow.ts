import { pinPoint, whereText, type Whereabouts } from "./worldMap";
import { drawWorldMap } from "./worldMapDrawing";

/** The window with the map (see World map in docs/DESIGN.md). The pin is an element over the canvas, so moving it does not draw the map again. */
export class WorldMapWindow {
  private window = document.querySelector<HTMLElement>("#world-map")!;
  private canvas = document.querySelector<HTMLCanvasElement>("#world-map-canvas")!;
  private pin = document.querySelector<SVGElement>("#world-map-pin")!;
  private where = document.querySelector<HTMLElement>("#world-map-where")!;

  constructor() {
    window.addEventListener("resize", () => this.draw());
  }

  /** The window opened. */
  opened(player: Whereabouts | null): void {
    this.draw();
    // The letters of the names may still have to load.
    void document.fonts.load('44px "Pirata One"').then(() => this.draw());
    this.update(player);
  }

  /** Call every frame with where the player is, or null outside the game. */
  update(player: Whereabouts | null): void {
    if (this.window.hidden) return;
    const pin = pinPoint(player);
    this.pin.toggleAttribute("hidden", !pin);
    if (pin) {
      this.pin.style.left = `${pin.x * 100}%`;
      this.pin.style.top = `${pin.y * 100}%`;
    }
    const text = whereText(player);
    if (this.where.textContent !== text) this.where.textContent = text;
  }

  private draw(): void {
    if (!this.window.hidden) drawWorldMap(this.canvas, this.canvas.clientWidth);
  }
}

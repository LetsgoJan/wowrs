import type { QuestView } from "@wowrs/shared";
import { element } from "./dom";
import { pinPoint, questMarks, whereText, type Whereabouts } from "./worldMap";
import { drawWorldMap } from "./worldMapDrawing";

/** The window with the map (see World map in docs/DESIGN.md). The pin is an element over the canvas, so moving it does not draw the map again. */
export class WorldMapWindow {
  private window = document.querySelector<HTMLElement>("#world-map")!;
  private canvas = document.querySelector<HTMLCanvasElement>("#world-map-canvas")!;
  private pin = document.querySelector<SVGElement>("#world-map-pin")!;
  private where = document.querySelector<HTMLElement>("#world-map-where")!;

  /** The quest marks on the map now (their ids). */
  private marksShown = "";
  private marks = document.querySelector<HTMLElement>("#world-map-quests")!;

  constructor() {
    window.addEventListener("resize", () => this.draw());
  }

  /** The window opened. */
  opened(player: Whereabouts | null, quests: readonly QuestView[]): void {
    this.draw();
    // The letters of the names may still have to load.
    void document.fonts.load('44px "Pirata One"').then(() => this.draw());
    this.update(player, quests);
  }

  /** Call every frame with where the player is, or null outside the game, and the quests it has. */
  update(player: Whereabouts | null, quests: readonly QuestView[]): void {
    if (this.window.hidden) return;
    const pin = pinPoint(player);
    this.pin.toggleAttribute("hidden", !pin);
    if (pin) {
      this.pin.style.left = `${pin.x * 100}%`;
      this.pin.style.top = `${pin.y * 100}%`;
    }
    this.updateMarks(quests);
    const text = whereText(player);
    if (this.where.textContent !== text) this.where.textContent = text;
  }

  private updateMarks(quests: readonly QuestView[]): void {
    const marks = questMarks(quests);
    const shown = marks.map((m) => m.id).join();
    if (shown === this.marksShown) return;
    this.marksShown = shown;
    this.marks.replaceChildren(
      ...marks.map(({ at }) => {
        const mark = element("span", "world-map-quest", "!");
        mark.title = "A quest begins here";
        mark.setAttribute("role", "img");
        mark.setAttribute("aria-label", mark.title);
        mark.style.left = `${at.x * 100}%`;
        mark.style.top = `${at.y * 100}%`;
        return mark;
      }),
    );
  }

  private draw(): void {
    if (!this.window.hidden) drawWorldMap(this.canvas, this.canvas.clientWidth);
  }
}

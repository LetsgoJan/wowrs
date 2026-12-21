import type { MapPlayersReply, QuestView } from "@wowrs/shared";
import { element } from "./dom";
import { frelyordText, pinPoint, playerDots, questMarks, whereText, type Whereabouts } from "./worldMap";
import { drawWorldMap } from "./worldMapDrawing";

/** While the window is open, where the friends are is asked this often (ms). */
const ASK_PLAYERS_MS = 1000;

/** The window with the map (see World map in docs/DESIGN.md). The pin is an element over the canvas, so moving it does not draw the map again. */
export class WorldMapWindow {
  private window = document.querySelector<HTMLElement>("#world-map")!;
  private canvas = document.querySelector<HTMLCanvasElement>("#world-map-canvas")!;
  private pin = document.querySelector<SVGElement>("#world-map-pin")!;
  private where = document.querySelector<HTMLElement>("#world-map-where")!;
  private players = document.querySelector<HTMLElement>("#world-map-players")!;
  private frelyord = document.querySelector<HTMLElement>("#world-map-frelyord")!;

  /** The quest marks on the map now (their ids). */
  private marksShown = "";
  private marks = document.querySelector<HTMLElement>("#world-map-quests")!;
  /** When the server was last asked where the other players are. */
  private askedAt = -Infinity;

  /** Asks the server where the friends are (it answers with showPlayers). */
  private askPlayers: () => void;

  constructor(askPlayers: () => void) {
    this.askPlayers = askPlayers;
    window.addEventListener("resize", () => this.draw());
  }

  /** The window opened. */
  opened(player: Whereabouts | null, quests: readonly QuestView[]): void {
    this.draw();
    // The letters of the names may still have to load.
    void document.fonts.load('44px "Pirata One"').then(() => this.draw());
    this.showPlayers(null);
    this.askedAt = -Infinity;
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
    const now = performance.now();
    if (player && now - this.askedAt >= ASK_PLAYERS_MS) {
      this.askedAt = now;
      this.askPlayers();
    }
  }

  /** Where the friends are (for a developer: everybody), from the server; null: nobody (yet). */
  showPlayers(reply: MapPlayersReply | null): void {
    this.players.replaceChildren(
      ...playerDots(reply).map(({ name, at, friend }) => {
        const dot = element("span", `world-map-player ${friend ? "friend" : "other"}`);
        dot.style.left = `${at.x * 100}%`;
        dot.style.top = `${at.y * 100}%`;
        dot.append(element("span", "world-map-player-name", name));
        return dot;
      }),
    );
    const text = frelyordText(reply);
    this.frelyord.textContent = text;
    this.frelyord.hidden = text === "";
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

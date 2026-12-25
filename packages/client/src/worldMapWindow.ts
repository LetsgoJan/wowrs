import { ANCIENT_ENT, FRELYORD_MAP, exploredFromText, type Explored, type MapPlayersReply, type QuestView, type WatchTarget } from "@prymoris/shared";
import { element } from "./dom";
import { MAP_TABS, entDots, frelyordText, pinPoint, playerDots, questMarks, tabFor, whereText, type MapTab, type Whereabouts } from "./worldMap";
import { watchGroups } from "./watchList";
import { drawWorldMap } from "./worldMapDrawing";

/** While the window is open, where the friends are (and what the player explored) is asked this often (ms). */
const ASK_PLAYERS_MS = 1000;

/**
 * The window with the map (see World map in docs/DESIGN.md), with a tab for the town and one for Frelyord. The pin is an
 * element over the canvas, so moving it does not draw the map again.
 */
export class WorldMapWindow {
  private window = document.querySelector<HTMLElement>("#world-map")!;
  private sheet = this.window.querySelector<HTMLElement>(".world-map-sheet")!;
  private view = this.window.querySelector<HTMLElement>(".world-map-view")!;
  private canvas = document.querySelector<HTMLCanvasElement>("#world-map-canvas")!;
  private pin = document.querySelector<SVGElement>("#world-map-pin")!;
  private where = document.querySelector<HTMLElement>("#world-map-where")!;
  private players = document.querySelector<HTMLElement>("#world-map-players")!;
  private frelyord = document.querySelector<HTMLElement>("#world-map-frelyord")!;
  private tabButtons = [...this.window.querySelectorAll<HTMLButtonElement>("[data-map-tab]")];

  /** The tab shown. */
  private tab: MapTab = "town";
  /** What the player explored of Frelyord, as the server last sent it (null: not known yet). */
  private exploredText: string | null = null;
  private explored: Explored | null = null;
  /** The last answer of the server, to show again on another tab. */
  private reply: MapPlayersReply | null = null;
  /** The last whereabouts and quests, to show again on another tab. */
  private player: Whereabouts | null = null;
  private quests: readonly QuestView[] = [];

  /** The quest marks on the map now (their ids, and the tab). */
  private marksShown = "";
  private marks = document.querySelector<HTMLElement>("#world-map-quests")!;
  /** What the free camera of a developer can watch, and the list of it on the page now. */
  private watch = document.querySelector<HTMLSelectElement>("#world-map-watch")!;
  private watchTargets: WatchTarget[] = [];
  private watchShown = "";
  /** When the server was last asked where the other players are. */
  private askedAt = -Infinity;

  /** Asks the server where the friends are (it answers with showPlayers). */
  private askPlayers: () => void;

  /** `onWatch`: a developer chose what its free camera watches. */
  constructor(askPlayers: () => void, onWatch: (watch: WatchTarget) => void) {
    this.askPlayers = askPlayers;
    this.watch.addEventListener("change", () => {
      const target = this.watchTargets[Number(this.watch.value)];
      this.watch.value = ""; // so the same can be chosen again
      if (target) onWatch(target);
    });
    window.addEventListener("resize", () => this.draw());
    for (const button of this.tabButtons) {
      button.addEventListener("click", () => this.showTab(button.dataset.mapTab as MapTab));
    }
  }

  /** The window opened: on the tab of the map the player is on. */
  opened(player: Whereabouts | null, quests: readonly QuestView[]): void {
    this.reply = null;
    this.askedAt = -Infinity;
    this.showTab(tabFor(player), player, quests);
    // The letters of the names may still have to load.
    void document.fonts.load('44px "Pirata One"').then(() => this.draw());
  }

  /** The player left the game: forgets what it explored, so the next one does not see it. */
  reset(): void {
    this.exploredText = null;
    this.explored = null;
    this.showPlayers(null);
    this.update(null, []);
    this.draw();
  }

  /** Shows a tab (with these whereabouts and quests, or the last ones). */
  private showTab(tab: MapTab, player = this.player, quests = this.quests): void {
    if (!MAP_TABS.includes(tab)) return;
    this.tab = tab;
    for (const button of this.tabButtons) button.setAttribute("aria-selected", String(button.dataset.mapTab === tab));
    this.sheet.classList.toggle("frelyord", tab === "frelyord");
    this.canvas.setAttribute("aria-label", tab === "town" ? "A map of Driftmoor and the lands around it" : "A map of what you have explored of Frelyord");
    this.marksShown = "";
    this.draw();
    this.showPlayers(this.reply);
    this.update(player, quests);
    // On a phone the map is higher than the window: it begins where the player is.
    const pin = pinPoint(player, tab);
    this.view.scrollTop = pin ? pin.y * this.sheet.offsetHeight - this.view.clientHeight / 2 : 0;
  }

  /** Call every frame with where the player is, or null outside the game, and the quests it has. */
  update(player: Whereabouts | null, quests: readonly QuestView[]): void {
    this.player = player;
    this.quests = quests;
    if (this.window.hidden) return;
    const pin = pinPoint(player, this.tab);
    this.pin.toggleAttribute("hidden", !pin);
    if (pin) {
      this.pin.style.left = `${pin.x * 100}%`;
      this.pin.style.top = `${pin.y * 100}%`;
    }
    this.updateMarks(quests);
    const text = whereText(player, this.tab);
    if (this.where.textContent !== text) this.where.textContent = text;
    const now = performance.now();
    if (player && now - this.askedAt >= ASK_PLAYERS_MS) {
      this.askedAt = now;
      this.askPlayers();
    }
  }

  /** Where the friends are (for a developer: everybody, and the Ancient Ents) and what the player explored, from the server; null: nobody (yet). */
  showPlayers(reply: MapPlayersReply | null): void {
    this.reply = reply;
    if (reply && reply.explored !== this.exploredText) {
      this.exploredText = reply.explored;
      this.explored = exploredFromText(reply.explored, FRELYORD_MAP.width, FRELYORD_MAP.height);
      if (this.tab === "frelyord") this.draw();
    }
    const dots = [
      ...entDots(reply, this.tab).map((at) => ({ name: ANCIENT_ENT, at, kind: "ent" })),
      ...playerDots(reply, this.tab).map(({ name, at, friend }) => ({ name, at, kind: friend ? "friend" : "other" })),
    ];
    this.players.replaceChildren(
      ...dots.map(({ name, at, kind }) => {
        const dot = element("span", `world-map-player ${kind}`);
        dot.style.left = `${at.x * 100}%`;
        dot.style.top = `${at.y * 100}%`;
        dot.append(element("span", "world-map-player-name", name));
        return dot;
      }),
    );
    const text = frelyordText(reply, this.tab);
    this.frelyord.textContent = text;
    this.frelyord.hidden = text === "";
    this.updateWatch();
  }

  /** Fills the list of what can be watched; only when it changed, since it can be open. */
  private updateWatch(): void {
    const groups = watchGroups(this.reply);
    const shown = JSON.stringify(groups);
    if (shown === this.watchShown) return;
    this.watchShown = shown;
    this.watch.hidden = groups === null;
    this.watchTargets = [];
    const first = element("option", "", "Watch with the free camera...");
    first.value = "";
    this.watch.replaceChildren(first);
    for (const { title, choices } of groups ?? []) {
      const group = element("optgroup");
      group.label = title;
      for (const { text, watch } of choices) {
        const option = element("option", "", text);
        option.value = String(this.watchTargets.push(watch) - 1);
        group.append(option);
      }
      this.watch.append(group);
    }
  }

  private updateMarks(quests: readonly QuestView[]): void {
    const marks = questMarks(quests, this.tab);
    const shown = `${this.tab} ${marks.map((m) => m.id).join()}`;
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
    if (!this.window.hidden) drawWorldMap(this.canvas, this.canvas.clientWidth, this.tab, this.explored);
  }
}

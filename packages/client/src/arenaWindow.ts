import { ARENA_LEVELS, ARENA_MODES, DEFAULT_ARENA_SETTINGS, leagueOf, type ArenaInfo, type ArenaMatch, type ArenaSettings, type ClientMessage } from "@prymoris/shared";
import { MODE_TEXTS, durationText, fighterText, insideText, matchKindText, readStake, recordText } from "./arenaText";
import { button, element } from "./dom";

/**
 * The window of the arena board (see Arena in docs/DESIGN.md): the settings of the arena with the own rating, and the
 * match history. While it is open it asks the server again every moment: other players can change the settings too.
 */

const ASK_AGAIN_MS = 2000;
const LEVEL_NAMES = { own: "Own levels", balanced: "Balanced levels" } as const;

export interface ArenaHandlers {
  send(message: ClientMessage): void;
  /** A button was clicked. */
  onClick(): void;
  /** The keyboard goes to the window, so keys held for the game must be released. */
  onFocus(): void;
}

export class ArenaWindow {
  private root = document.querySelector<HTMLElement>("#arena")!;
  private tabs = [...this.root.querySelectorAll<HTMLButtonElement>("[data-arena-tab]")];
  private panels = [...this.root.querySelectorAll<HTMLElement>("[data-arena-panel]")];
  private about = this.root.querySelector<HTMLElement>("#arena-about")!;
  private inside = this.root.querySelector<HTMLElement>("#arena-inside")!;
  private league = this.root.querySelector<HTMLElement>("#arena-league")!;
  private record = this.root.querySelector<HTMLElement>("#arena-record")!;
  private stakeRow = this.root.querySelector<HTMLElement>("#arena-stake-row")!;
  private stake = this.root.querySelector<HTMLInputElement>("#arena-stake")!;
  private matches = this.root.querySelector<HTMLElement>("#arena-matches")!;
  private pageText = this.root.querySelector<HTMLElement>("#arena-page")!;
  private previous = this.root.querySelector<HTMLButtonElement>("#arena-previous")!;
  private next = this.root.querySelector<HTMLButtonElement>("#arena-next")!;
  private modes = ARENA_MODES.map((mode) => ({ mode, el: button("plank small", MODE_TEXTS[mode].name, () => this.change({ mode })) }));
  private levels = ARENA_LEVELS.map((levels) => ({ levels, el: button("plank small", LEVEL_NAMES[levels], () => this.change({ levels })) }));
  private settings: ArenaSettings = DEFAULT_ARENA_SETTINGS;
  private page = 0;
  private timer = 0;
  private handlers: ArenaHandlers;

  constructor(handlers: ArenaHandlers) {
    this.handlers = handlers;
    this.root.querySelector("#arena-modes")!.append(...this.modes.map((m) => m.el));
    this.root.querySelector("#arena-levels")!.append(...this.levels.map((l) => l.el));
    this.root.querySelector(".close")!.addEventListener("click", () => this.close());
    for (const tab of this.tabs) tab.addEventListener("click", () => this.showTab(tab.dataset.arenaTab!));
    this.previous.addEventListener("click", () => this.ask(this.page - 1));
    this.next.addEventListener("click", () => this.ask(this.page + 1));
    this.root.querySelector("#arena-stake-row")!.addEventListener("submit", (e) => {
      e.preventDefault();
      const stake = readStake(this.stake.value);
      this.stake.blur();
      if (stake === null) this.stake.value = String(this.settings.stake);
      else this.change({ stake });
    });
    this.root.addEventListener("focusin", () => handlers.onFocus());
    this.root.addEventListener("click", (e) => {
      const clicked = (e.target as Element).closest("button");
      if (!clicked) return;
      handlers.onClick();
      // A click gives the keyboard back to the game; with the keyboard the button stays selected.
      if (e.detail > 0) clicked.blur();
    });
    // Before the game sees it: Escape leaves the stake first, then closes the window.
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !this.isOpen()) return;
        e.stopImmediatePropagation();
        if (document.activeElement === this.stake) this.stake.blur();
        else this.close();
      },
      { capture: true },
    );
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    this.close();
    this.showTab("settings");
    this.stake.value = "";
    this.root.hidden = false;
    this.ask(0);
    this.timer = window.setInterval(() => this.ask(this.page), ASK_AGAIN_MS);
  }

  close(): void {
    window.clearInterval(this.timer);
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.root.hidden = true;
  }

  /** What the server says; `myName`: the own matches stand out. */
  receive(info: ArenaInfo, myName: string | null): void {
    const { settings, inside } = info;
    this.settings = settings;
    const locked = inside.length > 0;
    for (const { mode, el } of this.modes) {
      el.setAttribute("aria-pressed", String(mode === settings.mode));
      el.disabled = locked;
    }
    for (const { levels, el } of this.levels) {
      el.setAttribute("aria-pressed", String(levels === settings.levels));
      el.disabled = locked || settings.mode === "ranked";
    }
    this.about.textContent = MODE_TEXTS[settings.mode].about;
    this.inside.textContent = insideText(inside);
    this.stakeRow.hidden = settings.mode !== "duel";
    for (const el of this.stakeRow.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")) el.disabled = locked;
    // Not while somebody is typing another one.
    if (document.activeElement !== this.stake) this.stake.value = String(settings.stake);

    const { title, line } = recordText(info.record);
    this.league.textContent = title;
    this.league.style.color = (info.record && leagueOf(info.record)?.color) ?? "";
    this.record.textContent = line;

    this.page = info.page;
    this.pageText.textContent = `Page ${info.page + 1} of ${info.pages}`;
    this.previous.disabled = info.page === 0;
    this.next.disabled = info.page >= info.pages - 1;
    this.matches.replaceChildren(...(info.matches.length > 0 ? info.matches.map((m) => matchRow(m, myName)) : [emptyRow()]));
  }

  private ask(page: number): void {
    this.handlers.send({ type: "arenaAsk", page: Math.max(0, page) });
  }

  private change(change: Partial<ArenaSettings>): void {
    this.handlers.send({ type: "arenaSet", settings: { ...this.settings, ...change } });
    this.ask(this.page);
  }

  private showTab(name: string): void {
    for (const tab of this.tabs) tab.setAttribute("aria-selected", String(tab.dataset.arenaTab === name));
    for (const panel of this.panels) panel.hidden = panel.dataset.arenaPanel !== name;
  }
}

function matchRow(match: ArenaMatch, myName: string | null): HTMLTableRowElement {
  const row = element("tr", match.fighters.some((f) => f.name === myName) ? "mine" : "");
  const fighter = (i: 0 | 1) => element("td", match.winner === i ? "won" : "", fighterText(match.fighters[i]));
  const result = match.winner === null ? "Draw" : match.fighters[match.winner].name;
  const when = new Date(match.endedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  row.append(element("td", "", when), element("td", "", matchKindText(match)), fighter(0), fighter(1), element("td", "", result), element("td", "", durationText(match.durationMs)));
  return row;
}

function emptyRow(): HTMLTableRowElement {
  const cell = element("td", "", "No matches yet.");
  cell.colSpan = 6;
  return element("tr", "", cell);
}

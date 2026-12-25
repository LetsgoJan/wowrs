import { ELEMENT_COLORS, RANKINGS, TOTAL_LEVEL, rankingInfo, type ClientMessage, type LeaderboardRow, type RankingGroup, type ServerMessage } from "@prymoris/shared";
import { progressionButton } from "./progressionButton";

/**
 * The leaderboard window (see Leaderboard in docs/DESIGN.md): the rankings in groups on the left, the chosen one on
 * the right, 25 rows per page, and the own place below it. The server makes the rankings.
 */

type LeaderboardReply = Extract<ServerMessage, { type: "leaderboard" }>;

/** A number of a ranking as it is shown: a play time in hours and minutes, else the number. */
export function rankingValue(ranking: string, value: number): string {
  if (!rankingInfo(ranking).time) return value.toLocaleString("en-US");
  const minutes = Math.floor(value / 60_000);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/** The column headers of a ranking. */
export function leaderboardHeaders(ranking: string): string[] {
  return ranking === TOTAL_LEVEL ? ["#", "Name", "Total level", "Best element"] : ["#", "Name", rankingInfo(ranking).title];
}

/** The cells of a row: rank, name and the number; by total level also the best element with its level. */
export function leaderboardCells(ranking: string, row: LeaderboardRow): string[] {
  const cells = [`${row.rank}`, row.name, rankingValue(ranking, row.value)];
  if (ranking === TOTAL_LEVEL && row.best) cells.push(`${row.best.charAt(0).toUpperCase()}${row.best.slice(1)} ${row.bestLevel}`);
  return cells;
}

/** "You: #12, total level 40", "You: #3, 120". */
export function ownPlaceText(ranking: string, own: LeaderboardRow): string {
  return ranking === TOTAL_LEVEL ? `You: #${own.rank}, total level ${own.value}` : `You: #${own.rank}, ${rankingValue(ranking, own.value)}`;
}

/** The tooltip of the dot before a name. */
export function onlineText(row: LeaderboardRow): string {
  return row.online ? "Online" : "Not online";
}

/** "Page 2 of 5". */
export function leaderboardPageText(page: number, pages: number): string {
  return `Page ${page + 1} of ${pages}`;
}

/** The rankings by group, in the order of the list. */
export function rankingGroups(): { group: RankingGroup; rankings: { id: string; title: string }[] }[] {
  const groups: { group: RankingGroup; rankings: { id: string; title: string }[] }[] = [];
  for (const { id, group, title } of RANKINGS) {
    const last = groups.at(-1);
    if (last?.group === group) last.rankings.push({ id, title });
    else groups.push({ group, rankings: [{ id, title }] });
  }
  return groups;
}

export class LeaderboardWindow {
  private list = document.querySelector<HTMLElement>("#leaderboard-rankings")!;
  private title = document.querySelector<HTMLElement>("#leaderboard-title")!;
  private head = document.querySelector<HTMLElement>("#leaderboard-head")!;
  private body = document.querySelector<HTMLElement>("#leaderboard-rows")!;
  private own = document.querySelector<HTMLElement>("#leaderboard-own")!;
  private pageText = document.querySelector<HTMLElement>("#leaderboard-page")!;
  private previous = document.querySelector<HTMLButtonElement>("#leaderboard-previous")!;
  private next = document.querySelector<HTMLButtonElement>("#leaderboard-next")!;
  private page = 0;
  private ranking = TOTAL_LEVEL;
  private inGame = false;
  private send: (message: ClientMessage) => void;
  private onProgression: (name: string) => void;

  /** `onProgression`: the progression board of a player is asked for. */
  constructor(send: (message: ClientMessage) => void, onProgression: (name: string) => void) {
    this.send = send;
    this.onProgression = onProgression;
    this.previous.addEventListener("click", () => this.ask(this.page - 1));
    this.next.addEventListener("click", () => this.ask(this.page + 1));
    for (const { group, rankings } of rankingGroups()) {
      const heading = document.createElement("h4");
      heading.textContent = group;
      this.list.append(heading);
      for (const { id, title } of rankings) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.ranking = id;
        button.textContent = title;
        button.addEventListener("click", () => this.choose(id));
        this.list.append(button);
      }
    }
  }

  /** The window opened: show Total level as it is now. On the title screen there is no server to ask. */
  opened(inGame: boolean): void {
    this.inGame = inGame;
    this.list.scrollTop = 0;
    this.choose(TOTAL_LEVEL);
  }

  receive(msg: LeaderboardReply): void {
    if (msg.ranking !== this.ranking) return; // an answer to a ranking that is no longer chosen
    this.page = msg.page;
    this.body.replaceChildren(...msg.rows.map((row) => this.row(row, msg.own?.name === row.name)));
    if (msg.rows.length === 0) {
      const empty = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = leaderboardHeaders(this.ranking).length + 1;
      cell.textContent = "Nobody yet.";
      empty.append(cell);
      this.body.append(empty);
    }
    this.pageText.textContent = leaderboardPageText(msg.page, msg.pages);
    this.previous.disabled = msg.page === 0;
    this.next.disabled = msg.page >= msg.pages - 1;
    this.own.textContent = msg.own ? ownPlaceText(this.ranking, msg.own) : "";
  }

  choose(ranking: string): void {
    this.ranking = ranking;
    for (const button of this.list.querySelectorAll<HTMLButtonElement>("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.ranking === ranking));
    }
    this.title.textContent = rankingInfo(ranking).title;
    this.head.replaceChildren(
      ...leaderboardHeaders(ranking).map((text) => {
        const th = document.createElement("th");
        th.textContent = text;
        return th;
      }),
      document.createElement("td"), // above the buttons
    );
    this.body.replaceChildren();
    this.own.textContent = "";
    this.pageText.textContent = this.inGame ? "" : "Join the game to see the leaderboard.";
    this.previous.disabled = this.next.disabled = true;
    if (this.inGame) this.ask(0);
  }

  private ask(page: number): void {
    this.send({ type: "leaderboard", page: Math.max(0, page), ranking: this.ranking });
  }

  private row(row: LeaderboardRow, mine: boolean): HTMLTableRowElement {
    const tr = document.createElement("tr");
    if (mine) tr.className = "mine";
    leaderboardCells(this.ranking, row).forEach((text, i) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (i === 1) {
        const dot = document.createElement("span");
        dot.className = `leaderboard-dot${row.online ? " online" : ""}`;
        dot.title = onlineText(row);
        td.prepend(dot);
      }
      if (i === 3 && row.best) td.style.color = ELEMENT_COLORS[row.best];
      tr.append(td);
    });
    const last = document.createElement("td");
    last.append(progressionButton(row.name, this.onProgression));
    tr.append(last);
    return tr;
  }
}

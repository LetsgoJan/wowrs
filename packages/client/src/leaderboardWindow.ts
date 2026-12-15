import { ELEMENT_COLORS, type ClientMessage, type LeaderboardRow, type ServerMessage } from "@wowrs/shared";

/**
 * The leaderboard window (see Leaderboard in docs/DESIGN.md): every character ranked by total level,
 * 25 per page, and the own place below the list. The server makes the ranking.
 */

type LeaderboardReply = Extract<ServerMessage, { type: "leaderboard" }>;

/** The cells of a row: rank, name, total level and the best element with its level. */
export function leaderboardCells(row: LeaderboardRow): [string, string, string, string] {
  const element = row.best.charAt(0).toUpperCase() + row.best.slice(1);
  return [`${row.rank}`, row.name, `${row.totalLevel}`, `${element} ${row.bestLevel}`];
}

/** "Page 2 of 5". */
export function leaderboardPageText(page: number, pages: number): string {
  return `Page ${page + 1} of ${pages}`;
}

export class LeaderboardWindow {
  private body = document.querySelector<HTMLElement>("#leaderboard-rows")!;
  private own = document.querySelector<HTMLElement>("#leaderboard-own")!;
  private pageText = document.querySelector<HTMLElement>("#leaderboard-page")!;
  private previous = document.querySelector<HTMLButtonElement>("#leaderboard-previous")!;
  private next = document.querySelector<HTMLButtonElement>("#leaderboard-next")!;
  private page = 0;
  private send: (message: ClientMessage) => void;

  constructor(send: (message: ClientMessage) => void) {
    this.send = send;
    this.previous.addEventListener("click", () => this.ask(this.page - 1));
    this.next.addEventListener("click", () => this.ask(this.page + 1));
  }

  /** The window opened: show the first page as it is now. On the title screen there is no server to ask. */
  opened(inGame: boolean): void {
    this.body.replaceChildren();
    this.own.textContent = "";
    this.pageText.textContent = inGame ? "" : "Join the game to see the leaderboard.";
    this.previous.disabled = this.next.disabled = true;
    if (inGame) this.ask(0);
  }

  receive(msg: LeaderboardReply): void {
    this.page = msg.page;
    this.body.replaceChildren(...msg.rows.map((row) => this.row(row, msg.own?.name === row.name)));
    if (msg.rows.length === 0) {
      const empty = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 4;
      cell.textContent = "Nobody yet.";
      empty.append(cell);
      this.body.append(empty);
    }
    this.pageText.textContent = leaderboardPageText(msg.page, msg.pages);
    this.previous.disabled = msg.page === 0;
    this.next.disabled = msg.page >= msg.pages - 1;
    this.own.textContent = msg.own ? `You: #${msg.own.rank}, total level ${msg.own.totalLevel}` : "";
  }

  private ask(page: number): void {
    this.send({ type: "leaderboard", page: Math.max(0, page) });
  }

  private row(row: LeaderboardRow, mine: boolean): HTMLTableRowElement {
    const tr = document.createElement("tr");
    if (mine) tr.className = "mine";
    leaderboardCells(row).forEach((text, i) => {
      const td = document.createElement("td");
      td.textContent = text;
      if (i === 3) td.style.color = ELEMENT_COLORS[row.best];
      tr.append(td);
    });
    return tr;
  }
}

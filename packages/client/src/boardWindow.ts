import {
  BOARD_COMMENT_MAX,
  BOARD_LISTS_OF,
  BOARD_TEXT_MAX,
  BOARD_TITLE_MAX,
  NEWS_TEXT_MAX,
  isImplementedList,
  isNewsTab,
  type BoardComment,
  type BoardKind,
  type BoardItem,
  type BoardList,
  type BoardReply,
  type BoardRequest,
  type BoardRole,
  type BoardSort,
} from "@prymoris/shared";
import { ageText, boardTitle, canPost, commentsText, emptyText, implementedText, listName, roleText, scoreText, voteAfterClick } from "./boardText";
import { button, element } from "./dom";

/**
 * The window of the dev board, the news board and the boss boards (see Dev board, News board and Boss boards in docs/DESIGN.md): a list of
 * posts, one post with its comments, or the form for a new post (or, on the news board, for changing one). It shows
 * what the server sends and asks for the rest. The news board has other tabs, and no votes or sorting.
 */

type View = "list" | "item" | "new";

export interface BoardHandlers {
  send(message: BoardRequest): void;
  /** A button was clicked. */
  onClick(): void;
  /** The keyboard goes to the window, so keys held for the game must be released. */
  onFocus(): void;
}

export class BoardWindow {
  private root = document.querySelector<HTMLElement>("#board")!;
  private heading = this.root.querySelector<HTMLElement>("h2")!;
  private tabBar = this.root.querySelector<HTMLElement>("#board-tabs")!;
  private tabs: HTMLButtonElement[] = [];
  private sortBar = this.root.querySelector<HTMLElement>("#board-sorts")!;
  private submit = this.root.querySelector<HTMLButtonElement>("#board-new-submit")!;
  private message = this.root.querySelector<HTMLElement>("#board-message")!;
  private views: Record<View, HTMLElement> = {
    list: this.root.querySelector<HTMLElement>("#board-list")!,
    item: this.root.querySelector<HTMLElement>("#board-item")!,
    new: this.root.querySelector<HTMLElement>("#board-new")!,
  };
  private role = this.root.querySelector<HTMLElement>("#board-role")!;
  private sorts = [...this.root.querySelectorAll<HTMLButtonElement>("[data-board-sort]")];
  private newButton = this.root.querySelector<HTMLButtonElement>("#board-new-button")!;
  private items = this.root.querySelector<HTMLElement>("#board-items")!;
  private post = this.root.querySelector<HTMLElement>("#board-post")!;
  private comments = this.root.querySelector<HTMLElement>("#board-comments")!;
  private commentForm = this.root.querySelector<HTMLFormElement>("#board-comment")!;
  private commentText = this.commentForm.querySelector<HTMLTextAreaElement>("textarea")!;
  private newForm = this.root.querySelector<HTMLFormElement>("#board-new")!;
  private newTitle = this.newForm.querySelector<HTMLInputElement>("input")!;
  private newText = this.newForm.querySelector<HTMLTextAreaElement>("textarea")!;

  private handlers: BoardHandlers;
  private kind: BoardKind = "dev";
  private tab: BoardList = "dev";
  /** The post of the news that the form changes; null: the form makes a new post. */
  private editing: number | null = null;
  private sort: BoardSort = "top";
  private page = 0;
  private view: View = "list";
  /** The post that is open or asked for. */
  private itemId: number | null = null;
  /** The post of which the comment in the form is. */
  private draftFor: number | null = null;

  constructor(handlers: BoardHandlers) {
    this.handlers = handlers;
    this.newTitle.maxLength = BOARD_TITLE_MAX;

    this.commentText.maxLength = BOARD_COMMENT_MAX;

    this.root.querySelector(".close")!.addEventListener("click", () => this.close());
    this.setKind("dev");
    for (const sort of this.sorts) {
      sort.addEventListener("click", () => {
        this.sort = sort.dataset.boardSort as BoardSort;
        this.showList();
      });
    }
    this.newButton.addEventListener("click", () => {
      if (this.editing !== null) this.newForm.reset();
      this.editing = null;
      this.submit.textContent = "Post";
      this.show("new");
      this.newTitle.focus();
    });
    for (const back of this.root.querySelectorAll(".board-back")) back.addEventListener("click", () => this.backToList());
    this.newForm.addEventListener("submit", (e) => {
      e.preventDefault();
      this.tell("");
      if (this.editing !== null) {
        this.handlers.send({ type: "boardEdit", item: this.editing, title: this.newTitle.value, text: this.newText.value });
        return;
      }
      if (isImplementedList(this.tab)) return; // nobody posts there
      this.handlers.send({ type: "boardPost", tab: this.tab, title: this.newTitle.value, text: this.newText.value });
    });
    this.commentForm.addEventListener("submit", (e) => {
      e.preventDefault();
      this.tell("");
      if (this.itemId !== null) this.handlers.send({ type: "boardComment", item: this.itemId, text: this.commentText.value });
    });

    this.root.addEventListener("focusin", () => this.handlers.onFocus());
    this.root.addEventListener("click", (e) => {
      const clicked = (e.target as Element).closest("button");
      if (!clicked) return;
      this.handlers.onClick();
      // A click gives the keyboard back to the game; with the keyboard the button stays selected.
      if (e.detail > 0) clicked.blur();
    });
    // Before the game sees it: Escape leaves a text field first, then closes the window.
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !this.isOpen()) return;
        e.stopImmediatePropagation();
        const active = document.activeElement;
        if ((active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) && this.root.contains(active)) active.blur();
        else this.close();
      },
      { capture: true },
    );
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  close(): void {
    if (!this.isOpen()) return;
    this.hide();
    this.handlers.send({ type: "boardClose" });
  }

  /** Another player, or none: closes it and forgets what was typed. */
  reset(): void {
    this.hide();
    this.newForm.reset();
    this.commentForm.reset();
    this.draftFor = null;
    this.editing = null;
    this.setKind("dev");
    this.sort = "top";
  }

  /** Asks again for what it shows, e.g. because a guest is an account now. */
  reload(): void {
    if (!this.isOpen()) return;
    if (this.view === "item" && this.itemId !== null) this.handlers.send({ type: "boardOpen", item: this.itemId });
    else if (this.view === "list") this.askList();
  }

  receive(msg: BoardReply): void {
    if (msg.type === "board") {
      if (msg.board !== this.kind) {
        // Another board: what was typed for the other one is gone.
        this.newForm.reset();
        this.commentForm.reset();
        this.draftFor = null;
        this.editing = null;
        this.setKind(msg.board);
      }
      this.root.hidden = false;
      this.items.replaceChildren();
      this.showList();
      return;
    }
    if (!this.isOpen()) return;
    switch (msg.type) {
      case "boardItems":
        if (this.view === "list" && msg.tab === this.tab && msg.sort === this.sort && msg.page === this.page) this.drawList(msg);
        break;
      case "boardItem":
        if (this.view === "item" && msg.item.id === this.itemId) this.drawItem(msg.item, msg.text, msg.comments, msg.role);
        break;
      case "boardVoted":
        for (const votes of this.root.querySelectorAll<HTMLElement>(`.votes[data-item="${msg.item}"]`)) fillVotes(votes, msg.score, msg.ownVote);
        break;
      case "boardDone":
        if (msg.done === "post") {
          this.newForm.reset();
          this.openItem(msg.item, false); // the server shows it right away
        } else if (msg.done === "edit") {
          if (msg.item !== this.editing) break;
          this.newForm.reset();
          this.editing = null;
          this.openItem(msg.item);
        } else if (msg.item === this.draftFor) {
          this.commentForm.reset();
        }
        break;
      case "boardGone":
        if (this.view === "item" && msg.item !== this.itemId) break;
        this.showList();
        this.tell("This post is deleted.");
        break;
      case "boardError":
        this.tell(msg.text);
        break;
    }
  }

  /** Shows the tabs of this board, and opens its first one next time. */
  private setKind(kind: BoardKind): void {
    this.kind = kind;
    this.heading.textContent = boardTitle(kind);
    this.root.ariaLabel = boardTitle(kind);
    this.tabs = BOARD_LISTS_OF[kind].map((list) => {
      const tab = button("", listName(list), () => this.showList(list));
      tab.role = "tab";
      tab.dataset.boardTab = list;
      return tab;
    });
    this.tabBar.replaceChildren(...this.tabs);
    this.sortBar.hidden = kind === "news";
    this.newText.maxLength = kind === "news" ? NEWS_TEXT_MAX : BOARD_TEXT_MAX;
    this.tab = BOARD_LISTS_OF[kind][0];
    this.items.replaceChildren();
  }

  /** The form, filled in with a post of the news to change. */
  private showEdit(item: BoardItem, text: string): void {
    this.editing = item.id;
    this.submit.textContent = "Save";
    this.show("new");
    this.newTitle.value = item.title;
    this.newText.value = text;
    this.newTitle.focus();
  }

  private hide(): void {
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.root.hidden = true;
    this.itemId = null;
  }

  private tell(text: string): void {
    this.message.textContent = text;
  }

  private show(view: View): void {
    this.view = view;
    this.tell("");
    if (view !== "item") this.itemId = null;
    for (const [name, el] of Object.entries(this.views)) el.hidden = name !== view;
  }

  /** The first page of a tab. */
  private showList(tab: BoardList = this.tab): void {
    if (tab !== this.tab) this.items.replaceChildren();
    this.tab = tab;
    this.page = 0;
    for (const t of this.tabs) t.setAttribute("aria-selected", String(t.dataset.boardTab === tab));
    for (const s of this.sorts) s.setAttribute("aria-pressed", String(s.dataset.boardSort === this.sort));
    this.show("list");
    this.views.list.scrollTop = 0;
    this.askList();
  }

  /** The list as it was, on the same page and the same place. */
  private backToList(): void {
    this.show("list");
    this.askList();
  }

  private askList(): void {
    this.handlers.send({ type: "boardList", tab: this.tab, sort: this.sort, page: this.page });
  }

  private turnPage(change: 1 | -1): void {
    this.page += change;
    this.views.list.scrollTop = 0;
    this.askList();
  }

  private openItem(id: number, ask = true): void {
    this.show("item");
    this.itemId = id;
    this.post.replaceChildren();
    this.comments.replaceChildren();
    this.commentForm.hidden = true;
    if (this.draftFor !== id) this.commentForm.reset();
    this.draftFor = id;
    this.views.item.scrollTop = 0;
    if (ask) this.handlers.send({ type: "boardOpen", item: id });
  }

  private drawList({ items, more, role, votes }: Extract<BoardReply, { type: "boardItems" }>): void {
    this.role.textContent = roleText(role, votes, this.tab);
    this.newButton.hidden = !canPost(role, this.tab);
    const rows = items.map((item) => {
      const row = element(
        "li",
        "board-row",
        ...this.votesOf(item, role),
        element("div", "board-text", button("board-title", item.title, () => this.openItem(item.id)), byline(item, commentsText(item.comments)), ...implementedLine(item)),
      );
      // The whole row opens the post, except its arrows (and the title, which does so itself).
      row.addEventListener("click", (e) => {
        if (!(e.target as Element).closest(".votes, button")) this.openItem(item.id);
      });
      return row;
    });
    const pages = element("div", "board-pages");
    if (this.page > 0) pages.append(button("help-link", "‹ Previous", () => this.turnPage(-1)));
    if (more) pages.append(button("help-link", "Next ›", () => this.turnPage(1)));
    const empty = element("li", "board-empty", emptyText(this.tab));
    this.items.replaceChildren(element("ol", "", ...(rows.length > 0 ? rows : [empty])), pages);
  }

  private drawItem(item: BoardItem, text: string, comments: readonly BoardComment[], role: BoardRole): void {
    const head = byline(item);
    const implemented = item.implementedAge !== null;
    if (item.canEdit) head.append(button("help-link", "Edit", () => this.showEdit(item, text)));
    if (role === "dev" && !isNewsTab(item.tab)) {
      head.append(button("help-link", implemented ? "Mark as not implemented" : "Mark as implemented", () => this.handlers.send({ type: "boardImplemented", item: item.id, implemented: !implemented })));
    }
    if (item.canDelete) head.append(deleteButton(() => this.handlers.send({ type: "boardDelete", item: item.id })));
    this.post.replaceChildren(
      ...this.votesOf(item, role),
      element("div", "board-text", element("h3", "", item.title), head, ...implementedLine(item), ...(text ? [element("p", "board-body", text)] : [])),
    );
    const list = comments.map((c) => {
      const by = byline(c);
      if (c.afterImplemented) by.append(element("span", "board-after", "After implementation"));
      if (c.canDelete) by.append(deleteButton(() => this.handlers.send({ type: "boardDeleteComment", comment: c.id })));
      return element("li", "", by, element("p", "board-body", c.text));
    });
    this.comments.replaceChildren(element("h4", "", commentsText(item.comments)), element("ol", "", ...list));
    this.commentForm.hidden = role === "guest";
  }

  /** The votes of a post, or nothing on the news board. */
  private votesOf(item: BoardItem, role: BoardRole): HTMLElement[] {
    return isNewsTab(item.tab) ? [] : [this.votes(item, role)];
  }

  /** The score of a post between its two arrows; only the score when it is implemented. */
  private votes(item: BoardItem, role: BoardRole): HTMLElement {
    const votes = element("div", "votes");
    votes.dataset.item = String(item.id);
    const arrow = (vote: 1 | -1) => {
      const el = button(vote === 1 ? "up" : "down", vote === 1 ? "▲" : "▼", () => {
        const current = Number(votes.dataset.vote) as 1 | 0 | -1;
        this.handlers.send({ type: "boardVote", item: item.id, vote: voteAfterClick(current, vote) });
      });
      el.ariaLabel = vote === 1 ? "Vote up" : "Vote down";
      el.disabled = role === "guest";
      return el;
    };
    if (item.implementedAge === null) votes.append(arrow(1), element("b"), arrow(-1));
    else votes.append(element("b"), element("small", "", "votes"));
    fillVotes(votes, item.score, item.ownVote);
    return votes;
  }
}

function fillVotes(votes: HTMLElement, score: number, ownVote: number): void {
  votes.dataset.vote = String(ownVote);
  const number = votes.querySelector("b")!;
  number.textContent = scoreText(score);
  number.title = score.toLocaleString("en-US");
  votes.querySelector(".up")?.setAttribute("aria-pressed", String(ownVote === 1));
  votes.querySelector(".down")?.setAttribute("aria-pressed", String(ownVote === -1));
}

/** When it was implemented, if it is. */
function implementedLine({ implementedAge }: BoardItem): HTMLElement[] {
  return implementedAge === null ? [] : [element("div", "board-implemented", `✔ ${implementedText(implementedAge)}`)];
}

/** Who wrote it and how long ago, and what comes after that. */
function byline({ author, byDev, age }: { author: string; byDev: boolean; age: number }, ...more: string[]): HTMLElement {
  return element(
    "div",
    "board-by",
    element("b", "", author),
    ...(byDev ? [element("span", "board-dev", "DEV")] : []),
    element("span", "", [ageText(age), ...more].join(" · ")),
  );
}

/** Asks once more before it deletes. */
function deleteButton(onDelete: () => void): HTMLButtonElement {
  let sure = false;
  const el = button("help-link", "Delete", () => {
    if (sure) {
      onDelete();
      return;
    }
    sure = true;
    el.textContent = "Delete it for good?";
  });
  return el;
}

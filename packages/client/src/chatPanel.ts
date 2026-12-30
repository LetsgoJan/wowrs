import type { ChatLine, ChatNewsKind } from "@prymoris/shared";
import { CHAT_LINE_HEIGHT, CHAT_ROWS, atBottom, chatLayout, chatLineParts, chatTime, headerText, touchChatLayout, type ChatBox } from "./chatBox";
import { touchMode } from "./touchMode";

/**
 * The chat box on the page (see Interface in docs/DESIGN.md): its lines are text, so they can be selected with the mouse
 * and copied. The mouse wheel scrolls them; while reading back a new line does not move them. The gear in its bar opens
 * the window with the chat settings.
 */
export class ChatPanel {
  private root = document.querySelector<HTMLElement>("#chat")!;
  private header = document.querySelector<HTMLButtonElement>("#chat-header")!;
  private title = document.querySelector<HTMLElement>("#chat-title")!;
  private list = document.querySelector<HTMLElement>("#chat-lines")!;
  readonly input = document.querySelector<HTMLInputElement>("#chat-input")!;
  private box: ChatBox;

  /** `onToggle`: the bar was clicked (it collapses or expands the box); `onSettings`: the gear was. */
  constructor(box: ChatBox, onToggle: () => void, onSettings: () => void) {
    this.box = box;
    this.list.style.maxHeight = `${CHAT_ROWS * CHAT_LINE_HEIGHT}px`;
    this.header.addEventListener("click", (e) => {
      onToggle();
      // A click gives the keyboard back to the game.
      if (e.detail > 0) this.header.blur();
    });
    const gear = document.querySelector<HTMLButtonElement>("#chat-settings-button")!;
    gear.addEventListener("click", (e) => {
      onSettings();
      if (e.detail > 0) gear.blur();
    });
    for (const input of document.querySelectorAll<HTMLInputElement>("#chat-settings [data-news]")) {
      const kind = input.dataset.news as ChatNewsKind;
      input.checked = box.showsNews(kind);
      input.addEventListener("change", () => {
        box.setNews(kind, input.checked);
        this.showLines();
        // Clicked with the mouse: the keyboard goes back to the game.
        if (!input.matches(":focus-visible")) input.blur();
      });
    }
    this.showLines();
  }

  /** Whether the player is typing a message. */
  get typing(): boolean {
    return document.activeElement === this.input;
  }

  /** In the game it shows; on the title screen not, and on a touch screen only expanded (a button does that). Hidden too while a screen of the game lies over it (not while typing). */
  show(inGame: boolean, covered: boolean): void {
    const shown = inGame && !(touchMode.on && this.box.collapsed);
    // With fingers there is no key to open the line to type in: it is always there.
    this.input.hidden = !touchMode.on && !this.typing;
    // While it was hidden it could not scroll: now it can.
    if (shown && this.root.hidden) {
      this.root.hidden = false;
      this.toNewest();
    }
    this.root.hidden = !shown;
    this.root.style.visibility = covered && !this.typing ? "hidden" : "";
  }

  /** Where it goes on a screen of this size. */
  place(screenWidth: number, screenHeight: number): void {
    if (touchMode.on) {
      const { left, width, top } = touchChatLayout(screenWidth);
      Object.assign(this.root.style, { left: `${left}px`, width: `${width}px`, top: `${top}px`, bottom: "auto" });
      return;
    }
    const { left, width, bottom } = chatLayout(screenWidth, screenHeight);
    Object.assign(this.root.style, { left: `${left}px`, width: `${width}px`, top: "auto", bottom: `${screenHeight - bottom}px` });
  }

  /** The box on the screen, or null when it does not show. */
  rect(): DOMRect | null {
    return this.root.hidden ? null : this.root.getBoundingClientRect();
  }

  /** All lines anew (after joining), at the newest. */
  showLines(): void {
    this.list.replaceChildren(...this.box.lines.map(lineElement));
    this.toNewest();
    this.update();
  }

  /** A line that was added to the box, with how many of the oldest went. A player reading back stays where it is. */
  added(line: ChatLine, gone: number): void {
    const { list } = this;
    const stay = !atBottom(list.scrollTop, list.scrollHeight, list.clientHeight);
    const before = list.scrollHeight;
    for (let i = 0; i < gone && list.firstChild; i++) list.firstChild.remove();
    const removed = before - list.scrollHeight;
    if (this.box.shows(line)) list.append(lineElement(line));
    if (stay) list.scrollTop -= removed;
    else this.toNewest();
    this.update();
  }

  /** Scrolls down to the newest line. */
  toNewest(): void {
    this.list.scrollTop = this.list.scrollHeight;
  }

  /** The bar and whether the lines show (after collapsing, expanding or a new line). */
  update(): void {
    const { collapsed, unread } = this.box;
    this.title.textContent = headerText(unread);
    this.header.classList.toggle("unread", unread > 0);
    this.header.setAttribute("aria-expanded", String(!collapsed));
    const wasHidden = this.list.hidden;
    this.list.hidden = collapsed || this.box.lines.length === 0;
    if (wasHidden && !this.list.hidden) this.toNewest();
  }
}

function lineElement(line: ChatLine): HTMLElement {
  const { name, text, color } = chatLineParts(line);
  const el = document.createElement("div");
  el.className = "chat-line";
  el.style.color = color;
  if (line.at !== undefined) {
    const time = document.createElement("span");
    time.className = "chat-time";
    time.textContent = `${chatTime(line.at, Date.now())} `;
    el.append(time);
  }
  if (name) {
    const b = document.createElement("b");
    b.textContent = name.text;
    b.style.color = name.color;
    el.append(b);
  }
  el.append(text);
  return el;
}

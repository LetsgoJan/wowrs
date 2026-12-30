import { CHAT_HISTORY, ELEMENT_COLORS, chatNewsKind, type ChatLine, type ChatNewsKind } from "@prymoris/shared";
import { spellButtonsLeft } from "./elementBar";

/**
 * The chat box (see Interface in docs/DESIGN.md): bottom left, the last lines of the global chat with the newest at the
 * bottom, a bar to collapse it, and the line to type in while it is open. The lines are text on the page, so they can
 * be selected and copied; this is what it keeps and how a line looks (chatPanel.ts puts it on the page).
 */

const MARGIN = 12;
const MAX_WIDTH = 380;
const MIN_WIDTH = 220;
/** It shows this many rows of text before it scrolls. */
export const CHAT_ROWS = 8;
export const CHAT_LINE_HEIGHT = 18;
const SYSTEM_COLOR = "#ffd54f";
const TEXT_COLOR = "#ffffff";

const COLLAPSED_KEY = "prymoris-chat-collapsed";

/** Where the browser remembers whether the chat shows each kind of news. */
const NEWS_KEYS: Record<ChatNewsKind, string> = { player: "prymoris-chat-players-join", guest: "prymoris-chat-guests-join", death: "prymoris-chat-deaths" };

type ChatStorage = Pick<Storage, "getItem" | "setItem">;

/** The state of the chat box: the last lines, whether it is collapsed (remembered in the browser), and the messages that came in since then. */
export class ChatBox {
  collapsed: boolean;
  /** Messages of players that came in while the box was collapsed. */
  unread = 0;
  /** The chat settings: whether each kind of news shows (remembered in the browser). */
  private news: Record<ChatNewsKind, boolean>;
  private storage: () => ChatStorage;
  private kept: ChatLine[] = [];

  constructor(storage: () => ChatStorage) {
    this.storage = storage;
    this.collapsed = load(storage, COLLAPSED_KEY, false);
    const shown = (kind: ChatNewsKind) => load(storage, NEWS_KEYS[kind], true);
    this.news = { player: shown("player"), guest: shown("guest"), death: shown("death") };
  }

  /** Those of the last CHAT_HISTORY lines that show, the oldest first. */
  get lines(): readonly ChatLine[] {
    return this.kept.filter((line) => this.shows(line));
  }

  /** Does this line show, by the chat settings? Lines that do not are kept: they are back when the setting is. */
  shows(line: ChatLine): boolean {
    const kind = chatNewsKind(line);
    return kind === null || this.news[kind];
  }

  showsNews(kind: ChatNewsKind): boolean {
    return this.news[kind];
  }

  setNews(kind: ChatNewsKind, show: boolean): void {
    this.news[kind] = show;
    save(this.storage, NEWS_KEYS[kind], show);
  }

  /** The lines sent when joining: they are not new. */
  history(lines: readonly ChatLine[]): void {
    for (const line of lines) this.push(line);
  }

  /** A new line; how many of the oldest lines that show went to make room for it. */
  add(line: ChatLine): number {
    if (this.collapsed && line.kind === "player") this.unread++;
    return this.push(line);
  }

  clear(): void {
    this.kept = [];
    this.unread = 0;
  }

  setCollapsed(collapsed: boolean): void {
    if (this.collapsed === collapsed) return;
    this.collapsed = collapsed;
    this.unread = 0;
    save(this.storage, COLLAPSED_KEY, collapsed);
  }

  private push(line: ChatLine): number {
    this.kept.push(line);
    const gone = Math.max(0, this.kept.length - CHAT_HISTORY);
    return this.kept.splice(0, gone).filter((old) => this.shows(old)).length;
  }
}

function load(storage: () => ChatStorage, key: string, fallback: boolean): boolean {
  try {
    const saved = storage().getItem(key);
    return saved === null ? fallback : saved === "yes";
  } catch {
    return fallback; // the browser blocks storage
  }
}

function save(storage: () => ChatStorage, key: string, value: boolean): void {
  try {
    storage().setItem(key, value ? "yes" : "no");
  } catch {
    // The browser blocks storage: it only lasts as long as this visit.
  }
}

/** On a touch screen: at the top, right of the stats panel and left of the menu, so the keyboard on the screen does not cover it. */
export function touchChatLayout(screenWidth: number): { left: number; width: number; top: number } {
  const left = 240;
  return { left, width: Math.max(MIN_WIDTH, Math.min(320, screenWidth - left - 72)), top: 8 };
}

/** Where the chat box goes: bottom left, up to 380 wide but never over the buttons of the combat styles and spells. */
export function chatLayout(screenWidth: number, screenHeight: number): { left: number; width: number; bottom: number } {
  const width = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, spellButtonsLeft(screenWidth) - 2 * MARGIN));
  return { left: MARGIN, width, bottom: screenHeight - MARGIN };
}

/** How a line looks: a message starts with "Name:" in bold, in the color of the sender's element; news (who joined, left or died) is yellow. */
export function chatLineParts(line: ChatLine): { name?: { text: string; color: string }; text: string; color: string } {
  if (line.kind === "system") return { text: line.text, color: SYSTEM_COLOR };
  return { name: { text: `${line.name}:`, color: ELEMENT_COLORS[line.element] }, text: ` ${line.text}`, color: TEXT_COLOR };
}

const two = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** When a line came in, on the clock of the player: "14:05", or "28 Dec 14:05" when that was not today. */
export function chatTime(at: number, now: number): string {
  const [then, today] = [new Date(at), new Date(now)];
  const time = `${two(then.getHours())}:${two(then.getMinutes())}`;
  return then.toDateString() === today.toDateString() ? time : `${then.getDate()} ${MONTHS[then.getMonth()]} ${time}`;
}

/** The bar on top of the chat box: "Chat", with the number of new messages while it is collapsed. */
export function headerText(unread: number): string {
  return unread > 0 ? `Chat (${unread} new)` : "Chat";
}

/** Whether a scrolled list is at its bottom (within a pixel or two), so new lines should keep it there. */
export function atBottom(scrollTop: number, scrollHeight: number, clientHeight: number): boolean {
  return scrollHeight - scrollTop - clientHeight <= 2;
}

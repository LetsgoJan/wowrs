import { CHAT_HISTORY, ELEMENT_COLORS, joinLeaveKind, type ChatLine } from "@wowrs/shared";
import { ELEMENT_BAR_RADIUS } from "./elementBar";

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
/** The elemental spells at the bottom center are this wide (7 balls with gaps). */
const ELEMENT_BAR_WIDTH = 7 * ELEMENT_BAR_RADIUS * 2 + 6 * 12;

const COLLAPSED_KEY = "wowrs-chat-collapsed";

/** Whose joining and leaving the chat can show: that of players with an account, and that of guests. */
export type JoinLeaveKind = "player" | "guest";
const JOIN_LEAVE_KEYS: Record<JoinLeaveKind, string> = { player: "wowrs-chat-players-join", guest: "wowrs-chat-guests-join" };

type ChatStorage = Pick<Storage, "getItem" | "setItem">;

/** The state of the chat box: the last lines, whether it is collapsed (remembered in the browser), and the messages that came in since then. */
export class ChatBox {
  collapsed: boolean;
  /** Messages of players that came in while the box was collapsed. */
  unread = 0;
  /** The chat settings: whether lines that somebody joined or left show (remembered in the browser). */
  private joinLeave: Record<JoinLeaveKind, boolean>;
  private storage: () => ChatStorage;
  private kept: ChatLine[] = [];

  constructor(storage: () => ChatStorage) {
    this.storage = storage;
    this.collapsed = load(storage, COLLAPSED_KEY, false);
    this.joinLeave = { player: load(storage, JOIN_LEAVE_KEYS.player, true), guest: load(storage, JOIN_LEAVE_KEYS.guest, true) };
  }

  /** Those of the last CHAT_HISTORY lines that show, the oldest first. */
  get lines(): readonly ChatLine[] {
    return this.kept.filter((line) => this.shows(line));
  }

  /** Does this line show, by the chat settings? Lines that do not are kept: they are back when the setting is. */
  shows(line: ChatLine): boolean {
    const kind = joinLeaveKind(line);
    return kind === null || this.joinLeave[kind];
  }

  showsJoinLeave(kind: JoinLeaveKind): boolean {
    return this.joinLeave[kind];
  }

  setJoinLeave(kind: JoinLeaveKind, show: boolean): void {
    this.joinLeave[kind] = show;
    save(this.storage, JOIN_LEAVE_KEYS[kind], show);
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

/** Where the chat box goes: bottom left, up to 380 wide but never over the elemental spells. */
export function chatLayout(screenWidth: number, screenHeight: number): { left: number; width: number; bottom: number } {
  const spellsLeft = (screenWidth - ELEMENT_BAR_WIDTH) / 2;
  const width = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, spellsLeft - 2 * MARGIN));
  return { left: MARGIN, width, bottom: screenHeight - MARGIN };
}

/** How a line looks: a message starts with "Name:" in bold, in the color of the sender's element; join and leave lines are yellow. */
export function chatLineParts(line: ChatLine): { name?: { text: string; color: string }; text: string; color: string } {
  if (line.kind === "system") return { text: line.text, color: SYSTEM_COLOR };
  return { name: { text: `${line.name}:`, color: ELEMENT_COLORS[line.element] }, text: ` ${line.text}`, color: TEXT_COLOR };
}

/** The bar on top of the chat box: "Chat", with the number of new messages while it is collapsed. */
export function headerText(unread: number): string {
  return unread > 0 ? `Chat (${unread} new)` : "Chat";
}

/** Whether a scrolled list is at its bottom (within a pixel or two), so new lines should keep it there. */
export function atBottom(scrollTop: number, scrollHeight: number, clientHeight: number): boolean {
  return scrollHeight - scrollTop - clientHeight <= 2;
}

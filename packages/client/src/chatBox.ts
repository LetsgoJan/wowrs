import { CHAT_HISTORY, ELEMENT_COLORS, type ChatLine } from "@wowrs/shared";
import { ELEMENT_BAR_RADIUS } from "./elementBar";
import { wrapText } from "./speechBubbles";

/**
 * The chat box (see Interface in docs/DESIGN.md): bottom left, 8 rows of the global chat with
 * the newest at the bottom, a bar to collapse it, and room for the line to type in while it is open.
 */

const MARGIN = 12;
const PADDING = 8;
const LINE_HEIGHT = 18;
const MAX_WIDTH = 380;
const MIN_WIDTH = 220;
export const CHAT_ROWS = 8;
export const CHAT_INPUT_HEIGHT = 26;
export const CHAT_HEADER_HEIGHT = 22;
/** A notch of most mouse wheels is 100 pixels: 3 rows. */
const WHEEL_PIXELS_PER_ROW = 100 / 3;
const FONT = "14px system-ui, sans-serif";
const NAME_FONT = "bold 14px system-ui, sans-serif";
const SYSTEM_COLOR = "#ffd54f";
const TEXT_COLOR = "#ffffff";
/** The elemental spells at the bottom center are this wide (7 balls with gaps). */
const ELEMENT_BAR_WIDTH = 7 * ELEMENT_BAR_RADIUS * 2 + 6 * 12;

const COLLAPSED_KEY = "wowrs-chat-collapsed";

type ChatStorage = Pick<Storage, "getItem" | "setItem">;

/** A row of the chat box, and which part of which line it is (to find it back when lines are added). */
interface PlacedRow extends ChatRow {
  line: number;
  part: number;
}

/** What the chat box shows now: its rows, and how many more there are above and below. */
export interface ChatView {
  rows: readonly ChatRow[];
  above: number;
  below: number;
}

/**
 * The state of the chat box: the last lines, whether it is collapsed (remembered in the browser),
 * the messages that came in since then, and how far the player scrolled up.
 */
export class ChatBox {
  collapsed: boolean;
  /** Messages of players that came in while the box was collapsed. */
  unread = 0;
  private storage: () => ChatStorage;
  private lines: { id: number; line: ChatLine }[] = [];
  private nextId = 0;
  /** The bottom row while reading back (it stays where it is when a line is added); null: the newest row. */
  private bottom: { line: number; part: number } | null = null;
  /** All rows, wrapped for `wrappedFor` pixels; null when they have to be wrapped again. */
  private wrapped: PlacedRow[] | null = null;
  private wrappedFor = 0;

  constructor(storage: () => ChatStorage) {
    this.storage = storage;
    this.collapsed = loadCollapsed(storage);
  }

  /** The lines sent when joining: they are not new. */
  history(lines: readonly ChatLine[]): void {
    for (const line of lines) this.push(line);
  }

  add(line: ChatLine): void {
    this.push(line);
    if (this.collapsed && line.kind === "player") this.unread++;
  }

  clear(): void {
    this.lines = [];
    this.wrapped = null;
    this.unread = 0;
    this.toNewest();
  }

  setCollapsed(collapsed: boolean): void {
    if (this.collapsed === collapsed) return;
    this.collapsed = collapsed;
    this.unread = 0;
    this.toNewest();
    saveCollapsed(this.storage, collapsed);
  }

  /** Scrolls down to the newest line. */
  toNewest(): void {
    this.bottom = null;
  }

  /** Scrolls this many rows up (or down when negative), as far as there are rows. */
  scroll(rows: number): void {
    const all = this.wrapped;
    if (!all) return; // not drawn yet
    const index = Math.max(Math.min(CHAT_ROWS, all.length) - 1, this.bottomIndex(all) - rows);
    this.bottom = index >= all.length - 1 ? null : { line: all[index].line, part: all[index].part };
  }

  /** The rows to show, wrapped to `maxWidth` (by `measure`). */
  view(maxWidth: number, measure: (s: string) => number): ChatView {
    if (!this.wrapped || this.wrappedFor !== maxWidth) {
      this.wrapped = this.lines.flatMap(({ id, line }) => chatRows(line, maxWidth, measure).map((row, part) => ({ ...row, line: id, part })));
      this.wrappedFor = maxWidth;
    }
    const all = this.wrapped;
    const end = this.bottomIndex(all) + 1;
    const start = Math.max(0, end - CHAT_ROWS);
    return { rows: all.slice(start, end), above: start, below: all.length - end };
  }

  /** How many rows show, as last drawn. */
  rowsShown(): number {
    return Math.min(CHAT_ROWS, this.wrapped?.length ?? 0);
  }

  private push(line: ChatLine): void {
    this.lines.push({ id: this.nextId++, line });
    if (this.lines.length > CHAT_HISTORY) this.lines.shift();
    this.wrapped = null;
  }

  /** The index of the bottom row to show. A line that is gone was the oldest: then the first rows show. */
  private bottomIndex(all: readonly PlacedRow[]): number {
    const { bottom } = this;
    if (!bottom) return all.length - 1;
    const after = all.findIndex((r) => r.line > bottom.line || (r.line === bottom.line && r.part > bottom.part));
    const index = after < 0 ? all.length - 1 : after - 1;
    return Math.max(index, Math.min(CHAT_ROWS, all.length) - 1);
  }
}

function loadCollapsed(storage: () => ChatStorage): boolean {
  try {
    return storage().getItem(COLLAPSED_KEY) === "yes";
  } catch {
    return false; // the browser blocks storage
  }
}

function saveCollapsed(storage: () => ChatStorage, collapsed: boolean): void {
  try {
    storage().setItem(COLLAPSED_KEY, collapsed ? "yes" : "no");
  } catch {
    // The browser blocks storage: it only lasts as long as this visit.
  }
}

/** How many rows a turn of the mouse wheel scrolls up (a fraction for a small move of a touchpad). */
export function wheelRows(deltaY: number, deltaMode: number): number {
  const rows = deltaMode === 2 ? deltaY * CHAT_ROWS : deltaMode === 1 ? deltaY : deltaY / WHEEL_PIXELS_PER_ROW;
  return rows === 0 ? 0 : -rows;
}

/** Where the chat box goes: bottom left, up to 380 wide but never over the elemental spells. */
export function chatLayout(screenWidth: number, screenHeight: number): { left: number; width: number; bottom: number; inputTop: number } {
  const spellsLeft = (screenWidth - ELEMENT_BAR_WIDTH) / 2;
  const width = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, spellsLeft - 2 * MARGIN));
  const bottom = screenHeight - MARGIN;
  return { left: MARGIN, width, bottom, inputTop: bottom - CHAT_INPUT_HEIGHT };
}

/** One row of the chat box: the sender's name (on the first row of a message) and text. */
export interface ChatRow {
  name?: { text: string; color: string };
  text: string;
  color: string;
}

/** The rows of one line, wrapped to `maxWidth` (by `measure`). A message starts with "Name:" in the color of its element. */
export function chatRows(line: ChatLine, maxWidth: number, measure: (s: string) => number): ChatRow[] {
  if (line.kind === "system") return wrapText(line.text, maxWidth, measure).map((text) => ({ text, color: SYSTEM_COLOR }));
  const prefix = `${line.name}:`;
  return wrapText(`${prefix} ${line.text}`, maxWidth, measure).map((text, i) =>
    i === 0 && text.startsWith(prefix)
      ? { name: { text: prefix, color: ELEMENT_COLORS[line.element] }, text: text.slice(prefix.length), color: TEXT_COLOR }
      : { text, color: TEXT_COLOR },
  );
}

/** The bar on top of the chat box: "Chat", with the number of new messages while it is collapsed. */
export function headerText(unread: number): string {
  return unread > 0 ? `Chat (${unread} new)` : "Chat";
}

/** How high the box is: the bar, the rows and the line to type in. Collapsed only the bar is left. */
function boxHeight(rowCount: number, collapsed: boolean, typing: boolean): number {
  if (collapsed) return CHAT_HEADER_HEIGHT;
  return CHAT_HEADER_HEIGHT + (rowCount > 0 ? PADDING * 2 + rowCount * LINE_HEIGHT : 0) + (typing ? CHAT_INPUT_HEIGHT : 0);
}

/** What of the chat box is at the point (x, y) of the screen: the bar (a click collapses or expands), the rest, or nothing. */
export function chatTarget(screenWidth: number, screenHeight: number, chat: ChatBox, typing: boolean, x: number, y: number): "header" | "rows" | null {
  const { left, width, bottom } = chatLayout(screenWidth, screenHeight);
  const top = bottom - boxHeight(chat.rowsShown(), chat.collapsed, typing);
  if (x < left || x >= left + width || y < top || y >= bottom) return null;
  return y < top + CHAT_HEADER_HEIGHT ? "header" : "rows";
}

/** Draws the chat box, with room at the bottom for the typing line when `typing`. Screen coordinates. */
export function drawChatBox(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, chat: ChatBox, typing: boolean): void {
  const { left, width, bottom } = chatLayout(screenWidth, screenHeight);
  ctx.save();
  ctx.font = FONT;
  const { rows, above, below } = chat.view(width - PADDING * 2, (s) => ctx.measureText(s).width);
  const height = boxHeight(rows.length, chat.collapsed, typing);
  const top = bottom - height;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(left, top, width, height);
  ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
  ctx.fillRect(left, top, width, CHAT_HEADER_HEIGHT);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = NAME_FONT;
  ctx.fillStyle = chat.unread > 0 ? SYSTEM_COLOR : TEXT_COLOR;
  ctx.fillText(headerText(chat.unread), left + PADDING, top + CHAT_HEADER_HEIGHT / 2);
  // A triangle: down to collapse, up to expand.
  const [x, y, d] = [left + width - PADDING - 6, top + CHAT_HEADER_HEIGHT / 2, chat.collapsed ? -4 : 4];
  ctx.beginPath();
  ctx.moveTo(x - 6, y - d);
  ctx.lineTo(x + 6, y - d);
  ctx.lineTo(x, y + d);
  ctx.fill();
  if (!chat.collapsed) {
    const rowsTop = top + CHAT_HEADER_HEIGHT + PADDING;
    rows.forEach((row, i) => drawRow(ctx, row, left + PADDING, rowsTop + i * LINE_HEIGHT + LINE_HEIGHT / 2));
    // Which part of the lines shows, on the right edge.
    const all = above + rows.length + below;
    if (all > rows.length) {
      const track = rows.length * LINE_HEIGHT;
      const thumb = Math.max(12, (track * rows.length) / all);
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fillRect(left + width - 5, rowsTop + ((track - thumb) * above) / (above + below), 3, thumb);
    }
  }
  ctx.restore();
}

function drawRow(ctx: CanvasRenderingContext2D, row: ChatRow, x: number, y: number): void {
  if (row.name) {
    ctx.font = NAME_FONT;
    ctx.fillStyle = row.name.color;
    ctx.fillText(row.name.text, x, y);
    x += ctx.measureText(row.name.text).width;
  }
  ctx.font = FONT;
  ctx.fillStyle = row.color;
  ctx.fillText(row.text, x, y);
}

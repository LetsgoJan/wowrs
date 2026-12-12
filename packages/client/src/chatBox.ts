import { ELEMENT_COLORS, type ChatLine } from "@wowrs/shared";
import { ELEMENT_BAR_RADIUS } from "./elementBar";
import { wrapText } from "./speechBubbles";

/**
 * The chat box (see Interface in docs/DESIGN.md): bottom left, the last 8 lines of the global
 * chat, the newest at the bottom, and room for the line to type in while it is open.
 */

const MARGIN = 12;
const PADDING = 8;
const LINE_HEIGHT = 18;
const MAX_WIDTH = 380;
const MIN_WIDTH = 220;
export const CHAT_ROWS = 8;
export const CHAT_INPUT_HEIGHT = 26;
const FONT = "14px system-ui, sans-serif";
const NAME_FONT = "bold 14px system-ui, sans-serif";
const SYSTEM_COLOR = "#ffd54f";
const TEXT_COLOR = "#ffffff";
/** The elemental spells at the bottom center are this wide (7 balls with gaps). */
const ELEMENT_BAR_WIDTH = 7 * ELEMENT_BAR_RADIUS * 2 + 6 * 12;

/** The lines received so far (the newest last); only the last ones are kept. */
export class ChatLog {
  private list: ChatLine[] = [];

  add(lines: readonly ChatLine[]): void {
    this.list.push(...lines);
    if (this.list.length > 50) this.list.splice(0, this.list.length - 50);
  }

  lines(): readonly ChatLine[] {
    return this.list;
  }

  clear(): void {
    this.list = [];
  }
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

/**
 * The rows to show for the lines, wrapped to `maxWidth` (by `measure`): the last CHAT_ROWS rows.
 * A message of a player starts with "Name:" in the color of its element.
 */
export function chatRows(lines: readonly ChatLine[], maxWidth: number, measure: (s: string) => number): ChatRow[] {
  const rows: ChatRow[] = [];
  for (const line of lines) {
    if (line.kind === "system") {
      for (const text of wrapText(line.text, maxWidth, measure)) rows.push({ text, color: SYSTEM_COLOR });
      continue;
    }
    const prefix = `${line.name}:`;
    const wrapped = wrapText(`${prefix} ${line.text}`, maxWidth, measure);
    wrapped.forEach((text, i) => {
      if (i === 0 && text.startsWith(prefix)) {
        rows.push({ name: { text: prefix, color: ELEMENT_COLORS[line.element] }, text: text.slice(prefix.length), color: TEXT_COLOR });
      } else {
        rows.push({ text, color: TEXT_COLOR });
      }
    });
  }
  return rows.slice(-CHAT_ROWS);
}

/** Draws the chat box, with room at the bottom for the typing line when `typing`. Screen coordinates. */
export function drawChatBox(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, lines: readonly ChatLine[], typing: boolean): void {
  const layout = chatLayout(screenWidth, screenHeight);
  ctx.save();
  ctx.font = FONT;
  const rows = chatRows(lines, layout.width - PADDING * 2, (s) => ctx.measureText(s).width);
  const inputRoom = typing ? CHAT_INPUT_HEIGHT : 0;
  if (rows.length === 0 && !typing) {
    ctx.restore();
    return;
  }
  const height = PADDING * 2 + rows.length * LINE_HEIGHT + inputRoom;
  const top = layout.bottom - height;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(layout.left, top, layout.width, height);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  rows.forEach((row, i) => {
    let x = layout.left + PADDING;
    const y = top + PADDING + i * LINE_HEIGHT + LINE_HEIGHT / 2;
    if (row.name) {
      ctx.font = NAME_FONT;
      ctx.fillStyle = row.name.color;
      ctx.fillText(row.name.text, x, y);
      x += ctx.measureText(row.name.text).width;
      ctx.font = FONT;
    }
    ctx.fillStyle = row.color;
    ctx.fillText(row.text, x, y);
  });
  ctx.restore();
}

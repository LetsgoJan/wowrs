import { BANKER, BANK_RANGE, isPlainItem, itemName, type Bank, type BallState } from "@prymoris/shared";
import { itemText } from "./itemTooltip";
import type { DraggedItem } from "./inventoryDrag";
import { besideInventory } from "./inventoryScreen";
import { drawItem } from "./itemIcons";
import { drawCross, onCross, panelBackground } from "./panelCross";
import { insideRect, type Rect } from "./rect";
import { touchMode } from "./touchMode";

/**
 * The bank window (see Bank in docs/DESIGN.md): a panel in the middle of the screen with the slots of the bank, opened by the
 * Banker next to the inventory. Clicking a bank slot takes one of its items out (with Shift as many as fit), clicking an inventory slot puts its item in, and items can be dragged within
 * the bank and to and from the inventory (the server decides).
 */

export const BANK_COLUMNS = 14;
const SLOT_SIZE = 34;
const SLOT_GAP = 3;
const PADDING = 10;
const TITLE_HEIGHT = 34;
const MARGIN = 12;
const BUTTON = { width: 96, height: 24 };
/** On a touch screen: larger slots, on more pages when they do not fit, and a cross in the corner. */
const TOUCH = { slot: 36, gap: 4, title: 40, button: { width: 84, height: 30 }, pageButton: 28, pageText: 26, cross: 36 };
const COLORS = {
  slot: "rgba(255, 255, 255, 0.08)",
  slotBorder: "rgba(255, 255, 255, 0.35)",
  text: "#fff",
  count: "#bdbdbd",
  button: "rgba(255, 255, 255, 0.18)",
  target: "rgba(255, 255, 255, 0.28)",
  targetBorder: "#f5c542",
};

export interface BankLayout {
  panel: Rect;
  depositAll: Rect;
  /** The slots of this page. */
  slots: Rect[];
  /** The number of the first slot of this page. */
  first: number;
  page: number;
  pages: number;
  /** The buttons to the page before and after this one; null: everything is on one page. */
  turn: { back: Rect; next: Rect } | null;
}

/** Where everything of a bank with this many slots goes on a screen of width x height, on this page (or the last one before it). */
export function bankLayout(width: number, height: number, slotCount: number, page = 0): BankLayout {
  if (touchMode.on) return touchBankLayout(width, height, slotCount, page);
  const rows = Math.max(1, Math.ceil(slotCount / BANK_COLUMNS));
  const gridWidth = BANK_COLUMNS * SLOT_SIZE + (BANK_COLUMNS - 1) * SLOT_GAP;
  const gridHeight = rows * SLOT_SIZE + (rows - 1) * SLOT_GAP;
  const panelWidth = gridWidth + 2 * PADDING;
  const panelHeight = TITLE_HEIGHT + gridHeight + PADDING;
  // In the middle of the screen.
  const panel = { x: Math.max(MARGIN, Math.round((width - panelWidth) / 2)), y: Math.max(MARGIN, Math.round((height - panelHeight) / 2)), width: panelWidth, height: panelHeight };
  const gridX = panel.x + PADDING;
  const gridY = panel.y + TITLE_HEIGHT;
  return {
    panel,
    depositAll: { x: panel.x + panel.width - PADDING - BUTTON.width, y: panel.y + (TITLE_HEIGHT - BUTTON.height) / 2, ...BUTTON },
    slots: Array.from({ length: slotCount }, (_, i) => ({
      x: gridX + (i % BANK_COLUMNS) * (SLOT_SIZE + SLOT_GAP),
      y: gridY + Math.floor(i / BANK_COLUMNS) * (SLOT_SIZE + SLOT_GAP),
      width: SLOT_SIZE,
      height: SLOT_SIZE,
    })),
    first: 0,
    page: 0,
    pages: 1,
    turn: null,
  };
}

/** On a touch screen: next to the inventory, with as many slots on a page as fit. */
function touchBankLayout(width: number, height: number, slotCount: number, wantedPage: number): BankLayout {
  const { slot, gap, title, button, pageButton, pageText, cross } = TOUCH;
  const step = slot + gap;
  const room = besideInventory(width, height);
  const columns = Math.min(BANK_COLUMNS, Math.max(1, Math.floor((room.width - 2 * PADDING + gap) / step)));
  const fitting = Math.max(1, Math.floor((room.height - title - PADDING + gap) / step));
  const rows = Math.min(fitting, Math.max(1, Math.ceil(slotCount / columns)));
  const perPage = columns * rows;
  const pages = Math.max(1, Math.ceil(slotCount / perPage));
  const page = Math.max(0, Math.min(wantedPage, pages - 1));
  const first = page * perPage;
  const panelWidth = columns * step - gap + 2 * PADDING;
  const panelHeight = title + rows * step - gap + PADDING;
  const panel = { x: Math.round(room.x + (room.width - panelWidth) / 2), y: Math.round(room.y + (room.height - panelHeight) / 2), width: panelWidth, height: panelHeight };
  const buttonY = panel.y + (title - button.height) / 2;
  const depositAll = { x: panel.x + panelWidth - cross - button.width, y: buttonY, ...button };
  const next = { x: depositAll.x - 6 - pageButton, y: buttonY, width: pageButton, height: button.height };
  return {
    panel,
    depositAll,
    slots: Array.from({ length: Math.min(perPage, slotCount - first) }, (_, i) => ({
      x: panel.x + PADDING + (i % columns) * step,
      y: panel.y + title + Math.floor(i / columns) * step,
      width: slot,
      height: slot,
    })),
    first,
    page,
    pages,
    turn: pages > 1 ? { back: { ...next, x: next.x - pageText - pageButton }, next } : null,
  };
}

/** What is under the point (screen pixels): a bank slot, a page to turn to, the "Deposit all" button, the cross, the rest of the panel, or null. */
export function bankTarget(width: number, height: number, bank: Bank, x: number, y: number, page = 0): { slot: number } | { page: number } | "depositAll" | "close" | "panel" | null {
  const layout = bankLayout(width, height, bank.length, page);
  if (!insideRect(layout.panel, x, y)) return null;
  if (onCross(layout.panel, x, y)) return "close";
  if (layout.turn && insideRect(layout.turn.back, x, y)) return { page: Math.max(0, layout.page - 1) };
  if (layout.turn && insideRect(layout.turn.next, x, y)) return { page: Math.min(layout.pages - 1, layout.page + 1) };
  if (insideRect(layout.depositAll, x, y)) return "depositAll";
  const slot = layout.slots.findIndex((s) => insideRect(s, x, y));
  return slot < 0 ? "panel" : { slot: layout.first + slot };
}

/** How many items a stack has, short enough for its slot: "1234", "56K", "7M"; nothing for one. Rounded down. */
export function stackText(count: number): string {
  if (count <= 1) return "";
  if (count < 10_000) return String(count);
  if (count < 1_000_000) return `${Math.floor(count / 1000)}K`;
  return `${Math.floor(count / 1_000_000).toLocaleString("en-US")}M`;
}

/** The tooltip over a bank slot: its item with how many there are, and what a click does. */
export function bankTooltip(width: number, height: number, bank: Bank, x: number, y: number): string | null {
  const target = bankTarget(width, height, bank, x, y);
  const stack = target && typeof target === "object" && "slot" in target ? bank[target.slot] : null;
  if (!stack) return null;
  const name = itemName(stack.item);
  // Every fused item is another one: it tells what it gives.
  if (!isPlainItem(stack.item)) return itemText(stack.item, stack.count > 1 ? "Click to take one, Shift + click to take as many as fit" : "Click to take it");
  return stack.count > 1 ? `${name} (${stack.count.toLocaleString("en-US")}): click to take one, Shift + click to take as many as fit` : `${name}: click to take it`;
}

/** Is the player within BANK_RANGE of the Banker? The bank closes when it is not. */
export function nearBanker(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => b.name === BANKER && b.friendly && Math.hypot(b.x - me.x, b.y - me.y) <= BANK_RANGE);
}

/** The buttons to the other pages, with the number of this page between them. */
function drawTurn(ctx: CanvasRenderingContext2D, { page, pages }: BankLayout, { back, next }: { back: Rect; next: Rect }): void {
  ctx.textAlign = "center";
  ctx.font = "bold 18px system-ui, sans-serif";
  for (const { r, text, on } of [{ r: back, text: "\u2039", on: page > 0 }, { r: next, text: "\u203a", on: page < pages - 1 }]) {
    ctx.globalAlpha = on ? 1 : 0.4;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.width, r.height, 4);
    ctx.fillStyle = COLORS.button;
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.fillText(text, r.x + r.width / 2, r.y + r.height / 2 - 1);
  }
  ctx.globalAlpha = 1;
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillText(`${page + 1}/${pages}`, (back.x + back.width + next.x) / 2, next.y + next.height / 2);
}

/** Draws the bank. Expects a context in screen coordinates. */
export function drawBank(ctx: CanvasRenderingContext2D, width: number, height: number, bank: Bank, dragged: DraggedItem | null = null, page = 0): void {
  const layout = bankLayout(width, height, bank.length, page);
  const { panel, depositAll } = layout;
  const titleY = panel.y + (touchMode.on ? TOUCH.title : TITLE_HEIGHT) / 2;
  ctx.save();
  ctx.fillStyle = panelBackground();
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Bank", panel.x + PADDING, titleY);
  const titleWidth = ctx.measureText("Bank").width;
  ctx.font = `${touchMode.on ? 12 : 14}px system-ui, sans-serif`;
  ctx.fillStyle = COLORS.count;
  ctx.fillText(`${bank.filter((i) => i !== null).length} / ${bank.length}`, panel.x + PADDING + titleWidth + (touchMode.on ? 6 : 10), titleY);
  drawCross(ctx, panel);
  if (layout.turn) drawTurn(ctx, layout, layout.turn);

  ctx.beginPath();
  ctx.roundRect(depositAll.x, depositAll.y, depositAll.width, depositAll.height, 4);
  ctx.fillStyle = COLORS.button;
  ctx.fill();
  ctx.textAlign = "center";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Deposit all", depositAll.x + depositAll.width / 2, depositAll.y + depositAll.height / 2);

  layout.slots.forEach((s, onPage) => {
    const i = layout.first + onPage;
    ctx.lineWidth = 1;
    const target = dragged !== null && insideRect(s, dragged.x, dragged.y);
    ctx.fillStyle = target ? COLORS.target : COLORS.slot;
    ctx.fillRect(s.x, s.y, s.width, s.height);
    ctx.strokeStyle = target ? COLORS.targetBorder : COLORS.slotBorder;
    ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.width - 1, s.height - 1);
    const stack = bank[i];
    if (!stack || (dragged?.from.in === "bank" && dragged.from.slot === i)) return;
    drawItem(ctx, stack.item, s.x + s.width / 2, s.y + s.height / 2, s.width * 0.75);
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    ctx.strokeText(stackText(stack.count), s.x + s.width - 3, s.y + s.height - 4);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(stackText(stack.count), s.x + s.width - 3, s.y + s.height - 4);
  });
  ctx.restore();
}

import { BANKER, BANK_RANGE, ITEMS, type Bank, type BallState } from "@wowrs/shared";
import type { DraggedItem } from "./inventoryDrag";
import { drawItem } from "./itemIcons";
import type { Rect } from "./inventoryScreen";

/**
 * The bank window (see Bank in docs/DESIGN.md): a panel on the left of the screen (the own ball in the
 * middle and the Banker stay visible) with the slots of the bank, opened by the Banker next to the inventory. Clicking a bank slot takes one of
 * its items out (with Shift as many as fit), clicking an inventory slot puts its item in, and items can be dragged within
 * the bank and to and from the inventory (the server decides).
 */

export const BANK_COLUMNS = 14;
const SLOT_SIZE = 34;
const SLOT_GAP = 3;
const PADDING = 10;
const TITLE_HEIGHT = 34;
const MARGIN = 12;
const BUTTON = { width: 96, height: 24 };
const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  slot: "rgba(255, 255, 255, 0.08)",
  slotBorder: "rgba(255, 255, 255, 0.35)",
  text: "#fff",
  count: "#bdbdbd",
  button: "rgba(255, 255, 255, 0.18)",
  target: "rgba(255, 255, 255, 0.28)",
  targetBorder: "#f5c542",
};

/** Opened by the server (talking to the Banker); E, Escape or walking away closes it. */
export class BankScreen {
  open = false;

  reset(): void {
    this.open = false;
  }
}

export interface BankLayout {
  panel: Rect;
  depositAll: Rect;
  slots: Rect[];
}

/** Where everything of a bank with this many slots goes on a screen of width x height. */
export function bankLayout(width: number, height: number, slotCount: number): BankLayout {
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
  };
}

const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;

/** What is under the point (screen pixels): a bank slot, the "Deposit all" button, the rest of the panel, or null. */
export function bankTarget(width: number, height: number, bank: Bank, x: number, y: number): { slot: number } | "depositAll" | "panel" | null {
  const layout = bankLayout(width, height, bank.length);
  if (!inside(layout.panel, x, y)) return null;
  if (inside(layout.depositAll, x, y)) return "depositAll";
  const slot = layout.slots.findIndex((s) => inside(s, x, y));
  return slot < 0 ? "panel" : { slot };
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
  const stack = target && typeof target === "object" ? bank[target.slot] : null;
  if (!stack) return null;
  const { name } = ITEMS[stack.item];
  return stack.count > 1 ? `${name} (${stack.count.toLocaleString("en-US")}): click to take one, Shift + click to take as many as fit` : `${name}: click to take it`;
}

/** Is the player within BANK_RANGE of the Banker? The bank closes when it is not. */
export function nearBanker(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => b.name === BANKER && b.friendly && Math.hypot(b.x - me.x, b.y - me.y) <= BANK_RANGE);
}

/** Draws the bank. Expects a context in screen coordinates. */
export function drawBank(ctx: CanvasRenderingContext2D, width: number, height: number, bank: Bank, dragged: DraggedItem | null = null): void {
  const layout = bankLayout(width, height, bank.length);
  const { panel, depositAll } = layout;
  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Bank", panel.x + PADDING, panel.y + TITLE_HEIGHT / 2);
  const titleWidth = ctx.measureText("Bank").width;
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillStyle = COLORS.count;
  ctx.fillText(`${bank.filter((i) => i !== null).length} / ${bank.length}`, panel.x + PADDING + titleWidth + 10, panel.y + TITLE_HEIGHT / 2);

  ctx.beginPath();
  ctx.roundRect(depositAll.x, depositAll.y, depositAll.width, depositAll.height, 4);
  ctx.fillStyle = COLORS.button;
  ctx.fill();
  ctx.textAlign = "center";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Deposit all", depositAll.x + depositAll.width / 2, depositAll.y + depositAll.height / 2);

  layout.slots.forEach((s, i) => {
    ctx.lineWidth = 1;
    const target = dragged !== null && inside(s, dragged.x, dragged.y);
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

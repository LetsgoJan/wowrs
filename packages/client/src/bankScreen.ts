import { BANKER, BANK_RANGE, ITEMS, type Bank, type BallState } from "@wowrs/shared";
import { drawItem } from "./itemIcons";
import type { Rect } from "./inventoryScreen";

/**
 * The bank window (see Bank in docs/DESIGN.md): a panel on the left of the screen (the own ball in the
 * middle and the Banker stay visible) with the slots of the bank, opened by the Banker next to the inventory. Clicking a bank slot takes its item out,
 * clicking an inventory slot puts its item in (the server decides).
 */

export const BANK_COLUMNS = 14;
const SLOT_SIZE = 34;
const SLOT_GAP = 3;
const PADDING = 10;
const TITLE_HEIGHT = 34;
const MARGIN = 12;
/** Below the stats panel in the top left corner. */
const TOP = 110;
const BUTTON = { width: 96, height: 24 };
const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  slot: "rgba(255, 255, 255, 0.08)",
  slotBorder: "rgba(255, 255, 255, 0.35)",
  text: "#fff",
  count: "#bdbdbd",
  button: "rgba(255, 255, 255, 0.18)",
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
export function bankLayout(_width: number, height: number, slotCount: number): BankLayout {
  const rows = Math.max(1, Math.ceil(slotCount / BANK_COLUMNS));
  const gridWidth = BANK_COLUMNS * SLOT_SIZE + (BANK_COLUMNS - 1) * SLOT_GAP;
  const gridHeight = rows * SLOT_SIZE + (rows - 1) * SLOT_GAP;
  const panelWidth = gridWidth + 2 * PADDING;
  const panelHeight = TITLE_HEIGHT + gridHeight + PADDING;
  const panel = { x: MARGIN, y: Math.max(Math.min(TOP, height - panelHeight), Math.round((height - panelHeight) / 2)), width: panelWidth, height: panelHeight };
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

/** The tooltip over a bank slot: the name of its item. */
export function bankTooltip(width: number, height: number, bank: Bank, x: number, y: number): string | null {
  const target = bankTarget(width, height, bank, x, y);
  const item = target && typeof target === "object" ? bank[target.slot] : null;
  return item ? ITEMS[item].name : null;
}

/** Is the player within BANK_RANGE of the Banker? The bank closes when it is not. */
export function nearBanker(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => b.name === BANKER && b.friendly && Math.hypot(b.x - me.x, b.y - me.y) <= BANK_RANGE);
}

/** Draws the bank. Expects a context in screen coordinates. */
export function drawBank(ctx: CanvasRenderingContext2D, width: number, height: number, bank: Bank): void {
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
    ctx.fillStyle = COLORS.slot;
    ctx.fillRect(s.x, s.y, s.width, s.height);
    ctx.strokeStyle = COLORS.slotBorder;
    ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.width - 1, s.height - 1);
    const item = bank[i];
    if (item) drawItem(ctx, item, s.x + s.width / 2, s.y + s.height / 2, s.width * 0.75);
  });
  ctx.restore();
}

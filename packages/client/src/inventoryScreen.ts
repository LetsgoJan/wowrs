import { INVENTORY_COLUMNS, INVENTORY_SLOTS, type PlayerPossessions } from "@wowrs/shared";
import { drawItem } from "./itemIcons";
import { drawPotionCooldown, type VisibleCooldown } from "./potionCooldown";

/** The inventory screen (Tab): bottom right, the coin pouch on top and the 28 slots below it. */

export const SLOT_SIZE = 40;
const SLOT_GAP = 4;
const PADDING = 10;
const MARGIN = 12;
const POUCH_HEIGHT = 30;
const COIN_RADIUS = 9;
const FONT = "bold 16px system-ui, sans-serif";

const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  slot: "rgba(255, 255, 255, 0.08)",
  slotBorder: "rgba(255, 255, 255, 0.35)",
  coin: "#f5c542",
  coinEdge: "#a87a12",
  coinShine: "#fff1b0",
  coinText: "#f5c542",
};

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface InventoryLayout {
  panel: Rect;
  /** Center of the coin, and where the number of coins starts. */
  coin: { x: number; y: number };
  coinText: { x: number; y: number };
  /** One square per slot, row by row from the top left. */
  slots: Rect[];
}

/** Where everything of the inventory screen goes on a screen of width x height. */
export function inventoryLayout(width: number, height: number): InventoryLayout {
  const rows = INVENTORY_SLOTS / INVENTORY_COLUMNS;
  const gridWidth = INVENTORY_COLUMNS * SLOT_SIZE + (INVENTORY_COLUMNS - 1) * SLOT_GAP;
  const gridHeight = rows * SLOT_SIZE + (rows - 1) * SLOT_GAP;
  const panelWidth = gridWidth + PADDING * 2;
  const panelHeight = PADDING + POUCH_HEIGHT + PADDING + gridHeight + PADDING;
  const panel = { x: width - MARGIN - panelWidth, y: height - MARGIN - panelHeight, width: panelWidth, height: panelHeight };
  const coinY = panel.y + PADDING + POUCH_HEIGHT / 2;
  const gridX = panel.x + PADDING;
  const gridY = panel.y + PADDING + POUCH_HEIGHT + PADDING;
  const slots = Array.from({ length: INVENTORY_SLOTS }, (_, i) => ({
    x: gridX + (i % INVENTORY_COLUMNS) * (SLOT_SIZE + SLOT_GAP),
    y: gridY + Math.floor(i / INVENTORY_COLUMNS) * (SLOT_SIZE + SLOT_GAP),
    width: SLOT_SIZE,
    height: SLOT_SIZE,
  }));
  return {
    panel,
    coin: { x: gridX + COIN_RADIUS, y: coinY },
    coinText: { x: gridX + COIN_RADIUS * 2 + 8, y: coinY },
    slots,
  };
}

/** The slot under the point (x, y) of a screen of width x height, or null. */
export function slotAt(width: number, height: number, x: number, y: number): number | null {
  const i = inventoryLayout(width, height).slots.findIndex((s) => x >= s.x && x < s.x + s.width && y >= s.y && y < s.y + s.height);
  return i < 0 ? null : i;
}

/** Is the point (x, y) on the panel of the inventory screen? */
export function insideInventory(width: number, height: number, x: number, y: number): boolean {
  const { panel } = inventoryLayout(width, height);
  return x >= panel.x && x < panel.x + panel.width && y >= panel.y && y < panel.y + panel.height;
}

/** The number of coins as shown in the pouch, e.g. "1,234". */
export function coinsText(coins: number): string {
  return Math.floor(coins).toLocaleString("en-US");
}

/** Opens and closes the inventory screen; it starts closed. */
export class InventoryScreen {
  open = false;

  toggle(): void {
    this.open = !this.open;
  }

  reset(): void {
    this.open = false;
  }
}

/** Draws the inventory screen, with the potion cooldown (if any) on every potion. Expects a context in screen coordinates. */
export function drawInventory(ctx: CanvasRenderingContext2D, width: number, height: number, possessions: PlayerPossessions, potionCooldown: VisibleCooldown | null = null): void {
  const layout = inventoryLayout(width, height);
  const { panel } = layout;
  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);

  // The coin pouch: a gold coin and the number of coins.
  const { x, y } = layout.coin;
  ctx.beginPath();
  ctx.arc(x, y, COIN_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.coin;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.coinEdge;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, COIN_RADIUS - 4, Math.PI * 0.9, Math.PI * 1.6);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = COLORS.coinShine;
  ctx.stroke();
  ctx.font = FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = COLORS.coinText;
  ctx.fillText(coinsText(possessions.coins), layout.coinText.x, layout.coinText.y);

  // The slots, each with the picture of its item.
  layout.slots.forEach((s, i) => {
    ctx.lineWidth = 1;
    ctx.fillStyle = COLORS.slot;
    ctx.fillRect(s.x, s.y, s.width, s.height);
    ctx.strokeStyle = COLORS.slotBorder;
    ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.width - 1, s.height - 1);
    const item = possessions.inventory[i];
    if (item) drawItem(ctx, item, s.x + s.width / 2, s.y + s.height / 2, s.width * 0.75);
    if (item === "healthPotion" && potionCooldown) drawPotionCooldown(ctx, s, potionCooldown);
  });
  ctx.restore();
}

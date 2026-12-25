import { insideRect, type Rect } from "./rect";
import {
  ELEMENTS,
  ELEMENT_COLORS,
  EQUIPMENT_SLOTS,
  INVENTORY_COLUMNS,
  INVENTORY_SLOTS,
  COMBAT_STYLES,
  styleLevels,
  styleTotalLevel,
  type CombatStyle,
  type Element,
  type Equipment,
  type EquipmentSlot,
  type PlayerPossessions,
  type StyleXp,
} from "@prymoris/shared";
import { drawStyleIcon } from "./styleIcons";
import { drawSymbolStone } from "./altars";
import { drawItem } from "./itemIcons";
import { drawSlotIcon, drawViewIcon } from "./panelIcons";
import type { DraggedItem } from "./inventoryDrag";
import { touchMode } from "./touchMode";
import { drawPotionCooldown, type VisibleCooldown } from "./potionCooldown";

/**
 * The inventory screen (Tab): bottom right. Three buttons at the bottom switch between the inventory (the coin
 * pouch and the 28 slots), the equipment and the skills.
 */

export const BAG_VIEWS = ["inventory", "equipment", "skills"] as const;
export type BagView = (typeof BAG_VIEWS)[number];
export const BAG_VIEW_NAMES: Record<BagView, string> = { inventory: "Inventory", equipment: "Equipment", skills: "Skills" };

/** What the open inventory screen shows; `xp`: the own XP of every element in every combat style; `active`: its element and style. */
export interface Bag {
  view: BagView;
  possessions: PlayerPossessions;
  xp: StyleXp | null;
  active?: { element: Element; style: CombatStyle } | null;
  /** The item being dragged to another slot, if any. */
  dragged?: DraggedItem | null;
  /** While trading: the slots that are offered. */
  offered?: readonly number[] | null;
}

/** A skill: an element in a combat style, or the total level. */
export type Skill = { element: Element; style: CombatStyle } | "total";

export const SLOT_SIZE = 40;
const SLOT_GAP = 4;
const PADDING = 10;
const MARGIN = 12;
/** On a touch screen the buttons are right of it (see touchButtons.ts). */
const TOUCH_MARGIN_RIGHT = 72;
const POUCH_HEIGHT = 30;
const TAB_HEIGHT = 34;
const COIN_RADIUS = 9;
/** The equipment: 3 columns and 5 rows, like a body. */
const EQUIPMENT_CELLS: Record<EquipmentSlot, [column: number, row: number]> = {
  head: [1, 0],
  amulet: [1, 1],
  weapon: [0, 2],
  chest: [1, 2],
  shield: [2, 2],
  legs: [1, 3],
  hands: [0, 4],
  feet: [1, 4],
  ring: [2, 4],
};
const EQUIPMENT_STEP = { x: 58, y: 60 };
/**
 * The skills: a row for each element (its symbol, then its level in melee, ranged and magic), below a row with the
 * pictures of the combat styles, and the total level at the bottom.
 */
const SKILL_RADIUS = 14;
const SKILL_SYMBOL_WIDTH = 40;
const LEVEL_FONT = "bold 18px system-ui, sans-serif";
const FONT = "bold 16px system-ui, sans-serif";

const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  slot: "rgba(255, 255, 255, 0.08)",
  slotBorder: "rgba(255, 255, 255, 0.35)",
  coin: "#f5c542",
  coinEdge: "#a87a12",
  coinShine: "#fff1b0",
  coinText: "#f5c542",
  activeTab: "rgba(255, 255, 255, 0.28)",
  activeBorder: "#f5c542",
  level: "#fff",
};

export interface InventoryLayout {
  panel: Rect;
  /** The buttons of the views, in the order of BAG_VIEWS. */
  tabs: Rect[];
  /** Center of the coin, and where the number of coins starts. */
  coin: { x: number; y: number };
  coinText: { x: number; y: number };
  /** One square per slot, row by row from the top left. */
  slots: Rect[];
  /** One square per equipment slot, in the order of EQUIPMENT_SLOTS. */
  equipment: Rect[];
  /** One cell per element in each combat style: row by row (elements in their order), melee, ranged, magic. */
  skills: { element: Element; style: CombatStyle; rect: Rect }[];
  /** The middle of the symbol of every element, in their order. */
  skillSymbols: { element: Element; x: number; y: number }[];
  /** The middle of the picture of every combat style, above its column. */
  styleHeads: { style: CombatStyle; x: number; y: number }[];
  /** The total level, at the bottom. */
  total: Rect;
}

/** Where everything of the inventory screen goes on a screen of width x height. */
export function inventoryLayout(width: number, height: number): InventoryLayout {
  const rows = INVENTORY_SLOTS / INVENTORY_COLUMNS;
  const gridWidth = INVENTORY_COLUMNS * SLOT_SIZE + (INVENTORY_COLUMNS - 1) * SLOT_GAP;
  const gridHeight = rows * SLOT_SIZE + (rows - 1) * SLOT_GAP;
  const panelWidth = gridWidth + PADDING * 2;
  const panelHeight = PADDING + POUCH_HEIGHT + PADDING + gridHeight + PADDING + TAB_HEIGHT + PADDING;
  const panel = { x: width - (touchMode.on ? TOUCH_MARGIN_RIGHT : MARGIN) - panelWidth, y: height - MARGIN - panelHeight, width: panelWidth, height: panelHeight };
  const top = panel.y + PADDING;
  const coinY = top + POUCH_HEIGHT / 2;
  const gridX = panel.x + PADDING;
  const gridY = top + POUCH_HEIGHT + PADDING;
  const slots = Array.from({ length: INVENTORY_SLOTS }, (_, i) => ({
    x: gridX + (i % INVENTORY_COLUMNS) * (SLOT_SIZE + SLOT_GAP),
    y: gridY + Math.floor(i / INVENTORY_COLUMNS) * (SLOT_SIZE + SLOT_GAP),
    width: SLOT_SIZE,
    height: SLOT_SIZE,
  }));
  const tabWidth = (gridWidth - (BAG_VIEWS.length - 1) * SLOT_GAP) / BAG_VIEWS.length;
  const contentHeight = POUCH_HEIGHT + PADDING + gridHeight;
  const equipmentTop = top + (contentHeight - 4 * EQUIPMENT_STEP.y - SLOT_SIZE) / 2;
  // A row for the pictures, one per element and one for the total level.
  const skillHeight = contentHeight / (ELEMENTS.length + 2);
  const cellWidth = (gridWidth - SKILL_SYMBOL_WIDTH) / COMBAT_STYLES.length;
  const cellX = (i: number) => gridX + SKILL_SYMBOL_WIDTH + i * cellWidth;
  const rowY = (row: number) => top + row * skillHeight;
  return {
    panel,
    tabs: BAG_VIEWS.map((_, i) => ({ x: gridX + i * (tabWidth + SLOT_GAP), y: top + contentHeight + PADDING, width: tabWidth, height: TAB_HEIGHT })),
    equipment: EQUIPMENT_SLOTS.map((slot) => {
      const [column, row] = EQUIPMENT_CELLS[slot];
      return { x: gridX + (gridWidth - SLOT_SIZE) / 2 + (column - 1) * EQUIPMENT_STEP.x, y: equipmentTop + row * EQUIPMENT_STEP.y, width: SLOT_SIZE, height: SLOT_SIZE };
    }),
    skills: ELEMENTS.flatMap((element, row) =>
      COMBAT_STYLES.map((style, i) => ({ element, style, rect: { x: cellX(i), y: rowY(row + 1), width: cellWidth, height: skillHeight } })),
    ),
    skillSymbols: ELEMENTS.map((element, row) => ({ element, x: gridX + SKILL_SYMBOL_WIDTH / 2, y: rowY(row + 1) + skillHeight / 2 })),
    styleHeads: COMBAT_STYLES.map((style, i) => ({ style, x: cellX(i) + cellWidth / 2, y: rowY(0) + skillHeight / 2 })),
    total: { x: gridX, y: rowY(ELEMENTS.length + 1), width: gridWidth, height: skillHeight },
    coin: { x: gridX + COIN_RADIUS, y: coinY },
    coinText: { x: gridX + COIN_RADIUS * 2 + 8, y: coinY },
    slots,
  };
}

/** The slot under the point (x, y) of a screen of width x height, or null. */
export function slotAt(width: number, height: number, x: number, y: number): number | null {
  const i = indexAt(inventoryLayout(width, height).slots, x, y);
  return i < 0 ? null : i;
}

const indexAt = (rects: readonly Rect[], x: number, y: number) => rects.findIndex((r) => insideRect(r, x, y));

/** The view of which the button is under the point, or null. */
export function tabAt(width: number, height: number, x: number, y: number): BagView | null {
  return BAG_VIEWS[indexAt(inventoryLayout(width, height).tabs, x, y)] ?? null;
}

/** The equipment slot under the point, or null. */
export function equipmentSlotAt(width: number, height: number, x: number, y: number): EquipmentSlot | null {
  return EQUIPMENT_SLOTS[indexAt(inventoryLayout(width, height).equipment, x, y)] ?? null;
}

/** The skill under the point: an element in a combat style, "total", or null. */
export function skillAt(width: number, height: number, x: number, y: number): Skill | null {
  const layout = inventoryLayout(width, height);
  if (insideRect(layout.total, x, y)) return "total";
  const cell = layout.skills.find((c) => insideRect(c.rect, x, y));
  return cell ? { element: cell.element, style: cell.style } : null;
}

/** Is the point (x, y) on the panel of the inventory screen? */
export function insideInventory(width: number, height: number, x: number, y: number): boolean {
  return insideRect(inventoryLayout(width, height).panel, x, y);
}

/** The number of coins as shown in the pouch, e.g. "1,234". */
export function coinsText(coins: number): string {
  return Math.floor(coins).toLocaleString("en-US");
}

/** Opens and closes the inventory screen; it is open when the player comes into the game (not on a touch screen, where it takes the room of a thumb), and opens on the view it had. */
export class InventoryScreen {
  open = true;
  view: BagView = "inventory";

  toggle(): void {
    this.open = !this.open;
  }

  /** Opens it on the inventory itself, e.g. next to the bank. */
  openInventory(): void {
    this.open = true;
    this.view = "inventory";
  }

  /** As it is when the player comes into the game. */
  reset(): void {
    this.open = !touchMode.on;
    this.view = "inventory";
  }
}

/** Draws the inventory screen on its view, with the potion cooldown (if any) on every potion. Expects a context in screen coordinates. */
export function drawInventory(ctx: CanvasRenderingContext2D, width: number, height: number, bag: Bag, potionCooldown: VisibleCooldown | null = null): void {
  const layout = inventoryLayout(width, height);
  const { panel } = layout;
  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  layout.tabs.forEach((tab, i) => {
    const active = BAG_VIEWS[i] === bag.view;
    drawBox(ctx, tab, active ? COLORS.activeTab : COLORS.slot, active ? COLORS.activeBorder : COLORS.slotBorder);
    drawViewIcon(ctx, BAG_VIEWS[i], tab.x + tab.width / 2, tab.y + tab.height / 2, 26);
  });
  if (bag.view === "inventory") drawSlots(ctx, layout, bag.possessions, potionCooldown, bag.dragged ?? null, bag.offered ?? []);
  else if (bag.view === "equipment") drawEquipment(ctx, layout, bag.possessions.equipment);
  else if (bag.xp) drawSkills(ctx, layout, bag.xp, bag.active ?? null);
  ctx.restore();
}

function drawBox(ctx: CanvasRenderingContext2D, r: Rect, fill: string, border: string): void {
  ctx.lineWidth = 1;
  ctx.fillStyle = fill;
  ctx.fillRect(r.x, r.y, r.width, r.height);
  ctx.strokeStyle = border;
  ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1);
}

/** The item being dragged, at the mouse: over the inventory and the bank. */
export function drawDragged(ctx: CanvasRenderingContext2D, dragged: DraggedItem): void {
  drawItem(ctx, dragged.item, dragged.x, dragged.y, SLOT_SIZE * 0.75);
}

/** The worn items; an empty slot shows faintly what belongs there. */
function drawEquipment(ctx: CanvasRenderingContext2D, layout: InventoryLayout, equipment: Equipment): void {
  layout.equipment.forEach((s, i) => {
    const slot = EQUIPMENT_SLOTS[i];
    const item = equipment[slot];
    drawBox(ctx, s, COLORS.slot, COLORS.slotBorder);
    const [x, y, size] = [s.x + s.width / 2, s.y + s.height / 2, s.width * 0.75];
    if (item) drawItem(ctx, item, x, y, size);
    else drawSlotIcon(ctx, slot, x, y, size);
  });
}

/**
 * A grid of levels: a row per element (its symbol on the left) and a column per combat style (its picture on top); the
 * active element in the active style is framed. The total level next to the picture of the skills at the bottom.
 */
function drawSkills(ctx: CanvasRenderingContext2D, layout: InventoryLayout, xp: StyleXp, active: Bag["active"]): void {
  const levels = styleLevels(xp);
  for (const head of layout.styleHeads) drawStyleIcon(ctx, head.style, head.x, head.y, SKILL_RADIUS * 2.2);
  for (const { element, x, y } of layout.skillSymbols) {
    ctx.beginPath();
    ctx.arc(x, y, SKILL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENT_COLORS[element];
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
    drawSymbolStone(ctx, element, x, y, SKILL_RADIUS * 0.7);
  }
  ctx.font = LEVEL_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { element, style, rect } of layout.skills) {
    if (active && active.element === element && active.style === style) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLORS.activeBorder;
      ctx.strokeRect(rect.x + 3, rect.y + 2, rect.width - 6, rect.height - 4);
    }
    ctx.fillStyle = COLORS.level;
    ctx.fillText(String(levels[style][element]), rect.x + rect.width / 2, rect.y + rect.height / 2);
  }
  const { total } = layout;
  const iconX = total.x + SKILL_SYMBOL_WIDTH / 2;
  const y = total.y + total.height / 2;
  drawViewIcon(ctx, "skills", iconX, y, SKILL_RADIUS * 1.9);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.coinText;
  ctx.fillText(`Total level ${styleTotalLevel(xp)}`, total.x + SKILL_SYMBOL_WIDTH + 6, y);
}

/** The coin pouch and the slots with their items; a dragged item is at the mouse, and the slot under it lights up, like the slots that are offered in a trade. */
function drawSlots(ctx: CanvasRenderingContext2D, layout: InventoryLayout, possessions: PlayerPossessions, potionCooldown: VisibleCooldown | null, dragged: DraggedItem | null, offered: readonly number[]): void {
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
    const target = offered.includes(i) || (dragged !== null && insideRect(s, dragged.x, dragged.y));
    drawBox(ctx, s, target ? COLORS.activeTab : COLORS.slot, target ? COLORS.activeBorder : COLORS.slotBorder);
    const item = possessions.inventory[i];
    if (dragged?.from.in === "inventory" && dragged.from.slot === i) return;
    if (item) drawItem(ctx, item, s.x + s.width / 2, s.y + s.height / 2, s.width * 0.75);
    if (item === "healthPotion" && potionCooldown) drawPotionCooldown(ctx, s, potionCooldown);
  });
}

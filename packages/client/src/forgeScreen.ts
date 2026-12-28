import { ELEMENTS, FORGE_PLACE, FORGE_RANGE, armourMade, fuse, itemName, piecesIn, piecesTogether, pointsOf, type BallState, type Element, type FusedItem, type Inventory, type ItemType } from "@prymoris/shared";
import { drawSymbolStone } from "./altars";
import { besideInventory } from "./inventoryScreen";
import { drawItem } from "./itemIcons";
import { drawCross, onCross, panelBackground } from "./panelCross";
import { insideRect, type Rect } from "./rect";
import { wrapText } from "./speechBubbles";
import { touchMode } from "./touchMode";

/**
 * The forge window (see Forge in docs/DESIGN.md): a small panel in the middle at the top of the screen, opened at the
 * anvil next to the inventory. Clicking armour in the inventory chooses it; the panel shows how many pieces of each
 * element are in what is chosen and what they give, and "Fuse" makes it (the server decides).
 */

const WIDTH = 360;
const HEIGHT = 214;
const TOP = 70;
const TOUCH_TOP = 8;
const PADDING = 12;
const ICON = 32;
/** The table: the width of its names and (at most) of a column, and the height of the symbols and of a row. */
const TABLE = { names: 52, column: 44, symbols: 26, row: 18 };
const LINE = 16;
const BUTTON = { width: 130, height: 28 };
const COLORS = {
  text: "#fff",
  hint: "#bdbdbd",
  warning: "#ffb74d",
  button: "#a8741a",
  buttonOff: "rgba(255, 255, 255, 0.1)",
};

/** The pieces that are chosen to fuse: each with its slot. One that is not in that slot any more is not chosen any more. */
export class ForgeChoice {
  private chosen: { slot: number; item: ItemType }[] = [];

  /** Chooses the item in a slot, or leaves it out again. Only armour can be chosen: otherwise false. */
  toggle(inventory: Inventory, slot: number): boolean {
    const item = inventory[slot];
    if (!item || !armourMade(item)) return false;
    const had = this.slots(inventory).includes(slot);
    this.chosen = this.chosen.filter((c) => c.slot !== slot && inventory[c.slot] === c.item);
    if (!had) this.chosen.push({ slot, item });
    return true;
  }

  slots(inventory: Inventory): number[] {
    return this.chosen.filter((c) => inventory[c.slot] === c.item).map((c) => c.slot);
  }

  clear(): void {
    this.chosen = [];
  }
}

/** The pieces of an element in all that is chosen, and the armour they give together. Element null: the total. */
export interface ForgeColumn {
  element: Element | null;
  pieces: number;
  points: number;
}

/** What the window shows: nothing chosen yet, why it cannot be fused, or what it gives; and what is in it. */
export type ForgeView = { chosen: number; columns: ForgeColumn[] } & ({ item: FusedItem } | { notice: string } | { notice: null });

export function forgeView(inventory: Inventory, slots: readonly number[]): ForgeView {
  if (slots.length === 0) return { chosen: 0, columns: [], notice: null };
  const items = slots.map((slot) => inventory[slot]!);
  return { chosen: slots.length, columns: columnsOf(items), ...fuse(items) };
}

/** The element with the most pieces first, the total last. Nothing for pieces that do not go together. */
function columnsOf(items: readonly ItemType[]): ForgeColumn[] {
  const made = piecesTogether(items);
  if (!made) return [];
  const points = pointsOf(made);
  const columns = ELEMENTS.filter((e) => made[e]).map((element) => ({ element, pieces: made[element]!, points: points[element]! }));
  return [...columns.sort((a, b) => b.pieces - a.pieces), { element: null, pieces: piecesIn(made), points: piecesIn(points) }];
}

export interface ForgeLayout {
  panel: Rect;
  fuse: Rect;
}

/** Where the panel and its button go on a screen of width x height; on a touch screen next to the inventory. */
export function forgeLayout(width: number, height: number): ForgeLayout {
  const room = touchMode.on ? besideInventory(width, height) : { x: 0, width };
  const panelWidth = Math.min(WIDTH, room.width);
  const panel = { x: Math.round(room.x + (room.width - panelWidth) / 2), y: touchMode.on ? TOUCH_TOP : TOP, width: panelWidth, height: HEIGHT };
  return { panel, fuse: { x: panel.x + (panelWidth - BUTTON.width) / 2, y: panel.y + HEIGHT - PADDING - BUTTON.height, ...BUTTON } };
}

/** What is under the point (screen pixels): the "Fuse" button, the cross, the rest of the panel, or null. */
export function forgeTarget(width: number, height: number, x: number, y: number): "fuse" | "close" | "panel" | null {
  const layout = forgeLayout(width, height);
  if (!insideRect(layout.panel, x, y)) return null;
  if (onCross(layout.panel, x, y)) return "close";
  return insideRect(layout.fuse, x, y) ? "fuse" : "panel";
}

/** Is the player within FORGE_RANGE of the anvil? The forge closes when it is not. */
export function nearForge(me: BallState): boolean {
  return Math.hypot(me.x - FORGE_PLACE.x, me.y - FORGE_PLACE.y) <= FORGE_RANGE;
}

/** How many pieces of each element there are and what they give, from `top` down. */
function drawTable(ctx: CanvasRenderingContext2D, panel: Rect, top: number, columns: readonly ForgeColumn[]): void {
  const column = Math.min(TABLE.column, (panel.width - PADDING * 2 - TABLE.names) / columns.length);
  const left = panel.x + (panel.width - TABLE.names - column * columns.length) / 2;
  const [head, pieces, armour] = [top + TABLE.symbols / 2, top + TABLE.symbols + TABLE.row / 2, top + TABLE.symbols + TABLE.row * 1.5];
  ctx.font = "13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.hint;
  ctx.fillText("Pieces", left, pieces);
  ctx.fillText("Armour", left, armour);
  ctx.textAlign = "center";
  columns.forEach(({ element, ...count }, i) => {
    const x = left + TABLE.names + column * (i + 0.5);
    ctx.font = `${element ? "" : "bold "}13px system-ui, sans-serif`;
    ctx.fillStyle = COLORS.text;
    if (element) drawSymbolStone(ctx, element, x, head, 10);
    else ctx.fillText("Total", x, head);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(String(count.pieces), x, pieces);
    if (count.points === 0) ctx.fillStyle = COLORS.warning;
    ctx.fillText(count.points === 0 ? "0" : `+${count.points}`, x, armour);
  });
}

/** Draws the forge window. Expects a context in screen coordinates. */
export function drawForge(ctx: CanvasRenderingContext2D, width: number, height: number, view: ForgeView): void {
  const { panel, fuse: button } = forgeLayout(width, height);
  const middle = panel.x + panel.width / 2;
  ctx.save();
  ctx.fillStyle = panelBackground();
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Forge", middle, panel.y + PADDING + 9);
  drawCross(ctx, panel);
  const tableTop = panel.y + PADDING + 26;
  if (view.columns.length > 0) drawTable(ctx, panel, tableTop, view.columns);
  const top = view.columns.length > 0 ? tableTop + TABLE.symbols + TABLE.row * 2 + 6 : tableTop;
  const room = button.y - 8 - top;
  const lines = (text: string, x: number, maxWidth: number) =>
    wrapText(text, maxWidth, (s) => ctx.measureText(s).width).forEach((line, i, all) => ctx.fillText(line, x, top + room / 2 + (i - (all.length - 1) / 2) * LINE));
  ctx.font = "13px system-ui, sans-serif";
  if ("item" in view) {
    const name = `You get: ${itemName(view.item)}`;
    const left = middle - (ICON + 8 + ctx.measureText(name).width) / 2;
    drawItem(ctx, view.item, left + ICON / 2, top + room / 2, ICON);
    ctx.textAlign = "left";
    ctx.fillStyle = COLORS.text;
    ctx.fillText(name, left + ICON + 8, top + room / 2);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = view.notice ? COLORS.warning : COLORS.hint;
    const tap = touchMode.on ? "Tap" : "Click";
    lines(view.notice ?? `${tap} pieces of the same kind in your inventory, like boots, to make them into one. Up to 3 elements in one item works best.`, middle, panel.width - PADDING * 2);
  }
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.width, button.height, 4);
  ctx.fillStyle = "item" in view ? COLORS.button : COLORS.buttonOff;
  ctx.fill();
  ctx.textAlign = "center";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillStyle = "item" in view ? COLORS.text : COLORS.hint;
  ctx.fillText(view.chosen > 0 ? `Fuse ${view.chosen} ${view.chosen === 1 ? "item" : "items"}` : "Fuse", middle, button.y + button.height / 2);
  ctx.restore();
}

import { FORGE_PLACE, FORGE_RANGE, armourMade, fuse, itemName, wornEffect, type BallState, type FusedItem, type Inventory, type ItemType } from "@prymoris/shared";
import { besideInventory } from "./inventoryScreen";
import { drawItem } from "./itemIcons";
import { drawCross, onCross, panelBackground } from "./panelCross";
import { insideRect, type Rect } from "./rect";
import { wrapText } from "./speechBubbles";
import { touchMode } from "./touchMode";

/**
 * The forge window (see Forge in docs/DESIGN.md): a small panel in the middle at the top of the screen, opened at the
 * anvil next to the inventory. Clicking armour in the inventory chooses it; the panel shows what the chosen pieces give,
 * and "Fuse" makes it (the server decides).
 */

const WIDTH = 360;
const HEIGHT = 156;
const TOP = 70;
const TOUCH_TOP = 8;
const PADDING = 12;
const ICON = 44;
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

/** What the window shows: nothing chosen yet, why it cannot be fused, or what it gives. */
export type ForgeView = { chosen: number } & ({ item: FusedItem } | { notice: string } | { notice: null });

export function forgeView(inventory: Inventory, slots: readonly number[]): ForgeView {
  if (slots.length === 0) return { chosen: 0, notice: null };
  return { chosen: slots.length, ...fuse(slots.map((slot) => inventory[slot]!)) };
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
  const top = panel.y + PADDING + 26;
  const room = button.y - 8 - top;
  const lines = (text: string, x: number, maxWidth: number) =>
    wrapText(text, maxWidth, (s) => ctx.measureText(s).width).forEach((line, i, all) => ctx.fillText(line, x, top + room / 2 + (i - (all.length - 1) / 2) * LINE));
  ctx.font = "13px system-ui, sans-serif";
  if ("item" in view) {
    drawItem(ctx, view.item, panel.x + PADDING + ICON / 2, top + room / 2, ICON);
    ctx.textAlign = "left";
    lines(`${itemName(view.item)}: ${wornEffect(view.item)}`, panel.x + PADDING * 2 + ICON, panel.width - PADDING * 3 - ICON);
  } else {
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

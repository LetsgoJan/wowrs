import { armourMade, armourPercentText, capitalize, itemName, wornArmour, levelForXp, sellPrice, sellable, styleSkillName, styleTotalLevel, useHint, wornEffect, type ItemType } from "@prymoris/shared";
import { keys } from "./keyBindings";
import { BAG_VIEW_NAMES, armourAt, equipmentSlotAt, skillAt, slotAt, tabAt, type Bag } from "./inventoryScreen";
import { articleAt, insideShop } from "./shopScreen";
import { offerHint } from "./tradeText";
import { wrapText } from "./speechBubbles";
import { xpBarText } from "./xpBar";

/** The tooltip at the mouse when it hovers over a shop article or something in the inventory screen. */

const MAX_TEXT_WIDTH = 220;
const PADDING = 8;
const LINE_HEIGHT = 17;
const FONT = "13px system-ui, sans-serif";
/** Distance between the mouse and the tooltip, and the least distance to the edge of the screen. */
const MOUSE_GAP = 14;
const MARGIN = 4;

interface Point {
  x: number;
  y: number;
}

/**
 * What the tooltip at the mouse says, or null. The shop lies over the inventory screen (`bag`; null: not open). With the
 * General Store open (`selling`) a click on armour in the inventory sells it.
 */
export function tooltipAt(width: number, height: number, mouse: Point, shopOpen: boolean, bag: Bag | null, selling = false): string | null {
  if (shopOpen && insideShop(width, height, mouse.x, mouse.y)) return keys.text(articleAt(width, height, mouse.x, mouse.y)?.description ?? "") || null;
  if (!bag) return null;
  const at = [width, height, mouse.x, mouse.y] as const;
  const tab = tabAt(...at);
  if (tab) return BAG_VIEW_NAMES[tab];
  if (bag.view === "skills") {
    const skill = skillAt(...at);
    if (!skill || !bag.xp) return null;
    if (skill === "total") return `Total level: ${styleTotalLevel(bag.xp)}`;
    const xp = bag.xp[skill.style][skill.element];
    return `${styleSkillName(skill.element, skill.style)}: level ${levelForXp(xp)} (${xpBarText(xp)} XP)`;
  }
  if (bag.view === "equipment") {
    const slot = equipmentSlotAt(...at);
    const element = slot ? null : armourAt(...at);
    if (element) {
      const armour = wornArmour(Object.values(bag.possessions.equipment), element);
      return `${capitalize(element)} armour ${armour}: ${armourPercentText(armour)} less damage from ${element}`;
    }
    if (!slot) return null;
    const worn = bag.possessions.equipment[slot];
    return worn ? itemText(worn, bag.offered ? null : "Click to take off") : capitalize(slot);
  }
  const slot = slotAt(...at);
  const item = slot === null ? null : bag.possessions.inventory[slot];
  if (!item) return null;
  if (bag.offered) return itemText(item, offerHint(item, bag.offered.includes(slot!)));
  if (bag.chosen) return itemText(item, !armourMade(item) ? null : bag.chosen.includes(slot!) ? "Click to leave it out" : "Click to choose it");
  if (selling) return itemText(item, sellable(item) ? `Click to sell for ${sellPrice(item).toLocaleString("en-US")} coins` : null);
  return itemText(item, useHint(item));
}


/** "Health potion: click to drink", "Water Talisman: 10% more water damage while you wear it. Click to wear". */
export function itemText(item: ItemType, click: string | null): string {
  const told = [wornEffect(item), click].filter((t) => t !== null).join(". ");
  return told ? `${itemName(item)}: ${told.charAt(0).toLowerCase()}${told.slice(1)}` : itemName(item);
}

/** The top left corner of a tooltip: right below the mouse, or on its other side where it would leave the screen. */
export function tooltipPosition(width: number, height: number, mouse: Point, box: { width: number; height: number }): Point {
  const place = (at: number, size: number, screen: number) =>
    Math.max(MARGIN, at + MOUSE_GAP + size + MARGIN <= screen ? at + MOUSE_GAP : at - MOUSE_GAP - size);
  return { x: place(mouse.x, box.width, width), y: place(mouse.y, box.height, height) };
}

/** Draws the tooltip. Expects a context in screen coordinates. */
export function drawTooltip(ctx: CanvasRenderingContext2D, width: number, height: number, mouse: Point, text: string): void {
  ctx.save();
  ctx.font = FONT;
  const lines = wrapText(text, MAX_TEXT_WIDTH, (s) => ctx.measureText(s).width);
  const box = {
    width: Math.max(...lines.map((l) => ctx.measureText(l).width)) + PADDING * 2,
    height: lines.length * LINE_HEIGHT + PADDING * 2,
  };
  const { x, y } = tooltipPosition(width, height, mouse, box);
  ctx.beginPath();
  ctx.roundRect(x, y, box.width, box.height, 6);
  ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, x + PADDING, y + PADDING + (i + 0.5) * LINE_HEIGHT));
  ctx.restore();
}

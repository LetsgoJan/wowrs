import { itemName, SHOP_ARTICLES, WIZARD_NAME, WIZARD_RANGE, notForSale, type BallState, type PlayerPossessions, type ShopArticle } from "@prymoris/shared";
import { drawItem } from "./itemIcons";
import { besideInventory } from "./inventoryScreen";
import { drawCross, onCross, panelBackground } from "./panelCross";
import { insideRect, type Rect } from "./rect";
import { touchMode } from "./touchMode";

/**
 * The Wizard's shop (see Elemental spells in docs/DESIGN.md): a panel in the middle of the screen
 * with one row per article. Clicking a row buys one (the server decides).
 */

const WIDTH = 300;
const ROW_HEIGHT = 48;
const TITLE_HEIGHT = 34;
const PADDING = 10;
const ICON_SIZE = 32;
const COLORS = { row: "rgba(255, 255, 255, 0.08)", text: "#fff", price: "#ffd54f", sold: "#9e9e9e" };

export interface ShopLayout {
  panel: Rect;
  rows: Rect[];
}

export function shopLayout(width: number, height: number): ShopLayout {
  const panelHeight = TITLE_HEIGHT + SHOP_ARTICLES.length * ROW_HEIGHT + PADDING;
  // In the middle of the screen, on a touch screen of the room next to the inventory.
  const room = touchMode.on ? besideInventory(width, height) : { x: 0, y: 0, width, height };
  const panel = { x: Math.round(room.x + (room.width - WIDTH) / 2), y: Math.round(room.y + (room.height - panelHeight) / 2), width: WIDTH, height: panelHeight };
  const rows = SHOP_ARTICLES.map((_, i) => ({
    x: panel.x + PADDING,
    y: panel.y + TITLE_HEIGHT + i * ROW_HEIGHT,
    width: WIDTH - 2 * PADDING,
    height: ROW_HEIGHT - 4,
  }));
  return { panel, rows };
}

/** The article under the point (screen pixels), or null. */
export function articleAt(width: number, height: number, x: number, y: number): ShopArticle | null {
  const i = shopLayout(width, height).rows.findIndex((r) => insideRect(r, x, y));
  return i < 0 ? null : SHOP_ARTICLES[i];
}

/** Is the point inside the shop panel? (Then a click does not go to the game.) */
export function insideShop(width: number, height: number, x: number, y: number): boolean {
  return insideRect(shopLayout(width, height).panel, x, y);
}

/** Is the point on the cross that closes the shop? */
export function onShopCross(width: number, height: number, x: number, y: number): boolean {
  return onCross(shopLayout(width, height).panel, x, y);
}

/** Is the player within WIZARD_RANGE of a Wizard? The shop closes when it is not, and near it T teleports. */
export function nearWizard(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => b.name === WIZARD_NAME && b.friendly && Math.hypot(b.x - me.x, b.y - me.y) <= WIZARD_RANGE);
}

/** Draws the shop; `questDone`: the player finished Forty Paces. Expects a context in screen coordinates. */
export function drawShop(ctx: CanvasRenderingContext2D, width: number, height: number, possessions: PlayerPossessions, questDone: boolean): void {
  const { panel, rows } = shopLayout(width, height);
  ctx.save();
  ctx.fillStyle = panelBackground();
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Wizard's shop", panel.x + panel.width / 2, panel.y + TITLE_HEIGHT / 2 + 2);
  drawCross(ctx, panel);
  SHOP_ARTICLES.forEach((article, i) => {
    const r = rows[i];
    const sold = notForSale(article.item, { ...possessions, questDone })?.label;
    ctx.fillStyle = COLORS.row;
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.globalAlpha = sold ? 0.5 : 1;
    drawItem(ctx, article.item, r.x + 8 + ICON_SIZE / 2, r.y + r.height / 2, ICON_SIZE);
    ctx.globalAlpha = 1;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = sold ? COLORS.sold : COLORS.text;
    ctx.fillText(itemName(article.item), r.x + 16 + ICON_SIZE, r.y + r.height / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = sold ? COLORS.sold : COLORS.price;
    ctx.fillText(sold ?? `${article.price.toLocaleString("en-US")} coins`, r.x + r.width - 8, r.y + r.height / 2);
  });
  ctx.restore();
}

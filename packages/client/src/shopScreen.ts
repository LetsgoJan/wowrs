import { ITEMS, SHOP_ARTICLES, WIZARD_NAME, WIZARD_RANGE, type BallState, type PlayerPossessions, type ShopArticle } from "@wowrs/shared";
import { drawItem } from "./itemIcons";

/**
 * The Wizard's shop (see Elemental spells in docs/DESIGN.md): a panel in the middle of the screen
 * with one row per article. Clicking a row buys one (the server decides).
 */

const WIDTH = 300;
const ROW_HEIGHT = 48;
const TITLE_HEIGHT = 34;
const PADDING = 10;
const ICON_SIZE = 32;
const COLORS = { background: "rgba(0, 0, 0, 0.6)", row: "rgba(255, 255, 255, 0.08)", text: "#fff", price: "#ffd54f", sold: "#9e9e9e" };

export class ShopScreen {
  open = false;

  reset(): void {
    this.open = false;
  }
}

export interface ShopLayout {
  panel: { x: number; y: number; width: number; height: number };
  rows: { x: number; y: number; width: number; height: number }[];
}

export function shopLayout(width: number, height: number): ShopLayout {
  const panelHeight = TITLE_HEIGHT + SHOP_ARTICLES.length * ROW_HEIGHT + PADDING;
  const panel = { x: Math.round((width - WIDTH) / 2), y: Math.round((height - panelHeight) / 2), width: WIDTH, height: panelHeight };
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
  const i = shopLayout(width, height).rows.findIndex((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height);
  return i < 0 ? null : SHOP_ARTICLES[i];
}

/** Is the point inside the shop panel? (Then a click does not go to the game.) */
export function insideShop(width: number, height: number, x: number, y: number): boolean {
  const { panel } = shopLayout(width, height);
  return x >= panel.x && x < panel.x + panel.width && y >= panel.y && y < panel.y + panel.height;
}

/** Is an article sold out for this player? (The teleport scroll, once bought or used.) */
export function soldOut(article: ShopArticle, possessions: PlayerPossessions): boolean {
  return article.once && (possessions.scrollBought || possessions.teleportUnlocked);
}

/** Is the player within WIZARD_RANGE of a Wizard? The shop closes when it is not, and near it T teleports. */
export function nearWizard(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => b.name === WIZARD_NAME && b.friendly && Math.hypot(b.x - me.x, b.y - me.y) <= WIZARD_RANGE);
}

/** Draws the shop. Expects a context in screen coordinates. */
export function drawShop(ctx: CanvasRenderingContext2D, width: number, height: number, possessions: PlayerPossessions): void {
  const { panel, rows } = shopLayout(width, height);
  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Wizard's shop", panel.x + panel.width / 2, panel.y + TITLE_HEIGHT / 2 + 2);
  SHOP_ARTICLES.forEach((article, i) => {
    const r = rows[i];
    const sold = soldOut(article, possessions);
    ctx.fillStyle = COLORS.row;
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.globalAlpha = sold ? 0.5 : 1;
    drawItem(ctx, article.item, r.x + 8 + ICON_SIZE / 2, r.y + r.height / 2, ICON_SIZE);
    ctx.globalAlpha = 1;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = sold ? COLORS.sold : COLORS.text;
    ctx.fillText(ITEMS[article.item].name, r.x + 16 + ICON_SIZE, r.y + r.height / 2);
    ctx.textAlign = "right";
    ctx.fillStyle = sold ? COLORS.sold : COLORS.price;
    ctx.fillText(sold ? "Sold" : `${article.price.toLocaleString("en-US")} coins`, r.x + r.width - 8, r.y + r.height / 2);
  });
  ctx.restore();
}

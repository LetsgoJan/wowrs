import { ARMOUR_SELL_PRICE, SHOPKEEPER, STORE_RANGE, type BallState } from "@prymoris/shared";
import { insideRect, type Rect } from "./rect";

/**
 * The General Store window (see General Store in docs/DESIGN.md): a small panel in the middle at the top of the screen,
 * opened by the Shopkeeper next to the inventory. Clicking armour in the inventory sells it; "Sell all armour" sells
 * every piece in the inventory (the server decides).
 */

const WIDTH = 300;
const HEIGHT = 92;
const TOP = 70;
const PADDING = 12;
const BUTTON = { width: 130, height: 26 };
const COLORS = {
  background: "rgba(0, 0, 0, 0.6)",
  text: "#fff",
  hint: "#bdbdbd",
  button: "rgba(255, 255, 255, 0.18)",
};

export interface StoreLayout {
  panel: Rect;
  sellAll: Rect;
}

/** Where the panel and its button go on a screen of this width. */
export function storeLayout(width: number): StoreLayout {
  const panel = { x: Math.round((width - WIDTH) / 2), y: TOP, width: WIDTH, height: HEIGHT };
  return { panel, sellAll: { x: panel.x + (WIDTH - BUTTON.width) / 2, y: panel.y + HEIGHT - PADDING - BUTTON.height, ...BUTTON } };
}

/** What is under the point (screen pixels): the "Sell all armour" button, the rest of the panel, or null. */
export function storeTarget(width: number, x: number, y: number): "sellAll" | "panel" | null {
  const layout = storeLayout(width);
  if (!insideRect(layout.panel, x, y)) return null;
  return insideRect(layout.sellAll, x, y) ? "sellAll" : "panel";
}

/** Is the player within STORE_RANGE of the Shopkeeper? The store closes when it is not. */
export function nearShopkeeper(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => b.name === SHOPKEEPER && b.friendly && Math.hypot(b.x - me.x, b.y - me.y) <= STORE_RANGE);
}

/** Draws the store window. Expects a context in screen coordinates. */
export function drawStore(ctx: CanvasRenderingContext2D, width: number): void {
  const { panel, sellAll } = storeLayout(width);
  ctx.save();
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("General Store", panel.x + panel.width / 2, panel.y + PADDING + 9);
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillStyle = COLORS.hint;
  ctx.fillText(`Click armour to sell it: ${ARMOUR_SELL_PRICE} coins each`, panel.x + panel.width / 2, panel.y + PADDING + 32);
  ctx.beginPath();
  ctx.roundRect(sellAll.x, sellAll.y, sellAll.width, sellAll.height, 4);
  ctx.fillStyle = COLORS.button;
  ctx.fill();
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillStyle = COLORS.text;
  ctx.fillText("Sell all armour", sellAll.x + sellAll.width / 2, sellAll.y + sellAll.height / 2);
  ctx.restore();
}

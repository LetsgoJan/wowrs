import {
  MAPS,
  isUsable,
  moveItem,
  notForSale,
  type BallState,
  type Bank,
  type ClientMessage,
  type ItemType,
} from "@prymoris/shared";
import { soloCamera } from "./solo/soloView";
import { screenToWorld, type Aiming } from "./aiming";
import type { SoundPlayer } from "./audio/player";
import { bankTarget } from "./bankScreen";
import { spellAt, styleButtonAt } from "./elementBar";
import type { FreeCamera } from "./freeCamera";
import type { DraggedItem, InventoryDrag, ItemPlace, ItemSlots } from "./inventoryDrag";
import { equipmentSlotAt, insideInventory, slotAt, tabAt, type InventoryScreen } from "./inventoryScreen";
import { articleMenu, bankMenu, inventoryMenu, tellingMenu, wornMenu, type ItemMenu } from "./itemMenu";
import { tooltipAt } from "./itemTooltip";
import { playerAt } from "./playerMenu";
import type { Session } from "./session";
import { articleAt, insideShop, onShopCross } from "./shopScreen";
import { storeTarget } from "./storeScreen";
import { forgeTarget, forgeView, type ForgeChoice } from "./forgeScreen";
import type { TalkWindow } from "./talkWindow";
import type { TradeWindow } from "./tradeWindow";
import type { ViewZoom } from "./viewZoom";

interface Point {
  x: number;
  y: number;
}

/** The parts of the client that the mouse works on. */
export interface MouseParts {
  canvas: HTMLCanvasElement;
  session: Session;
  send(msg: ClientMessage): void;
  sounds: Pick<SoundPlayer, "add">;
  viewZoom: ViewZoom;
  freeCamera: Pick<FreeCamera, "on">;
  aiming: Aiming;
  inventoryScreen: InventoryScreen;
  inventoryDrag: InventoryDrag;
  shop: Pick<TalkWindow, "open" | "close">;
  bank: Pick<TalkWindow, "open" | "close">;
  store: Pick<TalkWindow, "open" | "close">;
  forge: Pick<TalkWindow, "open" | "close">;
  forgeChoice: ForgeChoice;
  trade: Pick<TradeWindow, "isOpen" | "offered">;
  /** The balls as they are on the screen now. */
  shownBalls(): readonly BallState[];
  /** Another player was clicked. */
  onPlayer(player: BallState, at: Point): void;
}

/** What the mouse does over the game: shooting, casting spells, dragging items, and the shop, bank and store. */
export class MouseInput {
  /** Where the mouse is over the game, or null. */
  at: Point | null = null;
  /** The page of the bank that shows, on a touch screen. */
  bankPage = 0;
  private parts: MouseParts;

  constructor(parts: MouseParts) {
    this.parts = parts;
  }

  /** Listens to the mouse over the game. */
  listen(): void {
    const { canvas } = this.parts;
    canvas.addEventListener("mousemove", (e) => this.move({ x: e.offsetX, y: e.offsetY }));
    canvas.addEventListener("mouseleave", () => this.move(null));
    canvas.addEventListener("mousedown", (e) => this.press(e.offsetX, e.offsetY, e.button, e.shiftKey, performance.now()));
    // The wheel over the game zooms; over the chat and the windows it scrolls those. With Ctrl it is the browser's own zoom.
    canvas.addEventListener("wheel", (e) => {
      const { drawnMap, shownArena } = this.parts.session;
      if (e.ctrlKey || !drawnMap) return;
      e.preventDefault();
      if (shownArena) return; // there the camera stands still
      this.parts.viewZoom.wheel(drawnMap, e.deltaY, e.deltaMode);
    }, { passive: false });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.stopShooting();
      this.releaseItem(e.button, e.target === canvas ? { x: e.offsetX, y: e.offsetY } : null, e.shiftKey);
    });
    window.addEventListener("blur", () => {
      this.stopShooting();
      this.parts.inventoryDrag.cancel();
    });
  }

  /** The mouse is at this point of the game now, or not over it (null). */
  move(at: Point | null): void {
    this.at = at;
    if (at) this.parts.inventoryDrag.move(at);
  }

  /**
   * A button went down on the game. On a spell it does the same as its key. On a shop article it buys one; on an inventory
   * or bank slot it starts a click or a drag (see releaseItem), with Shift in the inventory it drops the item, and while trading it offers it; on a worn item it takes it off.
   */
  press(x: number, y: number, button: number, shift: boolean, now: number): void {
    const { canvas, session, send, sounds, freeCamera, aiming, inventoryScreen, inventoryDrag, shop, bank, store, forge, forgeChoice, trade } = this.parts;
    if (!session.possessions || session.fallen) return;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (shop.open && insideShop(w, h, x, y)) {
      const article = articleAt(w, h, x, y);
      if (onShopCross(w, h, x, y)) shop.close();
      else if (article && !this.notForSale(article.item)) send({ type: "buy", item: article.item });
      return;
    }
    const ownBank = this.openBank();
    const inBank = ownBank ? bankTarget(w, h, ownBank, x, y, this.bankPage) : null;
    if (ownBank && inBank) {
      if (inBank === "depositAll") send({ type: "bankDepositAll" });
      else if (inBank === "close") bank.close();
      else if (inBank !== "panel" && "page" in inBank) {
        this.bankPage = inBank.page;
        sounds.add({ sound: "uiClick" });
      } else if (inBank !== "panel") {
        const stack = ownBank[inBank.slot];
        if (stack) inventoryDrag.press({ in: "bank", slot: inBank.slot }, stack.item, { x, y }, button);
      }
      return;
    }
    const inStore = store.open ? storeTarget(w, h, x, y) : null;
    if (inStore) {
      if (inStore === "sellAll") send({ type: "storeSellAll" });
      else if (inStore === "close") store.close();
      return;
    }
    const inForge = forge.open ? forgeTarget(w, h, x, y) : null;
    if (inForge) {
      const { inventory } = session.possessions;
      const slots = forgeChoice.slots(inventory);
      const view = forgeView(inventory, slots);
      if (inForge === "close") forge.close();
      else if (inForge === "fuse" && "item" in view) send({ type: "fuse", slots, item: view.item });
      return;
    }
    const spell = button === 0 ? this.clickableSpell(x, y) : null;
    if (spell) {
      send(spell === "recall" ? { type: "recall" } : { type: "setElement", element: spell });
      return;
    }
    const style = button === 0 && !this.coveredByPanel(x, y) ? styleButtonAt(w, h, x, y) : null;
    if (style) {
      send({ type: "setStyle", style });
      return;
    }
    // On another player: what can be done with that one.
    const player = button === 0 && !this.coveredByPanel(x, y) ? this.playerAt(x, y, now) : null;
    if (player) {
      this.parts.onPlayer(player, { x, y });
      return;
    }
    // Anywhere else on the game: hold the button to shoot or swing there.
    if (button === 0 && !this.coveredByPanel(x, y) && !freeCamera.on) {
      const at = this.worldPoint(x, y, now);
      if (at) send(aiming.press(now, at));
      return;
    }
    if (!inventoryScreen.open) return;
    const tab = tabAt(w, h, x, y);
    if (tab) {
      inventoryScreen.view = tab;
      sounds.add({ sound: "uiClick" });
      return;
    }
    if (inventoryScreen.view === "equipment") {
      const worn = equipmentSlotAt(w, h, x, y);
      if (worn && session.possessions.equipment[worn]) send({ type: "unequip", slot: worn });
      return;
    }
    if (inventoryScreen.view !== "inventory") return;
    const slot = slotAt(w, h, x, y);
    const item = slot === null ? null : session.possessions.inventory[slot];
    if (slot === null || !item) return;
    // While trading a click only offers the item, or takes it back.
    if (trade.isOpen()) {
      this.choose({ type: "tradeItem", slot });
      return;
    }
    if (shift) {
      this.choose({ type: "dropItem", slot });
    } else {
      // What it does is decided when the button is let go: a click, or dragging the item to another slot.
      inventoryDrag.press({ in: "inventory", slot }, item, { x, y }, button);
    }
  }

  /** What holding a finger at this point of the screen tells and offers, or null: nothing is there (see itemMenu.ts). */
  menuAt(x: number, y: number): ItemMenu | null {
    const { canvas, session, inventoryScreen, shop, store, forge, trade } = this.parts;
    const { possessions } = session;
    if (!possessions || session.fallen) return null;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (shop.open && insideShop(w, h, x, y)) {
      const article = onShopCross(w, h, x, y) ? null : articleAt(w, h, x, y);
      return article && articleMenu(article, this.notForSale(article.item));
    }
    const ownBank = this.openBank();
    const place = this.itemPlaceAt(x, y);
    if (place?.in === "bank") {
      const stack = ownBank?.[place.slot];
      return stack ? bankMenu(stack, place.slot) : null;
    }
    if (ownBank && bankTarget(w, h, ownBank, x, y, this.bankPage)) return null;
    if ((store.open && storeTarget(w, h, x, y)) || (forge.open && forgeTarget(w, h, x, y))) return null;
    if (!inventoryScreen.open || !insideInventory(w, h, x, y) || tabAt(w, h, x, y)) return null;
    if (place) {
      const item = possessions.inventory[place.slot];
      return item ? inventoryMenu(item, place.slot, { bank: ownBank !== null, store: store.open, forge: forge.open, offered: trade.offered() }) : null;
    }
    const slot = inventoryScreen.view === "equipment" ? equipmentSlotAt(w, h, x, y) : null;
    const worn = slot && possessions.equipment[slot];
    if (slot && worn) return wornMenu(worn, slot);
    const told = tooltipAt(w, h, { x, y }, false, { view: inventoryScreen.view, possessions, xp: session.me()?.styleXp ?? null });
    return told ? tellingMenu(told) : null;
  }

  /** Does what a button of the menu of an item says; also an item dropped or offered with a click. */
  choose(message: ClientMessage): void {
    const { session, send, sounds } = this.parts;
    send(message);
    if (message.type === "tradeItem") sounds.add({ sound: "uiClick" });
    if (message.type !== "dropItem") return;
    session.droppedItem = true;
    sounds.add({ sound: "thud" });
  }

  /** Why the player cannot buy this at all, or null. */
  private notForSale(item: ItemType): string | null {
    const { session } = this.parts;
    return notForSale(item, { ...session.possessions, questDone: session.quests.some((q) => q.id === "fortyPaces" && q.done) })?.label ?? null;
  }

  /** Every frame: while the button is held, the server follows the mouse (also when only the camera moves). */
  update(now: number): void {
    const { session, send, aiming, inventoryDrag } = this.parts;
    if (session.fallen) {
      this.stopShooting();
      inventoryDrag.cancel();
    } else if (aiming.shooting) {
      const msg = aiming.update(now, this.at ? this.worldPoint(this.at.x, this.at.y, now) : null);
      if (msg) send(msg);
    }
  }

  /** The item that is being dragged now, or null. */
  dragged(): DraggedItem | null {
    const { inventoryDrag } = this.parts;
    const slots = this.itemSlots();
    return slots && inventoryDrag.dragged(slots);
  }

  /** The mouse pointer (CSS) for what is under it; `inGame`: there is a player to aim with. */
  cursor(inGame: boolean): string {
    const { canvas, session, inventoryScreen } = this.parts;
    if (this.dragged()) return "grabbing";
    if (!this.at) return "";
    const { x, y } = this.at;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const covered = this.coveredByPanel(x, y);
    const onTab = inventoryScreen.open && !session.fallen && tabAt(w, h, x, y);
    if (onTab || this.clickableSpell(x, y) || (!covered && styleButtonAt(w, h, x, y))) return "pointer";
    if (inGame && !covered && this.playerAt(x, y, performance.now())) return "pointer";
    return inGame && !covered ? "crosshair" : "";
  }

  /** Is the open shop, bank or inventory screen at this point of the screen? They lie over the spells and the chat. */
  coveredByPanel(x: number, y: number): boolean {
    const { canvas, inventoryScreen, shop, store, forge } = this.parts;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const own = this.openBank();
    return (shop.open && insideShop(w, h, x, y)) || (own !== null && bankTarget(w, h, own, x, y, this.bankPage) !== null) || (store.open && storeTarget(w, h, x, y) !== null) || (forge.open && forgeTarget(w, h, x, y) !== null) || (inventoryScreen.open && insideInventory(w, h, x, y));
  }

  /** Is there a panel or a button of the game (a spell, a combat style) at this point of the screen? */
  hasControlAt(x: number, y: number): boolean {
    const { canvas } = this.parts;
    return this.coveredByPanel(x, y) || this.clickableSpell(x, y) !== null || styleButtonAt(canvas.clientWidth, canvas.clientHeight, x, y) !== null;
  }

  /** The bank of the own player while its window is open, or null. */
  openBank(): Bank | null {
    const { session, bank } = this.parts;
    return bank.open ? (session.possessions?.bank ?? null) : null;
  }

  /** Lets go of the mouse button for shooting or swinging, if it was held. */
  stopShooting(): void {
    const { send, aiming } = this.parts;
    const msg = aiming.release();
    if (msg) send(msg);
  }

  /** The other player at this point of the screen, or null; `slack`: pixels next to it that count too. Not in a private battle. */
  playerAt(x: number, y: number, now: number, slack = 0): BallState | null {
    const { session, freeCamera, viewZoom, shownBalls } = this.parts;
    if (freeCamera.on || session.fallen || session.inPrivate || !session.mapId) return null;
    const at = this.worldPoint(x, y, now);
    return at && playerAt(at, shownBalls(), session.myId, session.mapId, slack / viewZoom.on(MAPS[session.mapId]));
  }

  /** The point of the world under a point of the screen (the camera follows the own ball), or null. */
  private worldPoint(x: number, y: number, now: number): Point | null {
    const { canvas, session, viewZoom } = this.parts;
    const me = session.predictor.position(now);
    if (!me || !session.mapId) return null;
    const screen = { width: canvas.clientWidth, height: canvas.clientHeight };
    // In the arena of a solo boss the camera stands still.
    const arena = session.shownArena && soloCamera(screen);
    return screenToWorld({ x, y }, screen, arena || me, arena ? arena.zoom : viewZoom.on(MAPS[session.mapId]));
  }

  /** The spell at a point of the screen that a click casts, or null. */
  private clickableSpell(x: number, y: number): ReturnType<typeof spellAt> {
    const { canvas, session } = this.parts;
    if (!session.possessions || session.fallen || session.newcomer || this.coveredByPanel(x, y)) return null;
    return spellAt(canvas.clientWidth, canvas.clientHeight, x, y);
  }

  /** The slots that items can be dragged from now: the open bank, and the inventory while it shows. */
  private itemSlots(): ItemSlots | null {
    const { session } = this.parts;
    return session.possessions ? { inventory: this.inventoryShown() ? session.possessions.inventory : [], bank: this.openBank() } : null;
  }

  private inventoryShown(): boolean {
    const { inventoryScreen } = this.parts;
    return inventoryScreen.open && inventoryScreen.view === "inventory";
  }

  /** The slot of the open bank or inventory at this point of the game, or null. The bank lies on top. */
  private itemPlaceAt(x: number, y: number): ItemPlace | null {
    const { canvas } = this.parts;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const own = this.openBank();
    const inBank = own && bankTarget(w, h, own, x, y, this.bankPage);
    if (inBank) return typeof inBank === "object" && "slot" in inBank ? { in: "bank", slot: inBank.slot } : null;
    const slot = this.inventoryShown() ? slotAt(w, h, x, y) : null;
    return slot === null ? null : { in: "inventory", slot };
  }

  /** Lets go of an item of the inventory or the bank, at this point of the game (null: outside it): a click on it, or it was dragged to another slot. */
  releaseItem(button: number, at: Point | null, shift: boolean): void {
    const { session, send, inventoryDrag } = this.parts;
    const slots = this.itemSlots();
    if (!session.possessions || !slots || session.fallen) {
      inventoryDrag.cancel();
      return;
    }
    if (at) inventoryDrag.move(at);
    const result = inventoryDrag.release(slots, at && this.itemPlaceAt(at.x, at.y), button);
    if (!result) return;
    if (result.type === "click") {
      if (result.at.in === "bank") send({ type: "bankWithdraw", slot: result.at.slot, all: shift });
      else this.clickItem(result.at.slot, session.possessions.inventory[result.at.slot]);
      return;
    }
    const { from, to } = result;
    if (from.in !== to.in) {
      if (to.in === "bank") send({ type: "bankDeposit", slot: from.slot, to: to.slot });
      else send({ type: "bankWithdraw", slot: from.slot, to: to.slot, all: shift });
      return;
    }
    // Shown right away; the server does the same and sends its inventory and bank.
    if (from.in === "bank") {
      const moved = [...(session.possessions.bank ?? [])];
      if (!moveItem(moved, from.slot, to.slot)) return;
      session.possessions = { ...session.possessions, bank: moved };
      send({ type: "bankMove", from: from.slot, to: to.slot });
      return;
    }
    const inventory = [...session.possessions.inventory];
    if (!moveItem(inventory, from.slot, to.slot)) return;
    session.possessions = { ...session.possessions, inventory };
    send({ type: "moveItem", from: from.slot, to: to.slot });
  }

  /** A click on an item in the inventory (without Shift). */
  private clickItem(slot: number, item: ItemType | null): void {
    const { session, send, sounds, store, forge, forgeChoice } = this.parts;
    // At the forge it chooses armour, or leaves it out again.
    if (forge.open) {
      if (session.possessions && forgeChoice.toggle(session.possessions.inventory, slot)) sounds.add({ sound: "uiClick" });
      return;
    }
    // With the store open it sells the item, with the bank open it goes into the bank (the server says so when it cannot).
    if (store.open) send({ type: "storeSell", slot });
    else if (this.openBank()) send({ type: "bankDeposit", slot });
    else if (item && isUsable(item)) send({ type: "useItem", slot });
  }
}

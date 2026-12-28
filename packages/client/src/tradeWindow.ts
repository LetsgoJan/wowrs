import { type ClientMessage, type ItemType, type PlayerPossessions, type TradeView } from "@prymoris/shared";
import { itemText } from "./itemTooltip";
import { controlText } from "./controlText";
import { element } from "./dom";
import { coinsText } from "./inventoryScreen";
import { drawItem } from "./itemIcons";
import { canAccept, readCoins, tradeStatus } from "./tradeText";

/**
 * The window of a trade with another player (see Trading in docs/DESIGN.md): both offers, and the button to accept them.
 * The server opens and closes it, and decides everything.
 */

const ICON_SIZE = 34;

export interface TradeHandlers {
  send(message: ClientMessage): void;
  /** The window opens: other windows make room for it. */
  onOpen(): void;
  /** A button was clicked. */
  onClick(): void;
  /** The keyboard goes to the window, so keys held for the game must be released. */
  onFocus(): void;
}

export class TradeWindow {
  private root = document.querySelector<HTMLElement>("#trade")!;
  private heading = this.root.querySelector<HTMLElement>("h2")!;
  private mine = this.root.querySelector<HTMLElement>("#trade-mine")!;
  private theirs = this.root.querySelector<HTMLElement>("#trade-theirs")!;
  private theirName = this.root.querySelector<HTMLElement>("#trade-their-name")!;
  private theirCoins = this.root.querySelector<HTMLElement>("#trade-their-coins")!;
  private coins = this.root.querySelector<HTMLInputElement>("#trade-coins")!;
  private status = this.root.querySelector<HTMLElement>("#trade-status")!;
  private accept = this.root.querySelector<HTMLButtonElement>("#trade-accept")!;
  private view: TradeView | null = null;
  private have = 0;
  private handlers: TradeHandlers;

  constructor(handlers: TradeHandlers) {
    this.handlers = handlers;
    this.accept.addEventListener("click", () => handlers.send({ type: "tradeAccept" }));
    for (const el of this.root.querySelectorAll(".close, #trade-cancel")) el.addEventListener("click", () => this.cancel());
    this.coins.addEventListener("change", () => this.offerCoins());
    this.coins.addEventListener("focus", () => this.coins.select());
    this.root.addEventListener("focusin", () => handlers.onFocus());
    this.root.addEventListener("click", (e) => {
      const clicked = (e.target as Element).closest("button");
      if (!clicked) return;
      handlers.onClick();
      if (e.detail > 0) clicked.blur(); // a click gives the keyboard back to the game
    });
    // Before the game sees it: Escape and Enter leave the coins first, then Escape stops the trade.
    window.addEventListener(
      "keydown",
      (e) => {
        if (!this.isOpen()) return;
        const typing = document.activeElement === this.coins;
        if (e.key === "Enter" && typing) {
          e.stopImmediatePropagation();
          this.coins.blur();
        } else if (e.key === "Escape") {
          e.stopImmediatePropagation();
          if (typing) this.coins.blur();
          else this.cancel();
        }
      },
      { capture: true },
    );
  }

  isOpen(): boolean {
    return this.view !== null;
  }

  /** The slots of the inventory that are in the own offer, or null when there is no trade. */
  offered(): readonly number[] | null {
    return this.view?.mine.slots ?? null;
  }

  /** Asks the server to stop the trade; the window closes when it did. */
  cancel(): void {
    this.handlers.send({ type: "tradeCancel" });
  }

  /** What the server says of the trade; null: there is none (any more). */
  show(view: TradeView | null, possessions: PlayerPossessions | null): void {
    const opens = view !== null && this.view === null;
    this.view = view;
    this.root.hidden = view === null;
    if (!view) {
      if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      return;
    }
    if (opens) this.handlers.onOpen();
    this.have = possessions?.coins ?? 0;
    this.heading.textContent = `Trade with ${view.partner}`;
    this.theirName.textContent = `${view.partner} offers`;
    this.mine.replaceChildren(...view.mine.slots.flatMap((slot) => {
      const item = possessions?.inventory[slot];
      if (!item) return [];
      const el = element("button", "trade-item", itemPicture(item));
      el.type = "button";
      el.title = itemText(item, "Click to take it back");
      el.setAttribute("aria-label", el.title);
      el.addEventListener("click", () => this.handlers.send({ type: "tradeItem", slot }));
      return [el];
    }));
    this.theirs.replaceChildren(...view.theirs.items.map((item) => {
      const el = element("span", "trade-item", itemPicture(item));
      el.title = itemText(item, null);
      return el;
    }));
    this.theirCoins.textContent = `${coinsText(view.theirs.coins)} coins`;
    // Not while the player is typing.
    if (opens || document.activeElement !== this.coins) this.coins.value = String(view.mine.coins);
    this.mine.parentElement!.classList.toggle("accepted", view.mine.accepted);
    this.theirs.parentElement!.classList.toggle("accepted", view.theirs.accepted);
    this.status.textContent = controlText(tradeStatus(view));
    this.accept.disabled = !canAccept(view);
    this.accept.textContent = view.mine.accepted ? "Accepted" : "Accept";
  }

  private offerCoins(): void {
    if (!this.view) return;
    const coins = readCoins(this.coins.value, this.have);
    this.coins.value = String(coins ?? this.view.mine.coins);
    if (coins !== null) this.handlers.send({ type: "tradeCoins", coins });
  }
}

/** The picture of an item, sharp on every screen. */
function itemPicture(item: ItemType): HTMLCanvasElement {
  const canvas = element("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.height = Math.round(ICON_SIZE * dpr);
  canvas.style.width = canvas.style.height = `${ICON_SIZE}px`;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  drawItem(ctx, item, ICON_SIZE / 2, ICON_SIZE / 2, ICON_SIZE * 0.85);
  return canvas;
}

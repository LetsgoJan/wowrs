import {
  armourMade,
  isTradable,
  itemName,
  sellPrice,
  sellable,
  useHint,
  wornEffect,
  type BankStack,
  type ClientMessage,
  type EquipmentSlot,
  type ItemType,
  type ShopArticle,
} from "@prymoris/shared";
import { touchText } from "./controlText";
import { element } from "./dom";

/**
 * The menu of an item on a touch screen (see On a touch screen in docs/DESIGN.md): holding a finger on it tells what the
 * tooltip of the mouse tells, with a button for everything that can be done with it.
 */

export interface ItemMenu {
  title: string;
  text: string | null;
  choices: { label: string; message: ClientMessage }[];
  /** Does a tap do something? Otherwise a tap opens the menu too. */
  tap: boolean;
  /** Can it be dragged to another slot? */
  drag: boolean;
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const effect = (item: ItemType) => {
  const text = wornEffect(item);
  return text ? `${sentence(text)}.` : null;
};

/** What of the game decides what can be done with an item in the inventory. */
export interface InventoryUse {
  bank: boolean;
  store: boolean;
  /** With the forge open a tap chooses armour. */
  forge?: boolean;
  /** While trading: the slots that are offered. */
  offered: readonly number[] | null;
}

export function inventoryMenu(item: ItemType, slot: number, { bank, store, forge, offered }: InventoryUse): ItemMenu {
  const menu = { title: itemName(item), text: effect(item) };
  if (offered) {
    const isOffered = offered.includes(slot);
    if (!isOffered && !isTradable(item)) return { ...menu, text: "You cannot trade it.", choices: [], tap: false, drag: false };
    return { ...menu, choices: [{ label: isOffered ? "Take it back" : "Offer", message: { type: "tradeItem", slot } }], tap: true, drag: false };
  }
  if (forge) return { ...menu, choices: [{ label: "Drop", message: { type: "dropItem", slot } }], tap: armourMade(item) !== undefined, drag: true };
  const choices: ItemMenu["choices"] = [];
  const hint = useHint(item);
  if (store) {
    if (sellable(item)) choices.push({ label: `Sell for ${sellPrice(item).toLocaleString("en-US")} coins`, message: { type: "storeSell", slot } });
  } else if (bank) choices.push({ label: "Put in the bank", message: { type: "bankDeposit", slot } });
  else if (hint) choices.push({ label: sentence(hint.replace(/^Click to /, "")), message: { type: "useItem", slot } });
  return { ...menu, choices: [...choices, { label: "Drop", message: { type: "dropItem", slot } }], tap: choices.length > 0, drag: true };
}

export function bankMenu({ item, count }: BankStack, slot: number): ItemMenu {
  const many = count > 1;
  return {
    title: many ? `${itemName(item)} (${count.toLocaleString("en-US")})` : itemName(item),
    text: effect(item),
    choices: [
      { label: many ? "Take one" : "Take", message: { type: "bankWithdraw", slot, all: false } },
      ...(many ? [{ label: "Take as many as fit", message: { type: "bankWithdraw", slot, all: true } } as const] : []),
    ],
    tap: true,
    drag: true,
  };
}

export function wornMenu(item: ItemType, slot: EquipmentSlot): ItemMenu {
  return { title: itemName(item), text: effect(item), choices: [{ label: "Take off", message: { type: "unequip", slot } }], tap: true, drag: false };
}

/** `sold`: why it cannot be bought, or null. */
export function articleMenu(article: ShopArticle, sold: string | null): ItemMenu {
  return {
    title: itemName(article.item),
    text: touchText(article.description),
    choices: sold ? [] : [{ label: `Buy for ${article.price.toLocaleString("en-US")} coins`, message: { type: "buy", item: article.item as Extract<ClientMessage, { type: "buy" }>["item"] } }],
    tap: !sold,
    drag: false,
  };
}

/** Only tells something, e.g. the level of a skill. */
export const tellingMenu = (title: string): ItemMenu => ({ title, text: null, choices: [], tap: false, drag: false });

/** Distance to the finger, and the least distance to the edge of the screen. */
const GAP = 16;
const MARGIN = 6;

/** The top left corner of the menu: left of the finger (or right of it, where that does not fit), at its height. */
export function menuPosition(screen: { width: number; height: number }, at: { x: number; y: number }, box: { width: number; height: number }): { x: number; y: number } {
  const left = at.x - GAP - box.width;
  const x = left >= MARGIN ? left : Math.min(at.x + GAP, screen.width - MARGIN - box.width);
  return { x: Math.max(MARGIN, x), y: Math.max(MARGIN, Math.min(at.y - box.height / 2, screen.height - MARGIN - box.height)) };
}

/** The menu on the page. */
export class ItemMenuPanel {
  private root = document.querySelector<HTMLElement>("#item-menu")!;
  private stillThere: () => boolean = () => false;
  private onChoose: (message: ClientMessage) => void;

  constructor(onChoose: (message: ClientMessage) => void) {
    this.onChoose = onChoose;
    // A tap anywhere else only closes it.
    window.addEventListener("pointerdown", (e) => {
      if (this.root.hidden || this.root.contains(e.target as Node)) return;
      e.stopPropagation();
      this.close();
    }, { capture: true });
  }

  /** `stillThere`: the menu closes when this is not true any more. */
  open(menu: ItemMenu, at: { x: number; y: number }, stillThere: () => boolean): void {
    this.stillThere = stillThere;
    this.root.replaceChildren(
      element("h3", "", menu.title),
      ...(menu.text ? [element("p", "", menu.text)] : []),
      ...menu.choices.map(({ label, message }) => {
        const button = element("button", "plank small", label);
        button.type = "button";
        button.addEventListener("click", () => {
          const there = this.stillThere();
          this.close();
          if (there) this.onChoose(message);
        });
        return button;
      }),
    );
    this.root.hidden = false;
    const { x, y } = menuPosition({ width: window.innerWidth, height: window.innerHeight }, at, { width: this.root.offsetWidth, height: this.root.offsetHeight });
    this.root.style.left = `${x}px`;
    this.root.style.top = `${y}px`;
  }

  /** Every frame. */
  update(): void {
    if (!this.root.hidden && !this.stillThere()) this.close();
  }

  close(): void {
    this.root.hidden = true;
  }
}

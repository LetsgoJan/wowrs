import { TRADE_RANGE, countItem, type BallState, type Inventory } from "@prymoris/shared";
import type { ActionHint } from "./actionHint";
import { drawItem } from "./itemIcons";
import { drawViewIcon } from "./panelIcons";
import { drawPotionCooldown, type VisibleCooldown } from "./potionCooldown";

/**
 * The buttons for what the keys do, on a touch screen (see On a touch screen in docs/DESIGN.md): the inventory, the quest
 * log and the chat below the menu, a potion in the corner, and next to the thumb what can be done here.
 */

/** What a hint says without its key: "Press {action} to talk" becomes "Talk". */
export function hintAction(hint: string): string {
  const what = hint.replace(/^Press \{\w+\} to /, "");
  return what.charAt(0).toUpperCase() + what.slice(1);
}

/** The text on a button: without the explanation between brackets, that is in the hint above the player. */
const buttonText = (hint: string) => hintAction(hint).replace(/ \(.*\)$/, "");

/** What the buttons depend on. */
export interface TouchSituation {
  /** Dead, in a conversation, or in a window, the shop, the bank or the store, that close with their cross: nothing to do here. */
  busy: boolean;
  /** What the action key does here (see Session.actionHint). */
  actionHint: string | null;
  /** The own player is doing a job: the action button plays it. */
  working: boolean;
  /** Teleporting is possible here, but maybe locked; null: not here. */
  teleport: { locked: boolean } | null;
  /** Who asks to trade. */
  askedToTrade: string | null;
  /** Another player is close enough to trade with. */
  playerNear: boolean;
}

export interface ShownButtons {
  action: string | null;
  teleport: ActionHint | null;
  trade: string | null;
}

/** The buttons next to the thumb now; `lastAction` is what the action button said last: while doing a job it goes on saying that. */
export function shownButtons(now: TouchSituation, lastAction: string | null): ShownButtons {
  if (now.busy) return { action: null, teleport: null, trade: null };
  const action = now.actionHint !== null ? buttonText(now.actionHint) : now.working ? (lastAction ?? "Go") : null;
  return {
    action,
    teleport: now.teleport && { text: "Teleport", locked: now.teleport.locked },
    trade: now.askedToTrade !== null ? `Trade with ${now.askedToTrade}` : now.playerNear ? "Trade" : null,
  };
}

/** Is there another player close enough to trade with? The server decides whether they may. */
export function playerNear(me: BallState, balls: readonly BallState[]): boolean {
  return balls.some((b) => !b.isNpc && b.id !== me.id && Math.hypot(b.x - me.x, b.y - me.y) <= TRADE_RANGE);
}

export interface TouchButtonHandlers {
  onInventory(): void;
  onQuestLog(): void;
  onChat(): void;
  onDrinkPotion(): void;
  onTeleport(): void;
  onTrade(): void;
  /** The action button went down or was let go: some jobs hold it. */
  onAction(pressed: boolean): void;
}

const find = (id: string) => document.querySelector<HTMLButtonElement>(id)!;

export class TouchButtons {
  private action = find("#touch-action");
  private teleport = find("#touch-teleport");
  private trade = find("#touch-trade");
  private chatBadge = document.querySelector<HTMLElement>("#touch-chat .badge")!;
  private potion = find("#touch-potion").querySelector("canvas")!;
  private bag = find("#touch-inventory").querySelector("canvas")!;
  private handlers: TouchButtonHandlers;
  /** The finger on the action button, or null. */
  private holding: number | null = null;
  private lastAction: string | null = null;
  /** What the potion button shows, to draw it only when that changes. */
  private drawnPotion = "";

  constructor(handlers: TouchButtonHandlers) {
    this.handlers = handlers;
    const press = (el: HTMLElement, f: (e: PointerEvent) => void) => {
      // Right when the finger lands: a browser makes no click of a second finger, next to one on a stick.
      el.addEventListener("pointerdown", f);
      // And no click afterwards, that would take the keyboard or zoom the page.
      el.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
    };
    press(find("#touch-inventory"), () => handlers.onInventory());
    press(find("#touch-quests"), () => handlers.onQuestLog());
    press(find("#touch-chat"), () => handlers.onChat());
    press(find("#touch-potion"), () => handlers.onDrinkPotion());
    press(this.teleport, () => handlers.onTeleport());
    press(this.trade, () => handlers.onTrade());
    press(this.action, (e) => {
      if (this.holding !== null) return;
      this.holding = e.pointerId;
      handlers.onAction(true);
    });
    for (const type of ["pointerup", "pointercancel"] as const) {
      window.addEventListener(type, (e) => {
        if (e.pointerId === this.holding) this.release();
      });
    }
  }

  /** Lets go of the action button, if a finger is on it. */
  release(): void {
    if (this.holding === null) return;
    this.holding = null;
    this.handlers.onAction(false);
  }

  /** Every frame: which buttons there are, how many messages are unread, and the potions. */
  update(situation: TouchSituation, unread: number, inventory: Inventory | null, cooldown: VisibleCooldown | null): void {
    const shown = shownButtons(situation, this.lastAction);
    if (shown.action !== null) this.lastAction = shown.action;
    show(this.action, shown.action);
    show(this.teleport, shown.teleport?.text ?? null);
    this.teleport.classList.toggle("locked", shown.teleport?.locked ?? false);
    show(this.trade, shown.trade);
    const news = unread > 0 ? String(unread) : "";
    if (this.chatBadge.textContent !== news) this.chatBadge.textContent = news;
    this.drawBag();
    this.drawPotion(inventory ? countItem(inventory, "healthPotion") : 0, cooldown);
  }

  /** The brown bag of the tab, that shows instead of the outline while the inventory is open (see style.css); drawn when its size changed. */
  private drawBag(): void {
    const { bag } = this;
    const size = bag.clientWidth;
    const pixels = Math.round(size * (window.devicePixelRatio || 1));
    if (size === 0 || bag.width === pixels) return;
    bag.width = pixels;
    bag.height = pixels;
    const ctx = bag.getContext("2d")!;
    ctx.scale(pixels / size, pixels / size);
    drawViewIcon(ctx, "inventory", size / 2, size / 2, size);
  }

  private drawPotion(count: number, cooldown: VisibleCooldown | null): void {
    const { potion } = this;
    const size = potion.clientWidth;
    const pixels = Math.round(size * (window.devicePixelRatio || 1));
    const state = `${pixels} ${count} ${cooldown?.fraction}`;
    if (size === 0 || state === this.drawnPotion) return;
    this.drawnPotion = state;
    potion.width = pixels;
    potion.height = pixels;
    const ctx = potion.getContext("2d")!;
    ctx.scale(pixels / size, pixels / size);
    ctx.globalAlpha = count > 0 ? 1 : 0.35;
    drawItem(ctx, "healthPotion", size / 2, size / 2, size * 0.75);
    if (cooldown && count > 0) drawPotionCooldown(ctx, { x: 0, y: 0, width: size, height: size }, cooldown);
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "alphabetic";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#000";
    ctx.fillStyle = "#fff";
    ctx.strokeText(String(count), size - 3, size - 4);
    ctx.fillText(String(count), size - 3, size - 4);
  }
}

/** Shows a button with this text, or hides it (null). */
function show(el: HTMLElement, text: string | null): void {
  el.hidden = text === null;
  if (text !== null && el.textContent !== text) el.textContent = text;
}

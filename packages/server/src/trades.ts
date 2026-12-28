import {
  isPlainItem,
  itemName,
  TRADE_LOCK_MS,
  TRADE_MAX_DISTANCE,
  TRADE_NOTICES,
  TRADE_RANGE,
  TRADE_REQUEST_INTERVAL_MS,
  TRADE_REQUEST_MS,
  emptyInventory,
  hasRoomFor,
  inArena,
  isTradable,
  itemsOf,
  swapOffers,
  type ItemType,
  type TradeOffer,
  type TradeSide,
  type TradeView,
} from "@prymoris/shared";
import type { Ball } from "./ball";
import type { World } from "./world";

/** A trade that was done: who to save, and a line for the log of the server. */
export interface FinishedTrade {
  ids: [string, string];
  log: string;
}

/** A player in a trade, with its offer: each slot with the item that was in it. */
interface Trader {
  id: string;
  items: { slot: number; item: ItemType }[];
  coins: number;
  accepted: boolean;
  /** Its time since the last damage at the previous tick: when that did not grow, it lost health. */
  msSinceDamage: number;
}

interface Trade {
  traders: [Trader, Trader];
  msSinceChange: number;
}

interface Request {
  from: string;
  to: string;
  /** How long ago it was sent. */
  ms: number;
}

/**
 * The trades between players (see Trading in docs/DESIGN.md): who asks whom, what they offer, and the swap. What they
 * offer stays in their inventories until then, so nothing is lost when a trade stops.
 */
export class Trades {
  private requests: Request[] = [];
  private trades = new Map<string, Trade>();
  private finished: FinishedTrade[] = [];

  /** `worlds`: the maps that players share. */
  constructor(
    private worlds: readonly World[],
    private tellAnywhere: (id: string, text: string) => void,
  ) {}

  isTrading(id: string): boolean {
    return this.trades.has(id);
  }

  /**
   * A player asks the nearest player to trade, or accepts the request of the nearest one that asked it. With `to` it is
   * about that player only.
   */
  ask(id: string, to?: string): void {
    if (this.isTrading(id)) return;
    const world = this.worldOf(id);
    const me = world?.player(id);
    if (!world || !me || !mayTrade(me, world)) {
      this.tellAnywhere(id, TRADE_NOTICES.notHere);
      return;
    }
    const wanted = (b: Ball) => to === undefined || b.id === to;
    const asker = this.askerOf(id, wanted);
    if (asker) {
      this.start(asker, me);
      return;
    }
    const other = this.nearest(me, world, (b) => wanted(b) && !this.isTrading(b.id)) ?? this.nearest(me, world, wanted);
    if (!other) world.tell(id, to === undefined ? TRADE_NOTICES.nobody : this.whyNot(to, world));
    else if (this.isTrading(other.id)) world.tell(id, `${other.name} is already trading.`);
    else if (this.requests.some((r) => r.from === id && r.ms < TRADE_REQUEST_INTERVAL_MS)) world.tell(id, TRADE_NOTICES.tooFast);
    else {
      this.requests = this.requests.filter((r) => r.from !== id);
      this.requests.push({ from: id, to: other.id, ms: 0 });
      this.news(id, `You asked ${other.name} to trade.`);
    }
  }

  /** Offers the item in an inventory slot, or takes it back. */
  toggleItem(id: string, slot: number): void {
    const trade = this.trades.get(id);
    const item = this.ball(id)?.inventory?.[slot];
    if (!trade || !item) return;
    const me = sideOf(trade, id);
    if (me.items.some((i) => i.slot === slot)) me.items = me.items.filter((i) => i.slot !== slot);
    else if (isTradable(item)) me.items.push({ slot, item });
    else {
      this.worldOf(id)?.tell(id, TRADE_NOTICES.untradable);
      return;
    }
    changed(trade);
  }

  /** Offers this many coins, at most what the player has. */
  setCoins(id: string, coins: number): void {
    const trade = this.trades.get(id);
    if (!trade) return;
    const me = sideOf(trade, id);
    const offered = Math.min(coins, this.ball(id)?.coins ?? 0);
    if (offered === me.coins) return;
    me.coins = offered;
    changed(trade);
  }

  /** A player agrees with both offers as they are now; the second one makes the swap. */
  accept(id: string): void {
    const trade = this.trades.get(id);
    if (!trade || !this.check(trade) || trade.msSinceChange < TRADE_LOCK_MS || isEmpty(trade)) return;
    sideOf(trade, id).accepted = true;
    if (trade.traders.every((t) => t.accepted)) this.swap(trade);
  }

  /** A player stops its trade; also to call when it leaves the game. */
  cancel(id: string): void {
    const trade = this.trades.get(id);
    if (trade) this.stop(trade, id);
  }

  /** After the tick of the worlds: old requests are gone, and trades stop that cannot go on. */
  tick(dtMs: number): void {
    for (const r of this.requests) r.ms += dtMs;
    this.requests = this.requests.filter((r) => r.ms < TRADE_REQUEST_MS);
    for (const trade of new Set(this.trades.values())) {
      trade.msSinceChange += dtMs;
      if (!this.check(trade)) continue;
      const hurt = trade.traders.some((t) => {
        const before = t.msSinceDamage;
        t.msSinceDamage = this.ball(t.id)!.msSinceDamage;
        return t.msSinceDamage <= before;
      });
      if (hurt) this.stop(trade);
    }
  }

  /** The trade a player is in as it sees it, or null. */
  viewOf(id: string): TradeView | null {
    const trade = this.trades.get(id);
    if (!trade) return null;
    const me = sideOf(trade, id);
    const other = trade.traders.find((t) => t !== me)!;
    return {
      partner: this.ball(other.id)?.name ?? "?",
      mine: { ...offerOf(me), accepted: me.accepted },
      theirs: { items: other.items.map((i) => i.item), coins: other.coins, accepted: other.accepted },
      locked: trade.msSinceChange < TRADE_LOCK_MS,
    };
  }

  /** The name of the player whose request this player can accept now, or null. */
  askedBy(id: string): string | null {
    return this.isTrading(id) ? null : (this.askerOf(id)?.name ?? null);
  }

  /** The trades that were done since the previous call. */
  takeFinished(): FinishedTrade[] {
    return this.finished.splice(0);
  }

  private start(a: Ball, b: Ball): void {
    const trader = ({ id, msSinceDamage }: Ball): Trader => ({ id, items: [], coins: 0, accepted: false, msSinceDamage });
    const trade: Trade = { traders: [trader(a), trader(b)], msSinceChange: 0 };
    for (const { id } of trade.traders) this.trades.set(id, trade);
    // Its own requests are gone, and it can ask again right after this trade.
    this.requests = this.requests.filter((r) => ![a.id, b.id].includes(r.from));
  }

  /** `by`: who stopped it, if somebody did. */
  private stop(trade: Trade, by?: string): void {
    const name = by && this.ball(by)?.name;
    this.remove(trade);
    for (const { id } of trade.traders) if (id !== by) this.news(id, name ? `${name} stopped the trade.` : TRADE_NOTICES.stopped);
    if (by) this.news(by, TRADE_NOTICES.stopped);
  }

  private remove(trade: Trade): void {
    for (const { id } of trade.traders) this.trades.delete(id);
  }

  /** Stops the trade when the players cannot go on with it, and takes out of the offers what is not there any more. Whether it goes on. */
  private check(trade: Trade): boolean {
    const [a, b] = trade.traders.map((t) => this.ball(t.id));
    const world = a && this.worldOf(a.id);
    if (!a || !b || !world?.player(b.id) || !mayTrade(a, world) || !mayTrade(b, world) || Math.hypot(a.x - b.x, a.y - b.y) > TRADE_MAX_DISTANCE) {
      this.stop(trade);
      return false;
    }
    for (const [trader, ball] of [[trade.traders[0], a], [trade.traders[1], b]] as const) {
      const items = trader.items.filter(({ slot, item }) => ball.inventory?.[slot] === item);
      const coins = Math.min(trader.coins, ball.coins ?? 0);
      if (items.length === trader.items.length && coins === trader.coins) continue;
      Object.assign(trader, { items, coins });
      changed(trade);
    }
    return true;
  }

  private swap(trade: Trade): void {
    const balls = trade.traders.map((t) => this.ball(t.id)!);
    const [a, b] = balls.map((ball, i): TradeSide => ({ inventory: (ball.inventory ??= emptyInventory()), coins: ball.coins ?? 0, offer: offerOf(trade.traders[i]) }));
    const full = [hasRoomFor(a, b), hasRoomFor(b, a)].indexOf(false);
    if (full >= 0) {
      changed(trade);
      this.tell(balls[full].id, "You do not have enough room in your inventory for this trade.");
      this.tell(balls[1 - full].id, `${balls[full].name} does not have enough room for this trade.`);
      return;
    }
    const log = `trade: ${balls[0].name} gave ${offerText(a)}; ${balls[1].name} gave ${offerText(b)}`;
    const coins = swapOffers(a, b);
    if (!coins) {
      this.stop(trade);
      return;
    }
    balls.forEach((ball, i) => (ball.coins = coins[i]));
    this.remove(trade);
    balls.forEach((ball, i) => this.news(ball.id, `You traded with ${balls[1 - i].name}.`));
    this.finished.push({ ids: [balls[0].id, balls[1].id], log });
  }

  /** The nearest player that asked this one and is still close enough. */
  private askerOf(id: string, wanted: (other: Ball) => boolean = () => true): Ball | undefined {
    const world = this.worldOf(id);
    const me = world?.player(id);
    if (!world || !me || !mayTrade(me, world)) return undefined;
    return this.nearest(me, world, (other) => wanted(other) && !this.isTrading(other.id) && this.requests.some((r) => r.from === other.id && r.to === id));
  }

  /** Why the player `to` cannot be asked. */
  private whyNot(to: string, world: World): string {
    const other = world.player(to);
    if (!other) return TRADE_NOTICES.nobody;
    return mayTrade(other, world) ? `Come closer to ${other.name} to trade.` : `${other.name} cannot trade now.`;
  }

  private nearest(me: Ball, world: World, wanted: (other: Ball) => boolean): Ball | undefined {
    const distance = (b: Ball) => Math.hypot(b.x - me.x, b.y - me.y);
    return world
      .players()
      .filter((b) => b.id !== me.id && distance(b) <= TRADE_RANGE && mayTrade(b, world) && wanted(b))
      .sort((a, b) => distance(a) - distance(b))[0];
  }

  private worldOf(id: string): World | undefined {
    return this.worlds.find((w) => w.hasBall(id));
  }

  private ball(id: string): Ball | undefined {
    return this.worldOf(id)?.player(id);
  }

  private tell(id: string, text: string): void {
    this.worldOf(id)?.tell(id, text);
  }

  /** Something that is not a refusal: with a friendly sound. */
  private news(id: string, text: string): void {
    this.worldOf(id)?.jobs.tell(id, { type: "questNews", text });
  }
}

/** Can this player trade where it is and with what it is doing? */
function mayTrade(ball: Ball, world: World): boolean {
  return !inArena(world.mapId, ball.x, ball.y) && !ball.tutorial?.newcomer && !ball.crossing && !ball.watching && !ball.fighting;
}

const sideOf = (trade: Trade, id: string): Trader => trade.traders.find((t) => t.id === id)!;
const offerOf = ({ items, coins }: Trader): TradeOffer => ({ slots: items.map((i) => i.slot), coins });
const isEmpty = (trade: Trade): boolean => trade.traders.every((t) => t.items.length === 0 && t.coins === 0);

/** An offer changed: both have to accept again, and not right away. */
function changed(trade: Trade): void {
  trade.msSinceChange = 0;
  for (const t of trade.traders) t.accepted = false;
}

/** Fused armour with what it is made of: the log has to tell which one it was. */
const tradedName = (item: ItemType): string => (isPlainItem(item) ? itemName(item) : `${itemName(item)} (${item})`);

/** "2 x Fish, Fire Talisman, 100 coins", for the log. */
function offerText(side: TradeSide): string {
  const counts = new Map<ItemType, number>();
  for (const item of itemsOf(side)) counts.set(item, (counts.get(item) ?? 0) + 1);
  const parts = [...counts].map(([item, count]) => (count > 1 ? `${count} x ${tradedName(item)}` : tradedName(item)));
  if (side.offer.coins > 0) parts.push(`${side.offer.coins} coins`);
  return parts.join(", ") || "nothing";
}

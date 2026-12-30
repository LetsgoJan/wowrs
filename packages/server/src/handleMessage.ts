import { CREW_INFO, DEBUG_COINS, DEBUG_DAMAGE, ELEMENTS, decodeKeys, type ClientMessage, type ServerMessage } from "@prymoris/shared";
import type { Game } from "./game";

export interface HandleOptions {
  /** Allow debug features (such as damaging yourself). Off in production. */
  debug: boolean;
}

/** What a player cannot do while it trades: its items stay where they are (see Trading in docs/DESIGN.md). */
const NOT_WHILE_TRADING: ReadonlySet<ClientMessage["type"]> = new Set<ClientMessage["type"]>([
  "buy",
  "bankDeposit",
  "bankDepositAll",
  "bankWithdraw",
  "bankMove",
  "storeSell",
  "storeSellAll",
  "fuse",
  "useItem",
  "drinkPotion",
  "unequip",
  "dropItem",
  "moveItem",
  "buildSkeleton",
]);

/**
 * Handles one message from connection `id`. Returns a direct reply for that
 * connection, or null if nothing needs to be sent back. Joining and saving a guest are not handled
 * here but by Characters, because that checks or hashes the PIN asynchronously.
 */
export function handleMessage(
  world: Game,
  id: string,
  msg: ClientMessage,
  options: HandleOptions,
): ServerMessage | null {
  // Everything else only counts for players that are in the world.
  if (!world.hasBall(id)) return null;

  if (world.trades.isTrading(id) && (NOT_WHILE_TRADING.has(msg.type) || (msg.type === "jobKey" && msg.pressed))) return null;

  switch (msg.type) {
    case "tradeAsk":
      world.trades.ask(id, msg.to);
      break;
    case "tradeItem":
      world.trades.toggleItem(id, msg.slot);
      break;
    case "tradeCoins":
      world.trades.setCoins(id, msg.coins);
      break;
    case "tradeAccept":
      world.trades.accept(id);
      break;
    case "tradeCancel":
      world.trades.cancel(id);
      break;
    case "steps":
      msg.keys.forEach((keys, i) => world.setInput(id, decodeKeys(keys), msg.seq + i));
      break;
    case "buy":
      world.buy(id, msg.item);
      break;
    case "bankDeposit":
      world.bank(id, { type: "deposit", slot: msg.slot, to: msg.to });
      break;
    case "bankDepositAll":
      world.bank(id, { type: "depositAll" });
      break;
    case "storeSell":
      world.sell(id, { type: "slot", slot: msg.slot });
      break;
    case "storeSellAll":
      world.sell(id, { type: "all" });
      break;
    case "fuse":
      world.fuse(id, msg.slots, msg.item);
      break;
    case "arenaSet":
      world.setArena(id, msg.settings);
      break;
    case "bankWithdraw":
      world.bank(id, { type: "withdraw", slot: msg.slot, to: msg.to, all: msg.all });
      break;
    case "bankMove":
      world.bank(id, { type: "move", from: msg.from, to: msg.to });
      break;
    case "useItem":
      world.useItem(id, msg.slot);
      break;
    case "drinkPotion":
      world.drinkPotion(id);
      break;
    case "unequip":
      world.unequip(id, msg.slot);
      break;
    case "teleport":
      world.teleport(id);
      break;
    case "recall":
      world.startRecall(id);
      break;
    case "setElement":
      world.setElement(id, msg.element);
      break;
    case "setStyle":
      world.setStyle(id, msg.style);
      break;
    case "shoot":
      world.aim(id, msg.at);
      break;
    case "buildSkeleton":
      world.buildSkeleton(id, msg.bones);
      break;
    case "choosePet":
      world.choosePet(id, msg.pet);
      break;
    case "crewJoin":
      // Players begin a crew job at its place (see crewPlaces.ts); from anywhere is only for who has the debug features.
      if (!options.debug) break;
      world.debugElement(id, CREW_INFO[msg.job].element);
      world.crews.join(id, msg.job, msg.helper);
      break;
    case "crewLeave":
      world.crews.leave(id);
      break;
    case "crewHit":
      world.crews.jobOf(id)?.hit(id, msg.lane, msg.at);
      break;
    case "debugDamage":
      if (options.debug) world.damage(id, DEBUG_DAMAGE);
      break;
    case "debugHeal":
      if (options.debug) world.heal(id);
      break;
    case "debugCoins":
      if (options.debug) world.giveCoins(id, DEBUG_COINS);
      break;
    case "debugSpells":
      if (options.debug) for (const element of ELEMENTS) world.unlockSpell(id, element);
      break;
    case "debugFast":
      if (options.debug) world.toggleFast(id);
      break;
    case "debugStrong":
      if (options.debug) world.toggleStrong(id);
      break;
    case "jobKey":
      world.jobKey(id, msg.pressed);
      break;
    case "answer":
      world.answer(id, msg.option);
      break;
    case "dropItem":
      world.dropItem(id, msg.slot);
      break;
    case "moveItem":
      world.moveItem(id, msg.from, msg.to);
      break;
    case "debugLevel":
      if (options.debug) world.changeLevel(id, msg.change);
      break;
  }
  return null;
}

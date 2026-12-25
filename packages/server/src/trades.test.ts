import { beforeEach, describe, expect, it } from "vitest";
import {
  ARENA,
  BARRACKS,
  TICK_MS,
  TRADE_LOCK_MS,
  TRADE_NOTICES,
  TRADE_REQUEST_INTERVAL_MS,
  TRADE_REQUEST_MS,
  allStyles,
  emptyInventory,
  perElement,
  type ClientMessage,
  type Inventory,
  type ItemType,
} from "@prymoris/shared";
import { Game } from "./game";
import { handleMessage } from "./handleMessage";
import { openMap } from "./testBalls";

const AT = { x: 500, y: 500 };
let game: Game;

/** A player on an open map, with 100 coins and these items in its first slots. */
function add(id: string, name: string, dx: number, items: ItemType[] = [], place: { mapId: "frelyord" | "town"; x: number; y: number } = { mapId: "frelyord", ...AT }) {
  const inventory: Inventory = emptyInventory();
  items.forEach((item, i) => (inventory[i] = item));
  const result = game.addPlayer(id, name, {
    progress: { styleXp: allStyles(perElement(0)), unlockedSpells: [], element: "earth", mapId: place.mapId, position: { x: place.x + dx, y: place.y }, health: null, coins: 100, inventory, teleportUnlocked: false, scrollBought: false },
  });
  expect(result.ok).toBe(true);
}

const say = (id: string, msg: ClientMessage) => handleMessage(game, id, msg, { debug: true });
const ball = (id: string) => game.worldOf(id)!.player(id)!;
const items = (id: string) => ball(id).inventory!.filter(Boolean);
const view = (id: string) => game.trades.viewOf(id);
const texts = (id: string) => game.ownState(id)!.events.flatMap((e) => ("text" in e ? [e.text] : []));

function run(ms: number) {
  for (let t = 0; t < ms; t += TICK_MS) game.tick(TICK_MS);
}

function startTrade() {
  say("a", { type: "tradeAsk" });
  say("b", { type: "tradeAsk" });
  expect(view("a")?.partner).toBe("Bob");
  for (const id of ["a", "b"]) texts(id);
}

function acceptBoth() {
  run(TRADE_LOCK_MS);
  say("a", { type: "tradeAccept" });
  say("b", { type: "tradeAccept" });
}

beforeEach(() => {
  game = new Game(() => 0.5, { frelyord: openMap(100) });
  add("a", "Alice", 0, ["fish", "log", "giantsRing"]);
  add("b", "Bob", 60, ["fireTalisman"]);
});

describe("asking to trade", () => {
  it("starts when the other asks back, and only then", () => {
    say("a", { type: "tradeAsk" });
    expect(texts("a")).toEqual(["You asked Bob to trade."]);
    expect(game.trades.askedBy("b")).toBe("Alice");
    expect(view("a")).toBeNull();
    say("b", { type: "tradeAsk" });
    expect(view("a")).toEqual({ partner: "Bob", mine: { slots: [], coins: 0, accepted: false }, theirs: { items: [], coins: 0, accepted: false }, locked: true });
    expect(view("b")?.partner).toBe("Alice");
    expect(game.trades.askedBy("b")).toBeNull();
  });

  it("lasts a while, and cannot be done too often", () => {
    say("a", { type: "tradeAsk" });
    say("a", { type: "tradeAsk" });
    expect(texts("a")).toContain(TRADE_NOTICES.tooFast);
    run(TRADE_REQUEST_INTERVAL_MS);
    say("a", { type: "tradeAsk" });
    expect(texts("a")).toEqual(["You asked Bob to trade."]);
    run(TRADE_REQUEST_MS);
    expect(game.trades.askedBy("b")).toBeNull();
  });

  it("needs somebody close by who is not trading", () => {
    add("c", "Carol", 300);
    say("c", { type: "tradeAsk" });
    expect(texts("c")).toEqual([TRADE_NOTICES.nobody]);
    startTrade();
    ball("c").x = ball("b").x + 10;
    say("c", { type: "tradeAsk" });
    expect(texts("c")).toEqual(["Bob is already trading."]);
  });

  it("can be with a chosen player", () => {
    add("c", "Carol", 90);
    say("a", { type: "tradeAsk", to: "c" });
    expect(texts("a")).toEqual(["You asked Carol to trade."]);
    // Bob did not ask: this is a request to him, and no answer to Alice.
    say("c", { type: "tradeAsk", to: "b" });
    expect(view("c")).toBeNull();
    say("c", { type: "tradeAsk", to: "a" });
    expect(view("c")?.partner).toBe("Alice");
    ball("b").x += 500;
    add("d", "Dave", 0);
    say("d", { type: "tradeAsk", to: "b" });
    say("d", { type: "tradeAsk", to: "nobody" });
    expect(texts("d")).toEqual(["Come closer to Bob to trade.", TRADE_NOTICES.nobody]);
  });

  it("does not work in the arena or in the first steps of a new character", () => {
    ball("a").tutorial = { newcomer: "trial" };
    say("a", { type: "tradeAsk" });
    expect(texts("a")).toEqual([TRADE_NOTICES.notHere]);
    say("b", { type: "tradeAsk" });
    expect(texts("b")).toEqual([TRADE_NOTICES.nobody]);
    add("c", "Carol", 0);
    const fighter = game.worldOf("c")!.takePlayer("c")!;
    game.worlds.town.putPlayerOnSpawn(fighter, ARENA);
    say("c", { type: "tradeAsk" });
    expect(texts("c")).toEqual([TRADE_NOTICES.notHere]);
  });
});

describe("a trade", () => {
  beforeEach(startTrade);

  it("swaps both offers once both accept, and says who to save", () => {
    say("a", { type: "tradeItem", slot: 0 });
    say("a", { type: "tradeCoins", coins: 30 });
    say("b", { type: "tradeItem", slot: 0 });
    expect(view("b")?.theirs).toMatchObject({ items: ["fish"], coins: 30 });
    run(TRADE_LOCK_MS);
    say("a", { type: "tradeAccept" });
    expect(view("b")?.theirs.accepted).toBe(true);
    expect(items("a")).toContain("fish");
    say("b", { type: "tradeAccept" });
    expect(items("a").sort()).toEqual(["fireTalisman", "giantsRing", "log"]);
    expect(items("b")).toEqual(["fish"]);
    expect([ball("a").coins, ball("b").coins]).toEqual([70, 130]);
    expect(ball("b").counts?.coinsEarned).toBeUndefined();
    expect(view("a")).toBeNull();
    expect(game.trades.takeFinished()).toEqual([{ ids: ["a", "b"], log: "trade: Alice gave Fish, 30 coins; Bob gave Fire Talisman" }]);
    expect(game.trades.takeFinished()).toEqual([]);
  });

  it("takes the accepts back after a change, and accepts nothing right after it", () => {
    say("a", { type: "tradeItem", slot: 0 });
    run(TRADE_LOCK_MS);
    say("b", { type: "tradeAccept" });
    say("a", { type: "tradeItem", slot: 0 }); // takes the fish back
    say("a", { type: "tradeItem", slot: 1 });
    expect(view("b")).toMatchObject({ mine: { accepted: false }, theirs: { items: ["log"] }, locked: true });
    say("b", { type: "tradeAccept" });
    expect(view("b")?.mine.accepted).toBe(false);
  });

  it("does not do an empty trade", () => {
    acceptBoth();
    expect(view("a")?.mine.accepted).toBe(false);
  });

  it("refuses items that stay with their player, and offers at most the coins a player has", () => {
    say("a", { type: "tradeItem", slot: 2 });
    say("a", { type: "tradeItem", slot: 20 });
    say("a", { type: "tradeCoins", coins: 1000 });
    expect(texts("a")).toEqual([TRADE_NOTICES.untradable]);
    expect(view("a")?.mine).toMatchObject({ slots: [], coins: 100 });
  });

  it("swaps nothing when somebody has no room", () => {
    ball("b").inventory!.fill("log");
    say("a", { type: "tradeItem", slot: 0 });
    acceptBoth();
    expect(texts("a")).toEqual(["Bob does not have enough room for this trade."]);
    expect(texts("b")).toEqual(["You do not have enough room in your inventory for this trade."]);
    expect(items("a")).toContain("fish");
    expect(view("a")?.mine).toMatchObject({ slots: [0], accepted: false });
  });

  it("keeps the items where they are meanwhile", () => {
    say("a", { type: "dropItem", slot: 0 });
    say("a", { type: "moveItem", from: 0, to: 5 });
    say("b", { type: "useItem", slot: 0 });
    expect(ball("a").inventory![0]).toBe("fish");
    expect(ball("b").inventory![0]).toBe("fireTalisman");
  });

  it("takes out of an offer what is gone, just before the swap too", () => {
    say("a", { type: "tradeItem", slot: 0 });
    say("a", { type: "tradeCoins", coins: 50 });
    run(TRADE_LOCK_MS);
    say("a", { type: "tradeAccept" });
    ball("a").inventory![0] = null;
    ball("a").coins = 10;
    say("b", { type: "tradeAccept" });
    expect(view("a")).toMatchObject({ mine: { slots: [], coins: 10, accepted: false }, theirs: { accepted: false }, locked: true });
    expect(ball("b").coins).toBe(100);
  });

  const stops: Record<string, () => void> = {
    "a player closes it": () => say("b", { type: "tradeCancel" }),
    "a player walks away": () => (ball("b").x += 200),
    "a player is hurt": () => game.damage("b", 1),
    "a player dies": () => game.damage("b", 1e6),
    "a player leaves the game": () => game.removePlayer("b"),
    "a player goes to another map": () => game.worlds.barracks.putPlayerOnSpawn(game.worldOf("b")!.takePlayer("b")!, BARRACKS.back!.inside.arrive),
  };
  it.each(Object.entries(stops))("stops without a swap when %s", (_, stop) => {
    say("a", { type: "tradeItem", slot: 0 });
    run(TRADE_LOCK_MS);
    say("b", { type: "tradeAccept" });
    stop();
    game.tick(TICK_MS);
    say("a", { type: "tradeAccept" });
    expect(view("a")).toBeNull();
    expect(items("a")).toContain("fish");
    expect(texts("a")).toHaveLength(1);
    expect(game.trades.takeFinished()).toEqual([]);
  });
});

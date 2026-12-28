import { beforeEach, describe, expect, it } from "vitest";
import { emptyBank, emptyInventory, type BallState, type ClientMessage } from "@prymoris/shared";
import { Aiming } from "./aiming";
import { bankLayout, bankTarget } from "./bankScreen";
import { spellAt } from "./elementBar";
import { InventoryDrag } from "./inventoryDrag";
import { InventoryScreen, inventoryLayout } from "./inventoryScreen";
import { MouseInput, type MouseParts } from "./mouseInput";
import { Session } from "./session";
import { storeTarget } from "./storeScreen";
import { ForgeChoice, forgeTarget } from "./forgeScreen";
import { ViewZoom } from "./viewZoom";

const [W, H] = [1600, 900];

/** A point of the screen where this is true, found by looking everywhere. */
function find(hit: (x: number, y: number) => boolean): { x: number; y: number } {
  for (let y = 2; y < H; y += 4) for (let x = 2; x < W; x += 4) if (hit(x, y)) return { x, y };
  throw new Error("not on the screen");
}

function setup() {
  const session = new Session();
  session.myId = "me";
  session.mapId = "town";
  session.predictor.changeMap(session.walkingMap()!);
  const me = { id: "me", x: 500, y: 600, radius: 20, inputSeq: 0, speedFactor: 1 } as unknown as BallState;
  session.predictor.serverState(me, [me], 0);
  const inventory = emptyInventory();
  inventory[0] = "healthPotion";
  session.possessions = { coins: 0, inventory, equipment: {}, teleportUnlocked: false, scrollBought: false, bank: emptyBank() };
  const sent: ClientMessage[] = [];
  const windows = {
    shop: { open: false, close: () => ((windows.shop.open = false), true) },
    bank: { open: false, close: () => ((windows.bank.open = false), true) },
    store: { open: false, close: () => ((windows.store.open = false), true) },
    forge: { open: false, close: () => ((windows.forge.open = false), true) },
    trade: { isOpen: () => false, offered: () => null as readonly number[] | null },
    freeCamera: { on: false } };
  const balls: BallState[] = [me];
  const clicked: string[] = [];
  const inventoryScreen = new InventoryScreen();
  const mouse = new MouseInput({
    canvas: { clientWidth: W, clientHeight: H } as HTMLCanvasElement,
    session,
    send: (msg) => void sent.push(msg),
    sounds: { add: () => {} },
    viewZoom: new ViewZoom(),
    aiming: new Aiming(),
    forgeChoice: new ForgeChoice(),
    inventoryScreen,
    inventoryDrag: new InventoryDrag(),
    shownBalls: () => balls,
    onPlayer: (player) => void clicked.push(player.id),
    ...windows,
  } satisfies MouseParts);
  return { session, sent, windows, inventoryScreen, mouse, balls, clicked };
}

const slot = (n: number) => {
  const r = inventoryLayout(W, H).slots[n];
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
const middle = { x: W / 2, y: H / 2 };

describe("MouseInput", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it("opens the menu of a player that is clicked, without attacking", () => {
    t.balls.push({ id: "bob", x: 500, y: 600, radius: 20 } as BallState);
    t.mouse.press(middle.x, middle.y, 0, false, 0);
    expect([t.clicked, t.sent]).toEqual([["bob"], []]);
    t.mouse.press(middle.x + 200, middle.y, 0, false, 0);
    expect(t.clicked).toEqual(["bob"]);
    expect(t.sent).toHaveLength(1);
  });
  const click = (at: { x: number; y: number }, button = 0, shift = false) => {
    t.mouse.press(at.x, at.y, button, shift, 0);
    t.mouse.releaseItem(button, at, shift);
  };

  it("shoots at the point of the world under the mouse, until the button is let go", () => {
    t.mouse.press(middle.x, middle.y, 0, false, 0);
    expect(t.sent).toEqual([{ type: "shoot", at: { x: 500, y: 600 } }]);
    t.mouse.stopShooting();
    t.mouse.stopShooting();
    expect(t.sent).toEqual([expect.anything(), { type: "shoot", at: null }]);
  });

  it("does not shoot with the free camera", () => {
    t.windows.freeCamera.on = true;
    click(middle);
    expect(t.sent).toEqual([]);
  });

  it("stops shooting when the player died, and does nothing while dead", () => {
    t.mouse.press(middle.x, middle.y, 0, false, 0);
    t.session.fallen = { id: "me" } as BallState;
    t.mouse.update(100);
    expect(t.sent.at(-1)).toEqual({ type: "shoot", at: null });
    t.sent.length = 0;
    click(middle);
    expect(t.sent).toEqual([]);
  });

  it("casts a spell with a click on it, but not in the first steps", () => {
    const spell = find((x, y) => spellAt(W, H, x, y) === "fire");
    click(spell);
    expect(t.sent).toEqual([{ type: "setElement", element: "fire" }]);
    t.sent.length = 0;
    t.session.newcomer = "talk" as never;
    click(spell);
    expect(t.sent).not.toContainEqual({ type: "setElement", element: "fire" });
  });

  it("uses an item with a click, and drops it with Shift", () => {
    t.inventoryScreen.openInventory();
    click(slot(0));
    expect(t.sent).toEqual([{ type: "useItem", slot: 0 }]);
    click(slot(0), 0, true);
    expect(t.sent.at(-1)).toEqual({ type: "dropItem", slot: 0 });
    expect(t.session.droppedItem).toBe(true);
  });

  it("sells an item with the store open, and puts it in the bank with the bank open", () => {
    t.inventoryScreen.openInventory();
    t.windows.store.open = true;
    click(slot(0));
    t.windows.store.open = false;
    t.windows.bank.open = true;
    click(slot(0));
    expect(t.sent).toEqual([{ type: "storeSell", slot: 0 }, { type: "bankDeposit", slot: 0 }]);
  });

  it("only offers items while trading, also with Shift", () => {
    t.inventoryScreen.openInventory();
    t.windows.trade.isOpen = () => true;
    click(slot(0));
    click(slot(0), 0, true);
    expect(t.sent).toEqual([{ type: "tradeItem", slot: 0 }, { type: "tradeItem", slot: 0 }]);
  });

  it("drags an item to another slot, and shows that right away", () => {
    t.inventoryScreen.openInventory();
    const [from, to] = [slot(0), slot(5)];
    t.mouse.press(from.x, from.y, 0, false, 0);
    t.mouse.move(to);
    expect(t.mouse.dragged()).not.toBeNull();
    expect(t.mouse.cursor(true)).toBe("grabbing");
    t.mouse.releaseItem(0, to, false);
    expect(t.sent).toEqual([{ type: "moveItem", from: 0, to: 5 }]);
    expect(t.session.possessions!.inventory[0]).toBeNull();
    expect(t.session.possessions!.inventory[5]).toBe("healthPotion");
  });

  it("drags an item into the bank", () => {
    t.inventoryScreen.openInventory();
    t.windows.bank.open = true;
    const from = slot(0);
    const to = find((x, y) => {
      const target = bankTarget(W, H, t.mouse.openBank()!, x, y);
      return target !== null && typeof target === "object" && "slot" in target && target.slot === 3;
    });
    t.mouse.press(from.x, from.y, 0, false, 0);
    t.mouse.move(to);
    t.mouse.releaseItem(0, to, false);
    expect(t.sent).toEqual([{ type: "bankDeposit", slot: 0, to: 3 }]);
  });

  it("sells everything with the button of the store", () => {
    t.windows.store.open = true;
    click(find((x, y) => storeTarget(W, H, x, y) === "sellAll"));
    expect(t.sent).toEqual([{ type: "storeSellAll" }]);
  });

  it("chooses armour at the forge, and fuses it with the button", () => {
    t.inventoryScreen.openInventory();
    t.windows.forge.open = true;
    t.session.possessions!.inventory.splice(0, 3, "healthPotion", "iceBoots", "fireBoots");
    const button = find((x, y) => forgeTarget(W, H, x, y) === "fuse");
    click(slot(0));
    click(slot(1));
    click(button);
    expect(t.sent).toEqual([]);
    click(slot(2));
    click(button);
    expect(t.sent).toEqual([{ type: "fuse", slots: [1, 2], item: "fusedBoots:fire1,ice1" }]);
  });

  it("tells what is under a finger, and does what is chosen", () => {
    t.inventoryScreen.openInventory();
    const menu = t.mouse.menuAt(slot(0).x, slot(0).y)!;
    expect(menu.title).toBe("Health potion");
    expect(t.mouse.menuAt(slot(1).x, slot(1).y)).toBeNull();
    expect(t.mouse.menuAt(middle.x, middle.y)).toBeNull();
    t.mouse.choose(menu.choices.find((c) => c.label === "Drop")!.message);
    expect(t.sent).toEqual([{ type: "dropItem", slot: 0 }]);
    expect(t.session.droppedItem).toBe(true);
    t.inventoryScreen.view = "equipment";
    t.session.possessions!.equipment = { ring: "giantsRing" };
    const titles = inventoryLayout(W, H).equipment.map((r) => t.mouse.menuAt(r.x + 5, r.y + 5)?.title);
    expect(titles).toEqual(expect.arrayContaining(["Head", "Giant's Ring"]));
    t.session.possessions!.bank![2] = { item: "fish", count: 7 };
    t.windows.bank.open = true;
    const inBank = bankLayout(W, H, t.mouse.openBank()!.length).slots[2];
    expect(t.mouse.menuAt(inBank.x + 5, inBank.y + 5)?.title).toBe("Fish (7)");
  });

  it("aims over the game, and points at what can be clicked", () => {
    expect(t.mouse.cursor(true)).toBe("");
    t.mouse.move(middle);
    expect(t.mouse.cursor(true)).toBe("crosshair");
    expect(t.mouse.cursor(false)).toBe("");
    t.mouse.move(find((x, y) => spellAt(W, H, x, y) === "fire"));
    expect(t.mouse.cursor(true)).toBe("pointer");
    t.mouse.move(null);
    expect(t.mouse.cursor(true)).toBe("");
  });
});

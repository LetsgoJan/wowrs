import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_WORK, STARTING_ZONE_MAP, emptyInventory, emptyStyleXp, type BallState } from "@prymoris/shared";
import { Effects } from "./effects";
import { receiveMessage, type GameParts, type ReceivedMessage } from "./serverMessages";
import { Session } from "./session";

const ball = (id: string, x = 0) => ({ id, name: id, x, y: 0, radius: 20, health: 100, maxHealth: 100, isNpc: false, element: "fire", style: "melee", styleXp: emptyStyleXp(), availableSpells: [], elementXp: {}, inputSeq: 0, speedFactor: 1 }) as unknown as BallState;

const state = (changes: object = {}) =>
  ({
    type: "state",
    mapId: "frelyord",
    time: 1000,
    balls: [ball("me", 50), ball("other")],
    shots: [],
    hits: [],
    projectiles: [],
    projectileEnds: [],
    swings: [],
    damage: [],
    work: NO_WORK,
    ...changes,
  }) as unknown as Extract<ReceivedMessage, { type: "state" }>;

const you = (changes: object = {}) =>
  ({ type: "you", coins: 5, inventory: emptyInventory(), equipment: {}, teleportUnlocked: false, scrollBought: false, bank: null, job: null, ...changes }) as unknown as Extract<ReceivedMessage, { type: "you" }>;

/** The parts of the client, with spies for the windows. */
function setup() {
  const session = new Session();
  session.myId = "me";
  const effects = new Effects();
  const played: string[] = [];
  const spy = () => vi.fn();
  const windows = {
    battlePart: { update: spy() },
    freeCamera: { on: false, start: spy(), stop: spy() },
    inventoryScreen: { openInventory: spy() },
    shop: { show: spy() },
    bank: { show: spy() },
    store: { show: spy() },
    forge: { show: spy() },
    menu: { close: spy(), showFreeCamera: spy(), allowPets: spy() },
    questLog: { isOpen: vi.fn(() => true), toggle: spy(), update: spy() },
    dialog: { show: spy() },
    tutorialPanel: { update: spy() },
    chatBox: { add: vi.fn(() => true), history: spy() },
    chatPanel: { added: spy(), showLines: spy() },
    board: { receive: spy() },
    arena: { open: spy(), receive: spy() },
    trade: { show: spy() },
    admin: { receive: spy() },
    friends: { receive: spy() },
    leaderboard: { receive: spy() },
    progression: { receive: spy() },
    goalPopups: { add: spy(), on: true },
    worldMap: { showPlayers: spy() },
    pets: { update: spy() },
    bounties: { update: spy() },
    clearBalls: spy(),
    showDeath: spy(),
    hideDeath: spy(),
    releaseKeys: spy(),
  };
  const game = { session, effects, sounds: { add: (...events: { sound: string }[]) => void played.push(...events.map((e) => e.sound)) }, ...windows } as unknown as GameParts;
  const receive = (msg: unknown, now = 0) => receiveMessage(msg as Parameters<typeof receiveMessage>[0], game, now);
  return { session, effects, played, windows, receive };
}

describe("receiveMessage", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it("starts fresh on the map of the first state, without the sound of a teleport", () => {
    t.receive(state());
    expect(t.windows.clearBalls).toHaveBeenCalledTimes(1);
    expect(t.session.mapId).toBe("frelyord");
    expect(t.session.me()?.x).toBe(50);
    expect(t.session.predictor.position(0)).toMatchObject({ x: 50, y: 0 });
    expect(t.played).not.toContain("teleport");
  });

  it("starts fresh again on another map, with that sound", () => {
    t.receive(state());
    t.receive(state({ mapId: "town" }), 50);
    expect(t.windows.clearBalls).toHaveBeenCalledTimes(2);
    expect(t.session.mapId).toBe("town");
    expect(t.played).toContain("teleport");
  });

  it("forgets the balls when a private battle begins and ends, on the same map", () => {
    t.receive(state());
    t.receive(state(), 50);
    expect(t.windows.clearBalls).toHaveBeenCalledTimes(1);
    t.receive(state({ private: "village" }), 100);
    expect(t.session.inPrivate).toBe("village");
    t.receive(state(), 150);
    expect(t.session.inPrivate).toBeNull();
    expect(t.windows.clearBalls).toHaveBeenCalledTimes(3);
    expect(t.played).not.toContain("teleport");
  });

  it("tells once who asks to trade, and shows the trade", () => {
    t.receive({ type: "trade", trade: null, asked: "Bob" });
    t.receive({ type: "trade", trade: null, asked: "Bob" });
    expect(t.session.askedToTrade).toBe("Bob");
    expect(t.effects.notice.visible(0)?.text).toBe("Bob wants to trade. Press G to trade");
    expect(t.played).toEqual(["chime"]);
    const trade = { partner: "Bob" };
    t.receive({ type: "trade", trade, asked: null });
    expect(t.session.askedToTrade).toBeNull();
    expect(t.windows.trade.show).toHaveBeenLastCalledWith(trade, null);
  });

  it("keeps the possessions, and forgets the reward and the dropped item they explain", () => {
    t.session.jobRewarded = true;
    t.session.droppedItem = true;
    t.receive(you());
    expect(t.session.possessions).toMatchObject({ coins: 5, bank: null });
    expect(t.session.jobRewarded).toBe(false);
    expect(t.session.droppedItem).toBe(false);
    expect(t.windows.bounties.update).toHaveBeenCalledWith(null);
  });

  it("respawns with a new ball, without a potion cooldown", () => {
    t.receive(state());
    const { predictor } = t.session;
    t.receive({ type: "potionCooldown", ms: 5000 });
    expect(t.effects.potionCooldown.visible(0)).toBeTruthy();
    t.receive({ type: "respawned" });
    expect(t.effects.potionCooldown.visible(0)).toBeFalsy();
    expect(t.session.predictor).not.toBe(predictor);
    expect(t.session.mapId).toBeNull();
    expect(t.windows.hideDeath).toHaveBeenCalled();
    expect(t.windows.releaseKeys).toHaveBeenCalled();
  });

  it.each(["shop", "bank", "store", "forge"] as const)("opens the %s with the inventory", (type) => {
    t.receive({ type });
    for (const window of ["shop", "bank", "store", "forge"] as const) expect(t.windows[window].show).toHaveBeenCalledTimes(window === type ? 1 : 0);
    expect(t.windows.inventoryScreen.openInventory).toHaveBeenCalled();
  });

  it("ticks for the chat of others only", () => {
    const line = { kind: "player", senderId: "other", sender: "other", text: "hi" };
    t.receive({ type: "chat", line: { ...line, senderId: "me" } });
    expect(t.played).toEqual([]);
    t.receive({ type: "chat", line });
    expect(t.played).toEqual(["chatTick"]);
  });

  it("opens the dev board in place of the menu and the quest log, but not for its other replies", () => {
    t.receive({ type: "boardError" });
    expect(t.windows.menu.close).not.toHaveBeenCalled();
    t.receive({ type: "board" });
    expect(t.windows.menu.close).toHaveBeenCalledTimes(1);
    expect(t.windows.questLog.toggle).toHaveBeenCalledTimes(1);
    expect(t.windows.board.receive).toHaveBeenCalledTimes(2);
  });

  it("gives the replies for the admin window to it", () => {
    t.receive({ type: "adminTables" });
    expect(t.windows.admin.receive).toHaveBeenCalledTimes(1);
    expect(t.windows.board.receive).not.toHaveBeenCalled();
  });

  it("starts the free camera where the server says", () => {
    t.receive(state());
    t.receive({ type: "freeCamera", on: true, mapId: "frelyord", x: 50, y: 0 });
    expect(t.windows.freeCamera.start).toHaveBeenCalledWith(50, 0);
    expect(t.session.watching).toBeNull();
    expect(t.session.me()?.x).toBe(50);
    t.receive({ type: "freeCamera", on: false });
    expect(t.windows.freeCamera.stop).toHaveBeenCalledTimes(1);
  });

  it("shows what the free camera watches elsewhere, and leaves the own ball where it was", () => {
    t.receive(state());
    t.receive({ type: "freeCamera", on: true, mapId: "town", private: "trial", x: 7, y: 8 });
    expect(t.windows.clearBalls).toHaveBeenCalledTimes(2);
    t.receive(state({ mapId: "town", private: "trial", time: 5, balls: [ball("bob", 7)] }));
    expect(t.session.lastBalls?.map((b) => b.id)).toEqual(["bob"]);
    expect(t.session.shownMapId).toBe("town");
    expect(t.session.shownMap()).toBe(STARTING_ZONE_MAP);
    expect(t.session.mapId).toBe("frelyord");
    expect(t.session.inPrivate).toBeNull();
    expect(t.session.whereabouts(0)).toEqual({ mapId: "frelyord", x: 50, y: 0 });
    expect(t.windows.battlePart.update).toHaveBeenLastCalledWith("trial", expect.anything(), null);
    t.receive({ type: "freeCamera", on: false });
    t.receive(state());
    expect(t.session.shownMapId).toBe("frelyord");
    expect(t.session.me()?.x).toBe(50);
    expect(t.played).not.toContain("teleport");
  });

  it("shows the goals of the progression board that were just reached, with a sound", () => {
    const goals = [{ id: "x", branch: "Explorer", title: "Dragon", text: "Defeat the Dragon.", icon: "npc:Dragon" }];
    t.receive({ type: "goalsDone", goals });
    expect(t.windows.goalPopups.add).toHaveBeenCalledWith(goals);
    expect(t.played).toEqual(["chime"]);
  });

  it("shows and plays nothing for reached goals when that is turned off in the settings", () => {
    t.windows.goalPopups.on = false;
    t.receive({ type: "goalsDone", goals: [{ id: "x", branch: "Explorer", title: "Dragon", text: "Defeat the Dragon.", icon: "npc:Dragon" }] });
    expect(t.windows.goalPopups.add).not.toHaveBeenCalled();
    expect(t.played).toEqual([]);
  });

  it("starts the adventure when the talk that gave the spells is over, not when joining without first steps", () => {
    t.receive({ type: "tutorial", tutorial: {} });
    t.receive({ type: "dialog", dialog: null });
    expect(t.effects.adventure.visible(0)).toBeNull();
    t.receive({ type: "tutorial", tutorial: { newcomer: "road" } });
    t.receive({ type: "tutorial", tutorial: {} }, 100);
    t.receive({ type: "dialog", dialog: { speaker: "Wizard", text: "So", options: ["I will"] } }, 100);
    expect(t.effects.adventure.visible(100)).toBeNull();
    t.receive({ type: "dialog", dialog: null }, 200);
    expect(t.effects.adventure.visible(200)).not.toBeNull();
  });
});

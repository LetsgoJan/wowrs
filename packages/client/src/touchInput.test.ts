import { beforeEach, describe, expect, it } from "vitest";
import { MAPS, NO_INPUT, TILE_SIZE, type BallState, type ClientMessage, type MoveInput } from "@prymoris/shared";
import { Session } from "./session";
import type { ItemMenu } from "./itemMenu";
import { HOLD_MS, PINCH_MS, STICK_DELAY_MS, TouchInput } from "./touchInput";

const [W, H] = [800, 400];
const LEFT = { x: 100, y: 200 };
const RIGHT = { x: 700, y: 200 };
/** Where the player stands: in the open. */
const SPAWN = MAPS.town.markers.find((m) => m.type === "playerSpawn")!;
const HERE = { x: (SPAWN.tileX + 0.5) * TILE_SIZE, y: (SPAWN.tileY + 0.5) * TILE_SIZE };
const BUTTON = { x: 400, y: 390 };
const PLAYER_Y = 150;
const ITEM = { x: 400, y: 360 };

function setup() {
  const session = new Session();
  session.myId = "me";
  session.mapId = "town";
  session.predictor.changeMap(session.walkingMap()!);
  const me = { id: "me", ...HERE, radius: 10, style: "melee", inputSeq: 0, speedFactor: 1 } as unknown as BallState;
  session.predictor.serverState(me, [me], 0);
  session.lastBalls = [me];
  const sent: ClientMessage[] = [];
  const moves: MoveInput[] = [];
  const mouse: string[] = [];
  const freeCamera = { on: false };
  const zooms: number[] = [];
  const item: ItemMenu = { title: "Fish", text: null, choices: [], tap: true, drag: true };
  const touch = new TouchInput({
    canvas: { clientWidth: W, clientHeight: H } as HTMLCanvasElement,
    session,
    send: (msg) => void sent.push(msg),
    onMove: (input) => void moves.push(input),
    freeCamera,
    viewZoom: { zoomBy: (_, factor) => void zooms.push(factor) },
    onStatsPanel: ({ x, y }) => x < 50 && y < 50,
    onStatsTap: () => void mouse.push("stats"),
    onPlayer: (player) => void mouse.push(`player ${player.id}`),
    openMenu: (menu) => void mouse.push(`menu ${menu.title}`),
    mouse: {
      hasControlAt: (_, y) => y > 350,
      playerAt: (_, y) => (y === PLAYER_Y ? ({ id: "bob" } as BallState) : null),
      menuAt: (_, y) => (y === ITEM.y ? item : null),
      move: (at) => void mouse.push(at ? "move" : "away"),
      press: () => void mouse.push("press"),
      releaseItem: (_, at) => void mouse.push(at ? "release" : "drop"),
    },
  });
  return { session, sent, moves, mouse, freeCamera, zooms, item, touch };
}

const to = (at: { x: number; y: number }, dx: number, dy: number) => ({ x: at.x + dx, y: at.y + dy });
const STOP = { type: "shoot", at: null };

describe("TouchInput", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it("opens the menu of a player that is tapped, on both halves, but not while a stick is pushed", () => {
    for (const x of [LEFT.x, RIGHT.x]) {
      t.touch.down(1, { x, y: PLAYER_Y }, 0);
      t.touch.up(1, { x, y: PLAYER_Y }, 80);
    }
    expect([t.mouse, t.sent]).toEqual([["player bob", "player bob"], []]);
    t.touch.down(1, { x: LEFT.x, y: PLAYER_Y + 60 }, 0);
    t.touch.up(1, { x: LEFT.x, y: PLAYER_Y }, 80);
    expect(t.mouse).toHaveLength(2);
  });

  it("walks with a finger on the left half, until it lets go", () => {
    t.touch.down(1, LEFT, 0);
    t.touch.move(1, to(LEFT, 0, -40));
    t.touch.update(STICK_DELAY_MS);
    expect(t.moves).toEqual([{ ...NO_INPUT, up: true }]);
    t.touch.up(1, to(LEFT, 0, -40), 10);
    expect(t.moves.at(-1)).toEqual(NO_INPUT);
    expect(t.sent).toEqual([]);
  });

  it("attacks in the direction of a finger on the right half, while walking with another", () => {
    t.touch.down(1, LEFT, 0);
    t.touch.down(2, RIGHT, 0);
    t.touch.move(1, to(LEFT, 40, 0));
    t.touch.move(2, to(RIGHT, -40, 0));
    t.touch.update(STICK_DELAY_MS);
    expect(t.moves).toEqual([{ ...NO_INPUT, right: true }]);
    expect(t.sent).toEqual([{ type: "shoot", at: to(HERE, -200, 0) }]);
    expect(t.touch.visible()).toHaveLength(2);
    t.touch.up(2, to(RIGHT, -40, 0), 10);
    expect(t.sent.slice(1)).toEqual([STOP]);
    expect(t.touch.visible()).toHaveLength(1);
  });

  it("stops attacking when the stick is back in the middle, and that is not a tap", () => {
    t.touch.down(1, RIGHT, 0);
    t.touch.move(1, to(RIGHT, 40, 0));
    t.touch.update(STICK_DELAY_MS);
    t.touch.move(1, RIGHT);
    t.touch.update(10);
    t.touch.up(1, RIGHT, 20);
    expect(t.sent).toEqual([expect.anything(), STOP]);
  });

  it("a tap attacks the closest NPC once, and without one the way the player faces", () => {
    t.session.predictor.setKeys({ ...NO_INPUT, down: true });
    t.touch.down(1, RIGHT, 0);
    t.touch.up(1, RIGHT, 50);
    expect(t.sent).toEqual([{ type: "shoot", at: to(HERE, 0, 200) }, STOP]);
    const goblin = { id: "g", name: "Goblin", ...to(HERE, -30, 0), radius: 10, isNpc: true, friendly: false, health: 5 } as BallState;
    t.session.lastBalls!.push(goblin);
    t.touch.down(1, RIGHT, 100);
    t.touch.up(1, RIGHT, 150);
    expect(t.sent.slice(2)).toEqual([{ type: "shoot", at: to(HERE, -30, 0) }, STOP]);
  });

  it("works like the mouse on a button, next to the sticks", () => {
    t.touch.down(1, LEFT, 0);
    t.touch.down(2, BUTTON, 0);
    t.touch.up(2, BUTTON, 10);
    expect(t.mouse).toEqual(["move", "press", "move", "release", "drop", "away"]);
    expect(t.touch.visible()).toHaveLength(1);
    expect(t.sent).toEqual([]);
  });

  it("clicks an item with a tap, and opens its menu when the finger stays on it", () => {
    t.touch.down(1, ITEM, 0);
    expect(t.mouse).toEqual([]);
    t.touch.up(1, to(ITEM, 5, 0), 100);
    expect(t.mouse).toEqual(["move", "press", "release", "drop", "away"]);
    t.mouse.length = 0;
    t.touch.down(1, ITEM, 1000);
    t.touch.update(1000 + HOLD_MS - 1);
    expect(t.mouse).toEqual([]);
    t.touch.update(1000 + HOLD_MS);
    t.touch.up(1, ITEM, 3000);
    expect(t.mouse).toEqual(["menu Fish"]);
    // Also when no frame was drawn in the meantime.
    t.touch.down(1, ITEM, 4000);
    t.touch.up(1, ITEM, 4000 + HOLD_MS);
    expect(t.mouse).toEqual(["menu Fish", "menu Fish"]);
  });

  it("opens the menu with a tap too, when a tap does nothing with the item", () => {
    t.item.tap = false;
    t.touch.down(1, ITEM, 0);
    t.touch.up(1, ITEM, 100);
    expect(t.mouse).toEqual(["menu Fish"]);
  });

  it("drags an item with a finger that moves, unless it cannot be dragged", () => {
    t.touch.down(1, ITEM, 0);
    t.touch.move(1, to(ITEM, 20, 0));
    t.touch.update(HOLD_MS);
    expect(t.mouse).toEqual(["move", "press", "move"]);
    t.touch.up(1, to(ITEM, 60, 0), 1000);
    t.mouse.length = 0;
    t.item.drag = false;
    t.touch.down(1, ITEM, 2000);
    t.touch.move(1, to(ITEM, 20, 0));
    t.touch.update(3000);
    t.touch.up(1, ITEM, 3000);
    expect(t.mouse).toEqual([]);
  });

  it("does not click when the browser takes the finger away", () => {
    t.touch.down(1, BUTTON, 0);
    t.touch.lost(1);
    t.touch.down(2, RIGHT, 0);
    t.touch.lost(2);
    expect(t.mouse).toEqual(["move", "press", "drop", "away"]);
    expect(t.sent).toEqual([]);
  });

  it("lets go of everything when the player dies, and does nothing until it is back", () => {
    t.touch.down(1, LEFT, 0);
    t.touch.down(2, RIGHT, 0);
    t.touch.move(2, to(RIGHT, 40, 0));
    t.touch.update(STICK_DELAY_MS);
    t.session.die(5);
    t.touch.update(5);
    expect(t.sent.at(-1)).toEqual(STOP);
    expect(t.moves.at(-1)).toEqual(NO_INPUT);
    t.touch.down(3, LEFT, 10);
    expect(t.touch.visible()).toEqual([]);
  });

  it("zooms with two fingers on the same half, and does not walk or attack then", () => {
    t.touch.down(1, RIGHT, 0);
    t.touch.down(2, to(RIGHT, 50, 0), 10);
    expect(t.touch.visible()).toEqual([]);
    t.touch.move(2, to(RIGHT, 100, 0));
    t.touch.move(1, to(RIGHT, 50, 0));
    t.touch.update(20);
    expect(t.zooms).toEqual([2, 0.5]);
    t.touch.up(2, to(RIGHT, 100, 0), 30);
    t.touch.up(1, to(RIGHT, 50, 0), 40);
    expect(t.sent).toEqual([]);
    t.touch.down(3, LEFT, 50);
    expect(t.touch.visible()).toHaveLength(1);
  });

  it("does not zoom with a second finger next to a stick that is pushed", () => {
    t.touch.down(1, LEFT, 0);
    t.touch.move(1, to(LEFT, 40, 0));
    t.touch.down(2, to(LEFT, 0, 60), PINCH_MS + 1);
    t.touch.move(2, to(LEFT, 0, 90));
    expect(t.zooms).toEqual([]);
    expect(t.touch.visible()).toHaveLength(1);
  });

  it("zooms when the first finger moved before the second landed, and on both sides of the middle", () => {
    t.touch.down(1, { x: 380, y: 200 }, 0);
    t.touch.move(1, { x: 350, y: 200 });
    t.touch.update(STICK_DELAY_MS - 10);
    t.touch.down(2, { x: 450, y: 200 }, STICK_DELAY_MS);
    t.touch.move(2, { x: 550, y: 200 });
    t.touch.update(1000);
    expect(t.zooms).toEqual([2]);
    expect(t.moves).toEqual([NO_INPUT]);
    expect(t.sent).toEqual([]);
  });

  it("two thumbs far apart that land together still walk and attack", () => {
    t.touch.down(1, LEFT, 0);
    t.touch.down(2, RIGHT, 20);
    expect(t.touch.visible()).toHaveLength(2);
  });

  it("zooms again when one finger stays down, without walking or attacking", () => {
    t.touch.down(1, RIGHT, 0);
    t.touch.down(2, to(RIGHT, 50, 0), 10);
    t.touch.up(2, to(RIGHT, 50, 0), 1000);
    t.touch.move(1, to(RIGHT, -40, 0));
    t.touch.update(1500);
    t.touch.down(3, to(RIGHT, 60, 0), 2000);
    t.touch.move(3, to(RIGHT, 160, 0));
    t.touch.update(2500);
    expect(t.zooms).toEqual([1, 2]); // 1: the finger that went up did not move
    expect(t.sent).toEqual([]);
    expect(t.touch.visible()).toEqual([]);
    t.touch.up(3, RIGHT, 3000);
    t.touch.up(1, RIGHT, 3000);
    t.touch.down(4, RIGHT, 4000);
    expect(t.touch.visible()).toHaveLength(1);
  });

  it("a very short push is still one attack that way", () => {
    t.touch.down(1, RIGHT, 0);
    t.touch.move(1, to(RIGHT, 40, 0));
    t.touch.update(20);
    expect(t.sent).toEqual([]);
    t.touch.up(1, to(RIGHT, 40, 0), 50);
    expect(t.sent).toEqual([{ type: "shoot", at: to(HERE, 200, 0) }, STOP]);
  });

  it("a tap on the stats panel is not a stick", () => {
    t.touch.down(1, { x: 20, y: 20 }, 0);
    expect(t.mouse).toEqual(["stats"]);
    expect(t.touch.visible()).toEqual([]);
  });

  it("does not attack with the free camera", () => {
    t.freeCamera.on = true;
    t.touch.down(1, RIGHT, 0);
    t.touch.move(1, to(RIGHT, 40, 0));
    t.touch.update(STICK_DELAY_MS);
    t.touch.up(1, RIGHT, 10);
    t.touch.down(1, RIGHT, 20);
    t.touch.up(1, RIGHT, 30);
    expect(t.sent).toEqual([]);
  });
});

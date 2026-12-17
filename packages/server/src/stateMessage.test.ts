import { describe, it, expect } from "vitest";
import { BULLET_RANGE, VIEW_MARGIN, parseServerMessage, type BulletShot, type ServerMessage } from "@wowrs/shared";
import { StateMessages } from "./stateMessage";
import { World } from "./world";
import { TEST_MAP } from "./testWorld";
import { GOBLIN } from "./testBalls";

type State = Extract<ServerMessage, { type: "state" }>;

const VIEW = { width: 100, height: 100 };
/** Just inside and just outside what a player with this view gets. */
const INSIDE = 50 + VIEW_MARGIN - 1;
const OUTSIDE = 50 + VIEW_MARGIN + 1;

function stateWith(goblins: [number, number][], shots: BulletShot[] = []) {
  const world = new World(Math.random, TEST_MAP);
  const ids = goblins.map(([x, y]) => world.spawnNpcAt(GOBLIN, x, y));
  return { ids, state: { mapId: "town" as const, time: 50, balls: world.snapshot(), jsonOf: (id: string) => world.jsonOf(id), shots, hits: [{ id: 9, time: 40 }], work: world.workState() } };
}

const read = (json: string) => parseServerMessage(json) as State;

describe("state messages", () => {
  it("have only the balls near the screen of the player, exactly as they are", () => {
    const { ids, state } = stateWith([[0, 0], [INSIDE, 0], [OUTSIDE, 0], [0, OUTSIDE]]);
    const msg = read(new StateMessages(state).messageFor({ x: 0, y: 0 }, VIEW));
    const near = state.balls.filter((b) => b.id === ids[0] || b.id === ids[1]);
    expect(near).toHaveLength(2);
    expect(msg).toEqual({ type: "state", ...JSON.parse(JSON.stringify({ ...state, balls: near })) });
  });

  it("differ per player, and a larger screen gets more", () => {
    const { ids, state } = stateWith([[0, 0], [OUTSIDE, 0]]);
    const messages = new StateMessages(state);
    const seen = (x: number, view = VIEW) => read(messages.messageFor({ x, y: 0 }, view)).balls.map((b) => b.id).filter((id) => ids.includes(id));
    expect(seen(0)).toEqual([ids[0]]);
    expect(seen(OUTSIDE)).toEqual([ids[1]]);
    expect(seen(0, { width: 200, height: 100 })).toEqual(ids);
  });

  it("have the bullets that can fly into view", () => {
    const shot = (id: number, x: number): BulletShot => ({ id, x, y: 0, dx: -1, dy: 0, firedAt: 10 });
    const { state } = stateWith([], [shot(1, INSIDE + BULLET_RANGE), shot(2, OUTSIDE + BULLET_RANGE)]);
    expect(read(new StateMessages(state).messageFor({ x: 0, y: 0 }, VIEW)).shots.map((s) => s.id)).toEqual([1]);
  });

  it("leave out the balls that are not there for the player", () => {
    const { ids, state } = stateWith([[0, 0], [10, 0]]);
    const msg = read(new StateMessages(state).messageFor({ x: 0, y: 0 }, VIEW, new Set([ids[0]])));
    expect(msg.balls.map((b) => b.id)).toEqual([ids[1]]);
  });

  it("knows where a player is", () => {
    const { ids, state } = stateWith([[12, 34]]);
    expect(new StateMessages(state).placeOf(ids[0])).toMatchObject({ x: 12, y: 34 });
    expect(new StateMessages(state).placeOf("nobody")).toBeUndefined();
  });

  it("have the new state of an NPC that changed after an earlier message", () => {
    const world = new World(Math.random, TEST_MAP);
    const id = world.spawnNpcAt(GOBLIN, 500, 500);
    const same = () => expect(JSON.parse(world.jsonOf(id))).toEqual(JSON.parse(JSON.stringify(world.snapshot()[0])));
    same();
    world.damage(id, 5);
    same();
    world.addPlayer("a", "Alice");
    const at = world.snapshot().find((b) => b.id === "a")!;
    const near = world.spawnNpcAt(GOBLIN, at.x + 30, at.y);
    for (let i = 0; i < 20; i++) {
      world.tick(50);
      expect(JSON.parse(world.jsonOf(near))).toEqual(JSON.parse(JSON.stringify(world.snapshot().find((b) => b.id === near))));
    }
  });
});

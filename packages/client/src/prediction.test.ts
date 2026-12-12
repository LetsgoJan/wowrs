import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, MOVE_SPEED, NO_INPUT, parseMap, perElement, tileCenter, type BallState } from "@wowrs/shared";
import { CORRECTION_MS, Predictor, SNAP_DISTANCE } from "./prediction";

/** Open ground of 100 x 100 tiles (1000 x 1000 units), with a rock column at tile x = 90. */
const MAP = parseMap(
  100,
  100,
  Array.from({ length: 100 }, (_, y) =>
    Array.from({ length: 100 }, (_, x) => (x === 90 ? "r" : x === 50 && y === 50 ? "P" : "g")).join(""),
  ).join(""),
);
const START = tileCenter(50);
const RIGHT = { ...NO_INPUT, right: true };

function ball(extra: Partial<BallState> = {}): BallState {
  return {
    ...DEFAULT_PLAYER_STATS, id: "me", name: "me", x: START, y: START, radius: 10, element: "fire", isNpc: false,
    health: 100, elementLevels: perElement(1), totalLevel: 7, inCombat: false, frozen: false, friendly: false,
    availableSpells: [], inputSeq: 0, inputMs: 0, speedFactor: 1, ...extra,
  };
}

/** A predictor that has had a first server state at time 0, with the ball standing still at START. */
function started(): Predictor {
  const p = new Predictor(MAP);
  const me = ball();
  p.serverState(me, [me], 0);
  return p;
}

describe("Predictor", () => {
  it("has no position before the first server state", () => {
    expect(new Predictor(MAP).position(0)).toBeNull();
  });

  it("moves right away when a key is pressed, without waiting for the server", () => {
    const p = started();
    expect(p.input(RIGHT, 0)).toEqual({ seq: 1, prevMs: 0 });
    expect(p.position(100)!.x).toBeCloseTo(START + MOVE_SPEED * 0.1);
    expect(p.position(100)!.y).toBe(START);
    expect(p.input(NO_INPUT, 200)).toEqual({ seq: 2, prevMs: 200 });
    expect(p.position(1000)!.x).toBeCloseTo(START + MOVE_SPEED * 0.2);
  });

  it("replays what the server has not applied yet: a correct server state changes nothing", () => {
    const p = started();
    p.input(RIGHT, 0);
    // At 120 ms the server has received the input and moved 40 ms with it.
    const server = ball({ x: START + MOVE_SPEED * 0.04, inputSeq: 1, inputMs: 40 });
    p.serverState(server, [server], 120);
    expect(p.position(120)!.x).toBeCloseTo(START + MOVE_SPEED * 0.12);
    expect(p.position(200)!.x).toBeCloseTo(START + MOVE_SPEED * 0.2);
  });

  it("replays newer inputs that the server has not received yet", () => {
    const p = started();
    p.input(RIGHT, 0);
    p.input(NO_INPUT, 100);
    p.input({ ...NO_INPUT, down: true }, 150);
    // The server only knows input 1 and moved 60 ms with it.
    const server = ball({ x: START + MOVE_SPEED * 0.06, inputSeq: 1, inputMs: 60 });
    p.serverState(server, [server], 250);
    const pos = p.position(250)!;
    expect(pos.x).toBeCloseTo(START + MOVE_SPEED * 0.1);
    expect(pos.y).toBeCloseTo(START + MOVE_SPEED * 0.1);
  });

  it("a different server position glides in instead of jumping", () => {
    const p = started();
    p.input(RIGHT, 0);
    p.position(100);
    // The server says the player did not move at all (e.g. something pushed it back).
    const server = ball({ x: START, inputSeq: 1, inputMs: 100 });
    p.serverState(server, [server], 100);
    const predictedNow = START; // nothing left to replay
    expect(p.position(100)!.x).toBeCloseTo(START + MOVE_SPEED * 0.1); // still where it was shown
    const later = p.position(100 + 5 * CORRECTION_MS)!.x;
    const moved = MOVE_SPEED * 0.5; // it keeps walking right meanwhile
    expect(later).toBeCloseTo(predictedNow + moved + MOVE_SPEED * 0.1 * Math.exp(-5), 1);
  });

  it("jumps to a far away server position (e.g. a respawn)", () => {
    const p = started();
    const server = ball({ x: START + SNAP_DISTANCE + 50 });
    p.serverState(server, [server], 50);
    expect(p.position(50)!.x).toBe(START + SNAP_DISTANCE + 50);
  });

  it("uses the speed factor from the server (slows, 0 while frozen)", () => {
    const p = new Predictor(MAP);
    const slow = ball({ speedFactor: 0.5 });
    p.serverState(slow, [slow], 0);
    p.input(RIGHT, 0);
    expect(p.position(1000)!.x).toBeCloseTo(START + MOVE_SPEED * 0.5);

    const q = new Predictor(MAP);
    const frozen = ball({ speedFactor: 0 });
    q.serverState(frozen, [frozen], 0);
    q.input(RIGHT, 0);
    expect(q.position(1000)!.x).toBe(START);
  });

  it("is blocked by terrain, NPCs and altars like on the server", () => {
    const p = started();
    p.input(RIGHT, 0);
    // The rock column starts at x = 900.
    expect(p.position(10_000)!.x).toBeCloseTo(900 - 10);

    const q = new Predictor(MAP);
    const me = ball();
    const npc = ball({ id: "npc", isNpc: true, x: START + 50 });
    q.serverState(me, [me, npc], 0);
    q.input(RIGHT, 0);
    expect(q.position(1000)!.x).toBeCloseTo(START + 50 - 20);
  });

  it("keeps its prediction while the server still moves with an input that has ended here", () => {
    const p = started();
    p.input(RIGHT, 0);
    p.input(NO_INPUT, 100); // walked 100 ms here
    const shown = p.position(150)!.x;
    // The server has not received the stop yet and walked 140 ms: 40 ms too far.
    const ahead = ball({ x: START + MOVE_SPEED * 0.14, inputSeq: 1, inputMs: 140 });
    p.serverState(ahead, [ahead], 150);
    expect(p.position(150)!.x).toBe(shown);
    // Once the server has the stop, it moved exactly 100 ms: the same as here.
    const exact = ball({ x: START + MOVE_SPEED * 0.1, inputSeq: 2, inputMs: 60 });
    p.serverState(exact, [exact], 200);
    expect(p.position(200)!.x).toBeCloseTo(START + MOVE_SPEED * 0.1);
  });

  it("faces the way the movement keys point, and keeps that direction when they are released", () => {
    const p = started();
    expect(p.facing()).toBeNull();
    p.input({ ...NO_INPUT, left: true }, 0);
    expect(p.facing()).toBeCloseTo(Math.PI);
    p.input({ ...NO_INPUT, down: true, right: true }, 100);
    expect(p.facing()).toBeCloseTo(Math.PI / 4);
    p.input(NO_INPUT, 200);
    expect(p.facing()).toBeCloseTo(Math.PI / 4);
  });
});

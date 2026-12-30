import { describe, it, expect } from "vitest";
import {
  ARENA_MAPS,
  ARENA_MIDDLE,
  DEFAULT_PLAYER_STATS,
  MOVE_SPEED,
  MOVE_STEP_MS,
  NO_INPUT,
  parseMap,
  perElement,
  stepPlayer,
  tileCenter,
  waterline,
  type BallState,
  type Equipment,
  type MoveInput,
  type Mover,
} from "@prymoris/shared";
import { CORRECTION_MS, Predictor, SNAP_DISTANCE } from "./prediction";

/** Open ground of 100 x 100 tiles (1000 x 1000 units). */
const MAP = parseMap(
  100,
  100,
  Array.from({ length: 100 }, (_, y) => Array.from({ length: 100 }, (_, x) => (x === 50 && y === 50 ? "P" : "g")).join("")).join(""),
);
const START = tileCenter(50);
const RIGHT = { ...NO_INPUT, right: true };

function ball(extra: Partial<BallState> = {}): BallState {
  return {
    ...DEFAULT_PLAYER_STATS, id: "me", name: "me", x: START, y: START, radius: 10, element: "fire", style: "melee", isNpc: false,
    health: 100, elementLevels: perElement(1), totalLevel: 7, frozen: false, friendly: false,
    availableSpells: [], inputSeq: 0, vx: 0, vy: 0, speedFactor: 1, ...extra,
  };
}

/** A predictor that has had a first server state at time 0, with the ball standing still at START. */
function started(): Predictor {
  const p = new Predictor(MAP);
  const me = ball();
  p.serverState(me, [me], 0);
  return p;
}

/** Where the server would have the ball after these steps from START (the same code). */
function serverAfter(inputs: MoveInput[]): Mover {
  const b: Mover = { x: START, y: START, radius: 10, vx: 0, vy: 0 };
  for (const input of inputs) stepPlayer(b, input, [], MAP);
  return b;
}

describe("a friend of the Giant", () => {
  it("walks through him, and nobody else does", () => {
    const giant = ball({ id: "giant", name: "Giant", isNpc: true, x: START + 60, radius: 26 });
    const walk = (equipment: Equipment) => {
      const p = new Predictor(MAP);
      const me = ball();
      p.serverState(me, [me, giant], 0, equipment);
      p.setKeys(RIGHT);
      for (let t = 50; t <= 1000; t += 50) p.update(t);
      return p.position(1000)!.x;
    };
    expect(walk({ ring: "giantsRing" })).toBeGreaterThan(giant.x + 50);
    expect(walk({})).toBeLessThan(giant.x - 35);
  });
});

const steps = (n: number, input: MoveInput = RIGHT) => Array.from({ length: n }, () => input);

describe("Predictor", () => {
  it("has no position and makes no steps before the first server state", () => {
    const p = new Predictor(MAP);
    expect(p.position(0)).toBeNull();
    expect(p.update(100)).toEqual([]);
  });

  it("goes on right away when a wall comes, without a new server state, and does not walk through it", () => {
    const p = started();
    p.changeWall({ ...MAP, bounds: { left: 0, top: 0, right: START + 50, bottom: 1000 } });
    expect(p.position(0)).toEqual({ x: START, y: START });
    p.setKeys(RIGHT);
    for (let t = 50; t <= 1000; t += 50) p.update(t);
    expect(p.position(1000)!.x).toBeCloseTo(START + 40);
    p.changeWall(MAP);
    for (let t = 1050; t <= 2000; t += 50) p.update(t);
    expect(p.position(2000)!.x).toBeGreaterThan(START + 100);
  });

  it("makes one numbered step per MOVE_STEP_MS with the keys held, and moves right away", () => {
    const p = started();
    p.setKeys(RIGHT);
    const made = p.update(MOVE_STEP_MS * 6 + 1);
    expect(made.map((s) => s.seq)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(made.every((s) => s.input.right && !s.input.left)).toBe(true);
    // Drawn between the 5th and the 6th step.
    const x = p.position(MOVE_STEP_MS * 6 + 1)!.x;
    expect(x).toBeGreaterThanOrEqual(serverAfter(steps(5)).x);
    expect(x).toBeLessThanOrEqual(serverAfter(steps(6)).x);
    expect(x).toBeGreaterThan(START);
  });

  it("does not move the shown ball when the server agrees", () => {
    const p = started();
    p.setKeys(RIGHT);
    const now = MOVE_STEP_MS * 10 + 1;
    p.update(now);
    const shown = p.position(now)!;
    // The server has run 4 of the 10 steps.
    const server = serverAfter(steps(4));
    const me = ball({ x: server.x, y: server.y, vx: server.vx, vy: server.vy, inputSeq: 4 });
    p.serverState(me, [me], now);
    expect(p.position(now)!.x).toBeCloseTo(shown.x, 9);
  });

  it("hardly moves the shown ball when the server sends its place rounded to 1/100", () => {
    const server = serverAfter(steps(4));
    const round = (v: number) => Math.round(v * 100) / 100;
    const now = MOVE_STEP_MS * 10 + 1;
    const walked = (me: BallState) => {
      const p = started();
      p.setKeys(RIGHT);
      p.update(now);
      p.serverState(me, [me], now);
      for (let t = now + 50; t <= now + 500; t += 50) p.update(t);
      return p.position(now + 500)!.x;
    };
    const exact = walked(ball({ x: server.x, y: server.y, vx: server.vx, vy: server.vy, inputSeq: 4 }));
    const rounded = walked(ball({ x: round(server.x), y: round(server.y), vx: round(server.vx), vy: round(server.vy), inputSeq: 4 }));
    expect(Math.abs(rounded - exact)).toBeLessThan(0.01);
  });

  it("keeps gliding after the keys are released, to a stop", () => {
    const p = started();
    p.setKeys(RIGHT);
    p.update(1000);
    p.setKeys(NO_INPUT);
    const released = p.position(1000)!.x;
    p.update(1100);
    expect(p.position(1100)!.x).toBeGreaterThan(released);
    p.update(2000);
    const stopped = p.position(2000)!.x;
    p.update(3000);
    expect(p.position(3000)!.x).toBeCloseTo(stopped, 9);
  });

  it("glides to the server's position when the server says otherwise", () => {
    const p = started();
    p.setKeys(RIGHT);
    const now = MOVE_STEP_MS * 10 + 1;
    p.update(now);
    const shown = p.position(now)!;
    // Something stopped the ball on the server after 4 steps: 20 units back, standing still.
    const server = serverAfter(steps(4));
    const me = ball({ x: server.x - 20, y: server.y, vx: 0, vy: 0, inputSeq: 4 });
    p.serverState(me, [me], now);
    expect(p.position(now)!.x).toBeCloseTo(shown.x, 9); // no jump
    p.setKeys(NO_INPUT);
    const later = now + CORRECTION_MS * 10;
    p.update(later);
    // Replayed from the server's state: 6 steps right from standing still, then gliding to a stop.
    const replay: Mover = { x: me.x, y: me.y, radius: 10, vx: 0, vy: 0 };
    for (let i = 0; i < 6; i++) stepPlayer(replay, RIGHT, [], MAP);
    for (let i = 0; i < 100; i++) stepPlayer(replay, NO_INPUT, [], MAP);
    expect(p.position(later)!.x).toBeCloseTo(replay.x, 1);
  });

  it("jumps instead of gliding when the server is far away", () => {
    const p = started();
    const me = ball({ x: START + SNAP_DISTANCE + 50 });
    p.serverState(me, [me], 0);
    expect(p.position(0)!.x).toBe(START + SNAP_DISTANCE + 50);
  });

  it("uses the velocity from the server", () => {
    const p = started();
    const me = ball({ vx: MOVE_SPEED });
    p.serverState(me, [me], 0);
    p.update(MOVE_STEP_MS * 3 + 1);
    expect(p.position(MOVE_STEP_MS * 3 + 1)!.x).toBeGreaterThan(START + 5);
  });

  it("catches up at most a quarter second of steps after a long pause", () => {
    const p = started();
    p.setKeys(RIGHT);
    expect(p.update(10_000).length).toBeLessThanOrEqual(Math.ceil(250 / MOVE_STEP_MS));
  });

  it("keeps numbering its steps on another map, and makes none until the server state there", () => {
    const p = started();
    p.setKeys(RIGHT);
    expect(p.update(MOVE_STEP_MS * 3 + 1).at(-1)!.seq).toBe(3);
    p.changeMap(MAP);
    expect(p.update(1000)).toEqual([]);
    const me = ball({ inputSeq: 3 });
    p.serverState(me, [me], 1000);
    expect(p.update(1000 + MOVE_STEP_MS + 1)[0].seq).toBe(4);
  });

  it("sends no steps while standing still, and numbers on by the time when it walks again", () => {
    const p = started();
    for (let t = 50; t <= 1000; t += 50) expect(p.update(t)).toEqual([]);
    p.setKeys(RIGHT);
    const walk = p.update(1000 + MOVE_STEP_MS + 1);
    expect(walk.at(-1)!.seq).toBe(Math.floor((1000 + MOVE_STEP_MS + 1) / MOVE_STEP_MS));
  });

  it("sends the steps that glide to a stop and the first step without keys, then stops sending", () => {
    const p = started();
    p.setKeys(RIGHT);
    p.update(500);
    p.setKeys(NO_INPUT);
    const gliding = p.update(1500);
    expect(gliding.length).toBeGreaterThan(0);
    expect(gliding.every((s) => !s.input.right)).toBe(true);
    expect(p.update(2500)).toEqual([]);
  });

  it("sends releasing the keys against a wall, where the ball does not move", () => {
    const p = started();
    const me = ball({ inputSeq: 0 });
    // Standing still against something on its right: holding right does not move it.
    p.serverState(me, [me, ball({ id: "rock", isNpc: true, x: START + 20, radius: 10 })], 0);
    p.setKeys(RIGHT);
    expect(p.update(MOVE_STEP_MS * 2 + 1).length).toBe(2);
    p.setKeys(NO_INPUT);
    const released = p.update(MOVE_STEP_MS * 4 + 1);
    expect(released.map((s) => s.input.right)).toEqual([false]);
  });

  it("faces the way the movement keys point, and keeps that direction when they are released", () => {
    const p = started();
    expect(p.facing()).toBeNull();
    p.setKeys({ ...NO_INPUT, left: true });
    expect(p.facing()).toBeCloseTo(Math.PI);
    p.setKeys({ ...NO_INPUT, down: true, right: true });
    expect(p.facing()).toBeCloseTo(Math.PI / 4);
    p.setKeys(NO_INPUT);
    expect(p.facing()).toBeCloseTo(Math.PI / 4);
  });
});

it("stops at the water of The Tide Hermit, and is pushed by the sea that comes up", () => {
  const p = new Predictor(ARENA_MAPS.hermit);
  const me = ball({ ...ARENA_MIDDLE });
  p.setSea({ high: false, from: -10_000 }, 5000, 0);
  p.serverState(me, [me], 0);
  p.setKeys({ ...NO_INPUT, down: true });
  for (let t = 50; t <= 3000; t += 50) p.update(t);
  expect(p.position(3000)!.y).toBeCloseTo(waterline(ARENA_MIDDLE.x, 0) - 10, 0);
  p.setSea({ high: true, from: 8000 }, 8000, 3000);
  for (let t = 3050; t <= 6000; t += 50) p.update(t);
  expect(p.position(6000)!.y).toBeCloseTo(waterline(ARENA_MIDDLE.x, 1) - 10, 0);
});

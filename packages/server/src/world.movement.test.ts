import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  ELEMENTS,
  MOVE_SPEED,
  ACCELERATION_MS,
  MAX_LATE_STEPS,
  MOVE_STEP_MS,
  stepPlayer,
  NO_INPUT,
  NPC_TYPES,
  TICK_MS,
} from "@wowrs/shared";
import { holdKeys } from "./testKeys";
import { fixedRandom, WORLD_SIZE, CENTER, testWorld, worldWithPlayerInCenter, vel, pos, chooseSpell, walking } from "./testWorld";
import { testNpcType } from "./testBalls";
import { World } from "./world";

describe("World: start", () => {
  it("adds a player with a random element, in the center", () => {
    const world = testWorld(fixedRandom(3 / 7));
    expect(world.addPlayer("a", " Alice ")).toEqual({ ok: true, name: "Alice" });
    const [p] = world.snapshot();
    expect(p).toMatchObject({ id: "a", name: "Alice", element: ELEMENTS[3], isNpc: false });
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("gives players a valid element", () => {
    const world = testWorld();
    for (let i = 0; i < 100; i++) world.addPlayer(`p${i}`, `player${i}`);
    for (const p of world.snapshot()) expect(ELEMENTS).toContain(p.element);
  });

  it("rejects NPC names as player names", () => {
    const world = testWorld();
    world.spawnNpcs();
    expect(world.addPlayer("a", "goblin")).toEqual({ ok: false, error: "forbidden" });
  });

  it("rejects invalid and duplicate names", () => {
    const world = testWorld();
    expect(world.addPlayer("a", "")).toEqual({ ok: false, error: "empty" });
    expect(world.addPlayer("a", "Alice").ok).toBe(true);
    expect(world.addPlayer("b", "Alice")).toEqual({ ok: false, error: "taken" });
    expect(world.hasBall("b")).toBe(false);
  });

  it("frees a name when the player leaves", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice");
    world.removePlayer("a");
    expect(world.snapshot()).toEqual([]);
    expect(world.addPlayer("b", "Alice").ok).toBe(true);
  });
});

describe("World: movement", () => {

  it("stands still without input", () => {
    const world = worldWithPlayerInCenter();
    world.tick(1000);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it.each([
    ["up (W)", { up: true }, 0, -1],
    ["down (S)", { down: true }, 0, 1],
    ["left (A)", { left: true }, -1, 0],
    ["right (D)", { right: true }, 1, 0],
  ])("moves %s", (_label, keys, dx, dy) => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, ...keys });
    world.tick(1000); // long enough to reach the top speed
    expect(vel(world).vx).toBeCloseTo(dx * MOVE_SPEED);
    expect(vel(world).vy).toBeCloseTo(dy * MOVE_SPEED);
    expect(Math.sign(pos(world).x - CENTER)).toBe(dx);
    expect(Math.sign(pos(world).y - CENTER)).toBe(dy);
  });

  it("moves diagonally as fast as straight", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, up: true, right: true });
    world.tick(1000);
    const { vx, vy } = vel(world);
    expect(Math.hypot(vx, vy)).toBeCloseTo(MOVE_SPEED);
    expect(vx).toBeCloseTo(-vy);
  });

  it("opposite keys cancel each other out", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { up: true, down: true, left: true, right: true });
    world.tick(1000);
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("stops at the edge of the world", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, up: true, left: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: BALL_RADIUS, y: BALL_RADIUS });

    holdKeys(world, "a", { ...NO_INPUT, down: true, right: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("speeds up while a key is held, and glides to a stop in ACCELERATION_MS after releasing it", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    world.tick(ACCELERATION_MS / 2);
    expect(vel(world).vx).toBeCloseTo(MOVE_SPEED / 2);
    world.tick(ACCELERATION_MS);
    expect(vel(world).vx).toBeCloseTo(MOVE_SPEED);
    holdKeys(world, "a", NO_INPUT);
    const x = pos(world).x;
    world.tick(ACCELERATION_MS / 2);
    expect(pos(world).x).toBeGreaterThan(x); // still gliding
    world.tick(ACCELERATION_MS / 2);
    expect(vel(world).vx).toBeCloseTo(0);
    const stopped = pos(world).x;
    world.tick(1000);
    expect(pos(world).x).toBe(stopped);
  });

  it("ignores input for an unknown player", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "x", { ...NO_INPUT, right: true });
    world.setElement("x", "ice");
    world.tick(50);
    expect(world.snapshot()).toHaveLength(1);
  });
});

describe("World: switching element", () => {
  it("switches the element", () => {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "steam");
    expect(world.snapshot()[0].element).toBe("steam");
  });
});

describe("World: movement steps", () => {
  const ENT = NPC_TYPES.find((t) => t.name === "Ent")!;
  const YETI = testNpcType("Yeti", 700, 80);
  const RIGHT = { ...NO_INPUT, right: true };
  const me = (world: World) => world.snapshot().find((b) => b.id === "a")!;
  const perTick = Math.round(TICK_MS / MOVE_STEP_MS);

  /** Sends steps from..to (inclusive) with `keys`. */
  function send(world: World, from: number, to: number, keys = RIGHT): void {
    for (let seq = from; seq <= to; seq++) world.setInput("a", keys, seq);
  }

  it("runs the steps that arrived, one per MOVE_STEP_MS, and reports the last one with the velocity", () => {
    const world = worldWithPlayerInCenter();
    expect(me(world)).toMatchObject({ inputSeq: 0, vx: 0, vy: 0 });
    send(world, 1, perTick);
    world.tick(TICK_MS);
    const ball = { x: CENTER, y: CENTER, radius: BALL_RADIUS, vx: 0, vy: 0 };
    for (let i = 0; i < perTick; i++) stepPlayer(ball, RIGHT, [], world.map);
    expect(me(world)).toMatchObject({ inputSeq: perTick, x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy });
  });

  it("does not move when no steps arrive", () => {
    const world = worldWithPlayerInCenter();
    send(world, 1, perTick);
    world.tick(TICK_MS);
    const x = me(world).x;
    world.tick(1000);
    expect(me(world).x).toBe(x);
  });

  it("runs late steps, but never more than MAX_LATE_STEPS beyond the time that passed", () => {
    const world = worldWithPlayerInCenter();
    world.tick(10_000); // a long time without steps
    send(world, 1, 100);
    world.tick(TICK_MS);
    expect(me(world).inputSeq).toBeLessThanOrEqual(100);
    // The rest that did not fit was dropped: only MAX_LATE_STEPS + one tick of steps ran.
    const ran = me(world).inputSeq - (100 - (MAX_LATE_STEPS + perTick));
    expect(ran).toBe(MAX_LATE_STEPS + perTick);
    // Sending faster than time passes does not make the player faster.
    const before = me(world).x;
    for (let t = 0; t < 20; t++) {
      send(world, 101 + t * 2 * perTick, 100 + (t + 1) * 2 * perTick); // twice as many steps as allowed
      world.tick(TICK_MS);
    }
    expect(me(world).x - before).toBeLessThanOrEqual((MOVE_SPEED * (20 * TICK_MS + MAX_LATE_STEPS * MOVE_STEP_MS)) / 1000 + 1e-6);
  });

  it("ignores steps that arrive twice or out of order", () => {
    const world = worldWithPlayerInCenter();
    send(world, 1, 2);
    world.setInput("a", RIGHT, 2);
    world.setInput("a", RIGHT, 1);
    world.tick(TICK_MS);
    expect(me(world).inputSeq).toBe(2);
  });

  /** A world where the player is frozen by a Yeti (and survives its hit). */
  function frozenWorld(): World {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "ice");
    world.spawnNpcAt(YETI, CENTER + 2 * BALL_RADIUS, CENTER); // in reach: hit right away
    walking(world);
    world.tick(50);
    return world;
  }

  it("runs steps while frozen without moving, with the velocity 0", () => {
    const world = frozenWorld();
    send(world, 1, perTick, { ...NO_INPUT, left: true });
    world.tick(TICK_MS);
    expect(me(world)).toMatchObject({ x: CENTER, vx: 0, inputSeq: perTick, frozen: true });
  });

  it("stands still after a teleport", () => {
    const world = worldWithPlayerInCenter();
    holdKeys(world, "a", RIGHT);
    world.tick(500);
    const ball = world.takePlayer("a")!;
    expect(ball.vx).toBeGreaterThan(0);
    world.putPlayerOnSpawn(ball);
    expect(me(world)).toMatchObject({ vx: 0, vy: 0 });
  });

  it("reports the speed factor: 1 normally, lower with slows, 0 while frozen", () => {
    const world = worldWithPlayerInCenter();
    walking(world);  // NPCs only start chasing players that do not stand still
    expect(me(world).speedFactor).toBe(1);
    world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.tick(50); // the Ent gets aggro
    expect(me(world).speedFactor).toBeCloseTo(0.75);
    expect(me(frozenWorld()).speedFactor).toBe(0);
  });
});

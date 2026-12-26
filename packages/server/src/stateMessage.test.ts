import { describe, it, expect } from "vitest";
import { meleeOnly } from "@prymoris/shared";
import { BULLET_RANGE, VIEW_MARGIN, StateReceiver, emptyInventory, type FullState, type WorkState, inView, parseServerMessage, type BulletShot, type ProjectileShot, type ServerMessage } from "@prymoris/shared";
import { SentState, StateMessages, forSending, shotForSending } from "./stateMessage";
import { Game } from "./game";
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
  return { ids, state: { mapId: "town" as const, time: 50, balls: world.snapshot(), stateOf: (id: string) => world.stateOf(id), shots, hits: [{ id: 9, time: 40 }], work: world.workState() } };
}

/** The message as the client reads it; a message that is not sent (null) fails the test. */
function read(json: string | null): State {
  expect(json).not.toBeNull();
  return parseServerMessage(json!) as State;
}

describe("state messages", () => {
  it("have only the balls near the screen of the player, exactly as they are", () => {
    const { ids, state } = stateWith([[0, 0], [INSIDE, 0], [OUTSIDE, 0], [0, OUTSIDE]]);
    const msg = read(new StateMessages(state).messageFor(new SentState(), { x: 0, y: 0 }, VIEW));
    const near = state.balls.filter((b) => b.id === ids[0] || b.id === ids[1]);
    expect(near).toHaveLength(2);
    expect(msg).toEqual({ type: "state", ...JSON.parse(JSON.stringify({ ...state, balls: near, shots: undefined, work: undefined })) }); // no shots and work objects: left out
  });

  it("differ per player, and a larger screen gets more", () => {
    const { ids, state } = stateWith([[0, 0], [OUTSIDE, 0]]);
    const messages = new StateMessages(state);
    const seen = (x: number, view = VIEW) => read(messages.messageFor(new SentState(), { x, y: 0 }, view)).balls!.map((b) => b.id).filter((id) => ids.includes(id));
    expect(seen(0)).toEqual([ids[0]]);
    expect(seen(OUTSIDE)).toEqual([ids[1]]);
    expect(seen(0, { width: 200, height: 100 })).toEqual(ids);
  });

  it("have the projectiles that can fly into view, and only the hits that can be seen", () => {
    const shot = (id: number, x: number): ProjectileShot => ({ id, style: "magic", element: "fire", x, y: 0, dx: -1, dy: 0, firedAt: 10, reach: 200 });
    const { state } = stateWith([]);
    const withProjectiles = {
      ...state,
      projectiles: [shot(1, INSIDE + 200), shot(2, OUTSIDE + 400)],
      projectileEnds: [{ id: 3, time: 20, x: 0, y: 0 }, { id: 4, time: 20, x: OUTSIDE, y: 0 }],
    };
    const msg = read(new StateMessages(withProjectiles).messageFor(new SentState(), { x: 0, y: 0 }, VIEW));
    expect(msg.projectiles!.map((s) => s.id)).toEqual([1]);
    expect(msg.projectileEnds).toEqual([{ id: 3, time: 20 }]);
  });

  it("have the swings of the balls in view", () => {
    const { state } = stateWith([[0, 0], [OUTSIDE, 0]]);
    const [near, far] = state.balls.filter((b) => b.x === 0 || b.x === OUTSIDE);
    const swing = { element: "fire" as const, y: 0, angle: 1.23456, range: 40, at: 10 };
    const swings = [{ ...swing, id: near.id, x: 0 }, { ...swing, id: far.id, x: OUTSIDE }];
    const msg = read(new StateMessages({ ...state, swings }).messageFor(new SentState(), { x: 0, y: 0 }, VIEW));
    expect(msg.swings).toEqual([{ ...swing, id: near.id, x: 0, angle: 1.235 }]);
  });

  it("have the damage to the balls in view, and to one that died of it", () => {
    const { state } = stateWith([[0, 0], [10, 0], [OUTSIDE, 0]]);
    const at = (x: number) => state.balls.find((b) => b.x === x)!.id;
    const [near, dying, far] = [at(0), at(10), at(OUTSIDE)];
    const sent = new SentState();
    new StateMessages(state).messageFor(sent, { x: 0, y: 0 }, VIEW);
    const damage = [near, dying, far].map((id) => ({ id, x: 0, y: 0, amount: 1.23456, at: 10 }));
    const after = { ...state, balls: state.balls.filter((b) => b.id !== dying), damage };
    const msg = read(new StateMessages(after).messageFor(sent, { x: 0, y: 0 }, VIEW));
    expect(msg.damage).toEqual([near, dying].map((id) => ({ id, x: 0, y: 0, amount: 1.23, at: 10 })));
  });

  it("have the bullets that can fly into view", () => {
    const shot = (id: number, x: number): BulletShot => ({ id, x, y: 0, dx: -1, dy: 0, firedAt: 10 });
    const { state } = stateWith([], [shot(1, INSIDE + BULLET_RANGE), shot(2, OUTSIDE + BULLET_RANGE)]);
    expect(read(new StateMessages(state).messageFor(new SentState(), { x: 0, y: 0 }, VIEW)).shots!.map((s) => s.id)).toEqual([1]);
  });

  it("leave out the balls that are not there for the player", () => {
    const { ids, state } = stateWith([[0, 0], [10, 0]]);
    const msg = read(new StateMessages(state).messageFor(new SentState(), { x: 0, y: 0 }, VIEW, new Set([ids[0]])));
    expect(msg.balls!.map((b) => b.id)).toEqual([ids[1]]);
  });

  it("knows where a player is", () => {
    const { ids, state } = stateWith([[12, 34]]);
    expect(new StateMessages(state).placeOf(ids[0])).toMatchObject({ x: 12, y: 34 });
    expect(new StateMessages(state).placeOf("nobody")).toBeUndefined();
  });

  it("have the new state of an NPC that changed after an earlier message", () => {
    const world = new World(Math.random, TEST_MAP);
    const id = world.spawnNpcAt(GOBLIN, 500, 500);
    const same = () => expect(JSON.parse(JSON.stringify(world.stateOf(id)))).toEqual(JSON.parse(JSON.stringify(world.snapshot()[0])));
    same();
    world.damage(id, 5);
    same();
    world.addPlayer("a", "Alice");
    const at = world.snapshot().find((b) => b.id === "a")!;
    const near = world.spawnNpcAt(GOBLIN, at.x + 30, at.y);
    for (let i = 0; i < 20; i++) {
      world.tick(50);
      expect(JSON.parse(JSON.stringify(world.stateOf(near)))).toEqual(JSON.parse(JSON.stringify(world.snapshot().find((b) => b.id === near))));
    }
  });

  it("say nothing about what stays the same, and leave out empty lists", () => {
    const { state } = stateWith([[0, 0]]);
    const sent = new SentState();
    new StateMessages(state).messageFor(sent, { x: 0, y: 0 }, VIEW);
    const next = read(new StateMessages(state).messageFor(sent, { x: 0, y: 0 }, VIEW));
    expect(next).toEqual({ type: "state", mapId: "town", time: 50, hits: state.hits });
  });

  it("are not sent when nothing changed for the player", () => {
    const { state } = stateWith([[0, 0]]);
    const quiet = { ...state, hits: [] };
    const sent = new SentState();
    expect(new StateMessages(quiet).messageFor(sent, { x: 0, y: 0 }, VIEW)).not.toBeNull();
    expect(new StateMessages(quiet).messageFor(sent, { x: 0, y: 0 }, VIEW)).toBeNull();
    // A ball that goes out of view is news.
    expect(read(new StateMessages(quiet).messageFor(sent, { x: 1000, y: 0 }, VIEW)).gone).toHaveLength(1);
  });

  it("give the client everything near it again, for several players in a fight who walk around, die and change map", () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const game = new Game(random);
    const ids = ["a", "b", "c"];
    const clients = ids.map((id) => ({ id, sent: new SentState(), receiver: new StateReceiver(), seq: 0, last: null as FullState | null }));
    let changes = 0;
    let workSeen = 0;
    for (let tick = 0; tick < 600; tick++) {
      if (tick % 150 === 0) {
        // Everybody on another map, in a busy place; c stays behind in the town.
        for (const id of ids) game.removePlayer(id);
        const mapId = tick % 300 === 0 ? "frelyord" : "town";
        ids.forEach((id, i) => game.addPlayer(id, `Player ${id}`, { progress: { ...progressAt(mapId, (mapId === "town" ? 14025 : 6705) + i * 20, mapId === "town" ? 4035 : 4365), ...(i === 2 ? { mapId: "town" } : {}) } }));
      }
      for (const c of clients) for (let i = 0; i < 3; i++) game.setInput(c.id, { up: tick % 80 < 20, down: tick % 80 > 60, left: tick % 50 < 25, right: tick % 50 >= 25 }, ++c.seq);
      game.tick(50);
      const states = new Map(game.takeStates().map((s) => [s.mapId, { map: s, messages: new StateMessages(s) }]));
      for (const c of clients) {
        const mapId = game.mapOf(c.id);
        if (!mapId) continue; // dead
        const { map, messages } = states.get(mapId)!;
        const center = messages.placeOf(c.id)!;
        const json = messages.messageFor(c.sent, center, VIEW);
        const msg = json === null ? null : read(json);
        changes += msg?.changed?.length ?? 0;
        // Without a message the client keeps what it had.
        const got = msg ? c.receiver.receive(msg) : c.last!;
        c.last = got;
        const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
        const near = (o: { x: number; y: number }) => inView(center, VIEW, o);
        const expected = game.worlds[mapId].snapshot().filter((b) => inView(center, VIEW, b)).map(forSending);
        expect([...got.balls].sort(byId)).toEqual(JSON.parse(JSON.stringify(expected.sort(byId))));
        // The work objects near it, in any order.
        const sorted = (work: WorkState) => JSON.parse(JSON.stringify({ bubbles: [...work.bubbles].sort(byPlace), stumps: [...work.stumps].sort(byPlace), rocks: [...work.rocks].sort(byPlace) }));
        const nearWork = { bubbles: map.work.bubbles.filter(near), stumps: map.work.stumps.filter(near), rocks: map.work.rocks.filter(near) };
        expect(sorted(got.work)).toEqual(sorted(nearWork));
        workSeen += got.work.bubbles.length + got.work.stumps.length + got.work.rocks.length;
      }
    }
    expect(changes).toBeGreaterThan(100);
    expect(workSeen).toBeGreaterThan(0);
  });
});

/** Sorts work objects by place (bubbles have no other order that the client keeps). */
function byPlace(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return a.x - b.x || a.y - b.y;
}

describe("work objects", () => {
  const rock = (x: number, crack: 0 | 1 | 2 | 3 | null) => ({ x, y: 0, crack });
  const withWork = (rocks: { x: number; y: number; crack: 0 | 1 | 2 | 3 | null }[]) => {
    const { state } = stateWith([]);
    return { ...state, hits: [], work: { bubbles: [], stumps: [], rocks } };
  };
  const workOf = (json: string | null) => (json === null ? undefined : read(json).work);

  it("are sent only when near, once, and again only when they change", () => {
    const sent = new SentState();
    const at = { x: 0, y: 0 };
    expect(workOf(new StateMessages(withWork([rock(0, 1), rock(OUTSIDE, 2)])).messageFor(sent, at, VIEW))).toEqual({ rocks: [rock(0, 1)] });
    expect(new StateMessages(withWork([rock(0, 1), rock(OUTSIDE, 3)])).messageFor(sent, at, VIEW)).toBeNull();
    expect(workOf(new StateMessages(withWork([rock(0, null), rock(OUTSIDE, 3)])).messageFor(sent, at, VIEW))).toEqual({ rocks: [rock(0, null)] });
  });

  it("go when they are out of reach or gone, and the client forgets them", () => {
    const sent = new SentState();
    const receiver = new StateReceiver();
    const take = (json: string | null) => (json === null ? null : receiver.receive(read(json)));
    take(new StateMessages(withWork([rock(0, 1), rock(10, 2)])).messageFor(sent, { x: 0, y: 0 }, VIEW));
    const gone = new StateMessages(withWork([rock(0, 1)])).messageFor(sent, { x: 0, y: 0 }, VIEW);
    expect(workOf(gone)).toEqual({ gone: ["r10,0"] });
    expect(take(gone)!.work.rocks).toEqual([rock(0, 1)]);
    const away = new StateMessages(withWork([rock(0, 1)])).messageFor(sent, { x: 2000, y: 0 }, VIEW);
    expect(workOf(away)).toEqual({ gone: ["r0,0"] });
    expect(take(away)!.work.rocks).toEqual([]);
  });
});

describe("what is sent", () => {
  it("has places and speeds to 1/100, health to 1/10 and progress to 1/1000", () => {
    const { state } = stateWith([[0, 0]]);
    const ball = { ...state.balls[0], x: 1.23456, y: -7.891, vx: 199.999, vy: 0.004, health: 12.345, recall: 0.12345, unlocking: { element: "ice" as const, progress: 0.98765 } };
    expect(forSending(ball)).toMatchObject({ x: 1.23, y: -7.89, vx: 200, vy: 0, health: 12.3, recall: 0.123, unlocking: { element: "ice", progress: 0.988 } });
    expect(forSending(state.balls[0])).not.toHaveProperty("recall");
  });

  it("has bullet directions to 1/10000 and times to 1/10 ms", () => {
    const shot = { id: 1, x: 10, y: 20, dx: -0.6138286827242699, dy: 0.7894392619226558, firedAt: 45.83928699731676 };
    expect(shotForSending(shot)).toEqual({ id: 1, x: 10, y: 20, dx: -0.6138, dy: 0.7894, firedAt: 45.8 });
  });

  it("does not make a change of a ball out of a difference that rounding hides", () => {
    const { ids, state } = stateWith([[0, 0]]);
    const sent = new SentState();
    new StateMessages(state).messageFor(sent, { x: 0, y: 0 }, VIEW);
    const goblin = state.stateOf(ids[0]);
    const nudged = { ...state, hits: [], stateOf: (id: string) => (id === ids[0] ? { ...goblin, x: goblin.x + 0.001 } : state.stateOf(id)) };
    expect(new StateMessages(nudged).messageFor(sent, { x: 0, y: 0 }, VIEW)).toBeNull();
  });
});

function progressAt(mapId: "frelyord" | "town", x: number, y: number) {
  return {
    styleXp: meleeOnly({ earth: 0, fire: 0, ice: 0, lava: 0, nature: 0, air: 0, water: 0 }),
    unlockedSpells: [],
    element: "fire" as const,
    mapId,
    position: { x, y },
    health: null,
    coins: 0,
    inventory: emptyInventory(),
    teleportUnlocked: false,
    scrollBought: false,
  };
}

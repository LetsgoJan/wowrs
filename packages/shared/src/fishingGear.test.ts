import { describe, expect, it } from "vitest";
import { BALL_RADIUS } from "./constants";
import { FISHING_GEAR, gearObstacles, gearShape } from "./fishingGear";
import { ALDOUS_DOOR, BATTLE_MAP, HOMECOMING_SPOTS, LANDING_PLACES, SUMMON_PLACE, VILLAGE_PLACE, VILLAGE_SPOTS, WARDEN_PLACE } from "./fortyPaces";
import { FRELYORD_MAP, TOWN_MAP } from "./maps";
import { stepPlayer, type Mover } from "./movement";
import { NO_INPUT } from "./protocol";
import { isBlockedAt, terrainAtPoint } from "./terrainShape";
import { obstaclesNear } from "./obstacles";
import { mapObstacles } from "./workObjects";

const WATER = ["water", "shallowWater"];
const terrain = (x: number, y: number) => terrainAtPoint(TOWN_MAP, x, y)!;

/** The town without anything that blocks. */
const OPEN_GROUND = { ...TOWN_MAP, terrain: TOWN_MAP.terrain.map(() => "ground" as const) };

describe("the gear of the fishing village", () => {
  it("lies on open ground, and only boats and buoys lie in the water", () => {
    for (const g of FISHING_GEAR) {
      // The ends of the long objects too.
      const reach = { boat: 32, netRack: 34, net: 30, fishRack: 27 }[g.type as string] ?? 0;
      const found = [-reach, 0, reach].map((d) => terrain(g.x + Math.cos(g.angle) * d, g.y + Math.sin(g.angle) * d));
      const wet = found.filter((t) => WATER.includes(t)).length;
      const name = `${g.type} at ${g.x}, ${g.y}: ${found}`;
      expect(wet, name).toBe(g.type === "buoy" || (g.type === "boat" && wet > 0) ? found.length : 0);
      for (const t of found) expect(["house", "door", "forest", "rock", "ship"], name).not.toContain(t);
    }
  });

  it("does not lie under the people of the village or the places of the quest", () => {
    for (const g of FISHING_GEAR) {
      for (const p of [...Object.values(VILLAGE_SPOTS), ALDOUS_DOOR, SUMMON_PLACE]) {
        expect(Math.hypot(g.x - p.x, g.y - p.y), `${g.type} at ${g.x}, ${g.y}`).toBeGreaterThan(30);
      }
    }
  });

  it("boats, racks with fish, lobster pots, and baskets and barrels block; the rest does not", () => {
    const blocking = new Set(FISHING_GEAR.filter((g) => gearShape(g).length > 0).map((g) => g.type));
    expect([...blocking].sort()).toEqual(["baskets", "boat", "fishRack", "pots"]);
  });

  it("blocks in the town and in the copy of the village for the battle, and not in Frelyord", () => {
    const shapes = FISHING_GEAR.flatMap(gearShape);
    for (const map of [TOWN_MAP, BATTLE_MAP]) expect(mapObstacles(map)).toEqual(expect.arrayContaining(shapes));
    expect(gearObstacles(FRELYORD_MAP)).toEqual([]);
  });

  it("leaves room for the Tide Warden between the racks with fish and the houses, so that nobody is safe from him there", () => {
    for (const { x, y, radius } of FISHING_GEAR.filter((g) => g.type === "fishRack").flatMap(gearShape)) {
      for (let away = 0; away <= 2 * WARDEN_PLACE.radius; away += 4) {
        for (let a = 0; a < 32; a++) {
          const angle = (a / 32) * Math.PI * 2;
          const reach = radius + away;
          expect(isBlockedAt(TOWN_MAP, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach), `rack at ${x}, ${y}`).toBe(false);
        }
      }
    }
  });

  it("has no rack with fish on a path", () => {
    for (const { x, y, radius } of FISHING_GEAR.filter((g) => g.type === "fishRack").flatMap(gearShape)) {
      for (const [dx, dy] of [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]) expect(terrain(x + dx, y + dy), `rack at ${x}, ${y}`).not.toBe("ground");
    }
  });

  it("the three racks with fish next to each other are one rectangle: nobody gets between them", () => {
    const racks = FISHING_GEAR.filter((g) => g.type === "fishRack" && g.y < 9700);
    expect(racks).toHaveLength(3);
    const [left, right] = [Math.min(...racks.map((g) => g.x)), Math.max(...racks.map((g) => g.x))];
    const { y } = racks[0];
    const around = obstaclesNear({ x: (left + right) / 2, y, radius: BALL_RADIUS }, right - left + 200, mapObstacles(TOWN_MAP));
    for (let x = left; x <= right; x += 2) {
      for (const way of ["down", "up"] as const) {
        const side = way === "down" ? -1 : 1;
        const player: Mover = { x, y: y + side * 50, radius: BALL_RADIUS, vx: 0, vy: 0 };
        for (let i = 0; i < 100; i++) stepPlayer(player, { ...NO_INPUT, [way]: true }, around, TOWN_MAP);
        const between = player.x > left && player.x < right;
        if (between) expect((player.y - y) * side, `from ${x} ${way}`).toBeGreaterThan(30);
      }
    }
    // Nothing is free inside it.
    for (let x = left; x <= right; x += 2) {
      for (let dy = -20; dy <= 20; dy += 2) {
        expect(gearObstacles(TOWN_MAP).some((o) => Math.hypot(o.x - x, o.y - y - dy) < o.radius + BALL_RADIUS), `${x}, ${dy}`).toBe(true);
      }
    }
  });

  it("stops a player that walks into it, and lets it walk over a net", () => {
    const walkDown = (type: string) => {
      const g = FISHING_GEAR.find((o) => o.type === type)!;
      const obstacles = gearShape(g);
      const player: Mover = { x: g.x, y: g.y - 60, radius: BALL_RADIUS, vx: 0, vy: 0 };
      for (let i = 0; i < 400 && player.y < g.y + 40; i++) {
        stepPlayer(player, { ...NO_INPUT, down: true }, obstacles, OPEN_GROUND);
        for (const c of gearShape(g)) expect(Math.hypot(player.x - c.x, player.y - c.y)).toBeGreaterThan(c.radius + player.radius - 0.5);
      }
      return player;
    };
    const net = FISHING_GEAR.find((o) => o.type === "net")!;
    const over = walkDown("net");
    expect([over.x, over.y >= net.y + 40]).toEqual([net.x, true]); // straight over it
    for (const type of ["boat", "fishRack", "pots", "baskets"]) {
      const g = FISHING_GEAR.find((o) => o.type === type)!;
      const p = walkDown(type);
      expect(p.y < g.y || p.x !== g.x, type).toBe(true); // stopped, or slid around it
    }
  });

  it("leaves room for the people and the sea monsters where they appear", () => {
    for (const o of gearObstacles(TOWN_MAP)) {
      for (const p of [...Object.values(HOMECOMING_SPOTS), ...LANDING_PLACES, WARDEN_PLACE]) {
        expect(Math.hypot(o.x - p.x, o.y - p.y), `gear at ${o.x}, ${o.y}`).toBeGreaterThan(o.radius + p.radius);
      }
    }
  });

  it("leaves the way of the Tide Warden from the sea to the middle of the village free", () => {
    const [dx, dy] = [VILLAGE_PLACE.x - WARDEN_PLACE.x, VILLAGE_PLACE.y - WARDEN_PLACE.y];
    for (let part = 0; part <= 1; part += 0.01) {
      for (const o of gearObstacles(TOWN_MAP)) {
        const away = Math.hypot(WARDEN_PLACE.x + dx * part - o.x, WARDEN_PLACE.y + dy * part - o.y);
        expect(away, `gear at ${o.x}, ${o.y}`).toBeGreaterThan(o.radius + WARDEN_PLACE.radius);
      }
    }
  });

  it("leaves the first steps of the sea monsters onto the land free, wherever in the village they go", () => {
    for (const from of LANDING_PLACES) {
      for (let y = 9250; y <= 10250; y += 50) {
        const length = Math.hypot(18200 - from.x, y - from.y);
        for (let along = 0; along <= 80; along += 5) {
          const x = from.x + ((18200 - from.x) / length) * along;
          const atY = from.y + ((y - from.y) / length) * along;
          for (const o of gearObstacles(TOWN_MAP)) expect(Math.hypot(x - o.x, atY - o.y), `gear at ${o.x}, ${o.y}`).toBeGreaterThan(o.radius + BALL_RADIUS);
        }
      }
    }
  });

  it("leaves a way for a player along every object: no two of them almost touch", () => {
    for (const a of FISHING_GEAR) {
      for (const b of FISHING_GEAR) {
        if (a === b) continue;
        for (const p of gearShape(a)) for (const q of gearShape(b)) expect(Math.hypot(p.x - q.x, p.y - q.y) - p.radius - q.radius, `${a.type} and ${b.type} at ${a.x}, ${a.y}`).toBeGreaterThan(2 * BALL_RADIUS);
      }
    }
  });
});

import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  MOVE_SPEED,
  ACCELERATION_MS,
  NO_INPUT,
  NPC_TYPES,
  FRELYORD_MAP,
  TICK_MS,
  tileCenter,
  npcRespawnMs,
} from "@prymoris/shared";
import { holdKeys } from "./testKeys";
import { mapFromRows, melee, testNpcType } from "./testBalls";
import { worldWithEarthPlayer, CENTER, FULL, testWorld, worldWithPlayerInCenter, vel, pos, chooseSpell, hp, walking } from "./testWorld";
import { parseProgress } from "./progress";
import { World } from "./world";

describe("World: NPCs", () => {
  const npcs = (world: World) => world.snapshot().filter((p) => p.isNpc);

  /** Two Goblin spawns, a Frog spawn and an Ent spawn on dark grass. */
  const NPC_MAP = mapFromRows(["dBddd", "dddFd", "BdEdP"]);

  it("spawns one NPC on every spawn tile, in the center of the tile", () => {
    const world = testWorld(undefined, NPC_MAP);
    world.spawnNpcs();
    const spawned = npcs(world).map((n) => ({ name: n.name, x: n.x, y: n.y }));
    expect(spawned).toHaveLength(4);
    expect(spawned).toEqual(
      expect.arrayContaining([
        { name: "Goblin", x: tileCenter(1), y: tileCenter(0) },
        { name: "Goblin", x: tileCenter(0), y: tileCenter(2) },
        { name: "Frog", x: tileCenter(3), y: tileCenter(1) },
        { name: "Ent", x: tileCenter(2), y: tileCenter(2) },
      ]),
    );
    expect(new Set(npcs(world).map((g) => g.id)).size).toBe(4);
  });

  it("gives every NPC the health and element of its type", () => {
    const world = testWorld(undefined, NPC_MAP);
    world.spawnNpcs();
    for (const n of npcs(world)) {
      const type = NPC_TYPES.find((t) => t.name === n.name)!;
      expect(n).toMatchObject({ isNpc: true, element: type.element, health: type.stats.maxHealth });
    }
  });

  it("spawns no NPCs on a map without spawn tiles", () => {
    const world = testWorld();
    world.spawnNpcs();
    expect(npcs(world)).toEqual([]);
  });

  it("spawns the NPCs of the real map", () => {
    const world = new World();
    world.spawnNpcs();
    // One NPC on every spawn marker.
    for (const type of NPC_TYPES) {
      const markers = FRELYORD_MAP.markers.filter((m) => m.type === type.spawnMarker).length;
      expect([type.name, npcs(world).filter((n) => n.name === type.name).length]).toEqual([type.name, markers]);
    }
    expect(npcs(world).filter((n) => n.name === "Giant")).toHaveLength(1);
  });

  it("NPCs do not move on their own", () => {
    const world = testWorld(undefined, NPC_MAP);
    world.spawnNpcs();
    const before = npcs(world);
    world.tick(1000);
    expect(npcs(world)).toEqual(before);
  });
});

describe("World: NPC respawn", () => {
  const GOBLIN = melee(NPC_TYPES.find((t) => t.name === "Goblin")!);
  const npcs = (world: World) => world.snapshot().filter((b) => b.isNpc);

  it("brings a dead NPC back after its respawn time, as a new NPC on its spawn position with full health", () => {
    const world = testWorld();
    const id = world.spawnNpcAt(GOBLIN, 500, 600);
    world.damage(id, GOBLIN.stats.maxHealth);
    expect(world.takeDeaths()).toEqual([id]);

    world.tick(npcRespawnMs(GOBLIN) - TICK_MS);
    expect(npcs(world)).toEqual([]);

    world.tick(TICK_MS);
    const [back] = npcs(world);
    expect(back).toMatchObject({ name: "Goblin", x: 500, y: 600, health: GOBLIN.stats.maxHealth });
    expect(back.id).not.toBe(id);
  });

  it("respawns on the spawn position, not where the NPC died", () => {
    const world = worldWithPlayerInCenter();
    walking(world);  // NPCs only start chasing players that do not stand still
    const spawnX = CENTER + 80; // within the Goblin's aggro range of the player
    const id = world.spawnNpcAt(GOBLIN, spawnX, CENTER);
    world.tick(200); // the Goblin runs towards the player
    expect(pos(world, id).x).toBeLessThan(spawnX);

    world.damage(id, GOBLIN.stats.maxHealth);
    world.removePlayer("a"); // so the new Goblin stays at home
    world.tick(npcRespawnMs(GOBLIN));
    expect(npcs(world).map((n) => ({ x: n.x, y: n.y }))).toEqual([{ x: spawnX, y: CENTER }]);
  });

  it("respawns NPCs that die again", () => {
    const world = testWorld();
    world.damage(world.spawnNpcAt(GOBLIN, 500, 500), GOBLIN.stats.maxHealth);
    world.tick(npcRespawnMs(GOBLIN));
    world.damage(npcs(world)[0].id, GOBLIN.stats.maxHealth);
    world.tick(npcRespawnMs(GOBLIN));
    expect(npcs(world)).toHaveLength(1);
  });

  it("brings a weak NPC back sooner than a strong one", () => {
    const world = testWorld();
    const kraken = NPC_TYPES.find((t) => t.name === "Kraken")!;
    for (const [type, x] of [[GOBLIN, 500], [kraken, 1500]] as const) world.damage(world.spawnNpcAt(type, x, 500), type.stats.maxHealth);
    world.tick(npcRespawnMs(GOBLIN));
    expect(npcs(world).map((n) => n.name)).toEqual(["Goblin"]);
    world.tick(npcRespawnMs(kraken) - npcRespawnMs(GOBLIN));
    expect(npcs(world).map((n) => n.name).sort()).toEqual(["Goblin", "Kraken"]);
  });

  it("does not bring back dead players", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", FULL);
    world.tick(npcRespawnMs(GOBLIN) * 2);
    expect(world.snapshot()).toEqual([]);
  });
});

describe("World: NPC behaviour", () => {
  const GOBLIN = melee(NPC_TYPES.find((t) => t.name === "Goblin")!);
  const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin
  const npcPos = (world: World, id: string) => {
    const n = world.snapshot().find((p) => p.id === id)!;
    return { x: n.x, y: n.y };
  };

  it("an NPC stays home while no player is within 100 units", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER + 101, CENTER);
    world.tick(1000);
    expect(npcPos(world, npc)).toEqual({ x: CENTER + 101, y: CENTER });
  });

  it("an NPC runs to a player within 100 units and starts fighting", () => {
    const world = worldWithEarthPlayer();
    walking(world);  // NPCs only start chasing players that do not stand still
    const npc = world.spawnNpcAt(GOBLIN, CENTER + 100, CENTER);
    world.tick(100); // 15 units at 150 per second
    expect(npcPos(world, npc).x).toBeCloseTo(CENTER + 85);
    world.tick(1000);
    expect(npcPos(world, npc).x).toBeCloseTo(CENTER + TOUCH);
    world.tick(1000);
    expect(hp(world)).toBeLessThan(FULL);
  });

  it("an NPC returns home when the player gets more than 300 units away", () => {
    const world = worldWithEarthPlayer();
    // The player is already at full speed when it passes the Goblin (within its aggro range).
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(ACCELERATION_MS);
    const home = { x: world.snapshot().find((b) => b.id === "a")!.x + 90, y: CENTER };
    const npc = world.spawnNpcAt(GOBLIN, home.x, home.y);
    // The player (200/s) outruns the Goblin (150/s): the gap grows 50 per second.
    for (let i = 0; i < 20 * 5; i++) world.tick(50);
    holdKeys(world, "a", NO_INPUT);
    for (let i = 0; i < 20 * 10; i++) world.tick(50);
    expect(npcPos(world, npc)).toEqual(home);
  });

  it("an NPC that is stuck on its way home for a second is gone, and back at home right away with full health", () => {
    const world = worldWithEarthPlayer();
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(ACCELERATION_MS);
    const home = { x: world.snapshot().find((b) => b.id === "a")!.x + 60, y: CENTER };
    const npc = world.spawnNpcAt(GOBLIN, home.x, home.y);
    // It chases the player, which outruns it, and is on its way home.
    for (let i = 0; i < 20 * 8; i++) world.tick(50);
    holdKeys(world, "a", NO_INPUT);
    // Bob stands still on its home: it cannot get there. His free camera is on, so he does not fight it.
    world.addPlayer("b", "Bob", { progress: { ...parseProgress("{}", "fire"), position: home } });
    world.setWatching("b", true);
    for (let i = 0; i < 20 * 5 && world.hasBall(npc); i++) world.tick(50);
    expect(world.hasBall(npc)).toBe(false);
    const back = world.snapshot().filter((b) => b.isNpc);
    expect(back).toHaveLength(1);
    expect(back[0]).toMatchObject({ x: home.x, y: home.y, health: GOBLIN.stats.maxHealth });
    expect(world.progress("a")!.counts).toBeUndefined();
    expect(world.takeDeaths()).toEqual([]);
  });

  it("NPCs block each other", () => {
    const world = worldWithEarthPlayer();
    const a = world.spawnNpcAt(GOBLIN, CENTER + 60, CENTER);
    const b = world.spawnNpcAt(GOBLIN, CENTER + 90, CENTER);
    for (let i = 0; i < 40; i++) world.tick(50);
    const pa = npcPos(world, a);
    const pb = npcPos(world, b);
    expect(Math.hypot(pa.x - pb.x, pa.y - pb.y)).toBeGreaterThanOrEqual(2 * GOBLIN.radius - 1e-9);
  });

  it("an NPC does not come for a player that stands completely still, until it moves", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER + 80, CENTER);
    world.tick(1000);
    expect(npcPos(world, npc).x).toBe(CENTER + 80);
    walking(world);
    world.tick(100);
    expect(npcPos(world, npc).x).toBeLessThan(CENTER + 80);
  });

  it("NPC types can have their own speed", () => {
    const world = worldWithEarthPlayer();
    walking(world);  // NPCs only start chasing players that do not stand still
    const npc = world.spawnNpcAt({ ...GOBLIN, speed: 50 }, CENTER + 100, CENTER);
    world.tick(1000);
    expect(npcPos(world, npc).x).toBeCloseTo(CENTER + 50);
  });

  it("a dead player is no longer chased", () => {
    const world = worldWithEarthPlayer();
    const home = { x: CENTER + 60, y: CENTER };
    const npc = world.spawnNpcAt(GOBLIN, home.x, home.y);
    world.tick(1000);
    world.damage("a", 1000);
    world.tick(2000);
    expect(npcPos(world, npc)).toEqual(home);
  });
});

describe("World: slows", () => {
  /** An Ent that slows by 25%. */
  const ENT = { ...melee(NPC_TYPES.find((t) => t.name === "Ent")!), aggroSlowPercent: 25 };

  it("Ents get aggro from 200 units, Goblins only from 100", () => {
    const world = worldWithPlayerInCenter();
    walking(world);  // NPCs only start chasing players that do not stand still
    const ent = world.spawnNpcAt(ENT, CENTER + 200, CENTER);
    const goblin = world.spawnNpcAt(melee(NPC_TYPES[0]), CENTER - 150, CENTER);
    world.tick(100);
    const x = (id: string) => world.snapshot().find((p) => p.id === id)!.x;
    expect(x(ent)).toBeLessThan(CENTER + 200); // running to the player
    expect(x(goblin)).toBe(CENTER - 150); // still at home
  });

  it("a player that an NPC with a slow has aggro on moves slower, and everybody sees it", () => {
    const world = worldWithPlayerInCenter();
    world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.tick(50); // the Ent gets aggro
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(1000);
    expect(vel(world).vx).toBeCloseTo(-MOVE_SPEED * 0.75);
    expect(world.snapshot().find((b) => b.id === "a")!.slowed).toBe(true);
  });

  it("two of them multiply their slows", () => {
    const world = worldWithPlayerInCenter();
    world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.spawnNpcAt(ENT, CENTER, CENTER + 60);
    world.tick(50);
    holdKeys(world, "a", { ...NO_INPUT, up: true });
    world.tick(1000);
    expect(vel(world).vy).toBeCloseTo(-MOVE_SPEED * 0.75 * 0.75);
  });

  it("the slow ends when the NPC no longer has aggro (here: it died)", () => {
    const world = worldWithPlayerInCenter();
    const ent = world.spawnNpcAt(ENT, CENTER + 60, CENTER);
    world.tick(50);
    world.damage(ent, 10_000);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(1000);
    expect(vel(world).vx).toBeCloseTo(-MOVE_SPEED);
  });
});

describe("World: Frost Wraith slow", () => {
  const WRAITH = NPC_TYPES.find((t) => t.name === "Frost Wraith")!;

  it("a player a Frost Wraith has aggro on (from 200 units) moves 50% slower", () => {
    const world = worldWithPlayerInCenter();
    world.spawnNpcAt(WRAITH, CENTER + 190, CENTER);
    world.tick(50); // the Frost Wraith gets aggro
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    world.tick(400); // long enough to reach the lower top speed
    expect(vel(world).vx).toBeCloseTo(-MOVE_SPEED * 0.5);
  });
});

describe("World: Yeti freeze", () => {
  const YETI = testNpcType("Yeti", 700, 80);

  it("a player hit by a Yeti cannot move or attack for 1.5 seconds", () => {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "ice"); // ice vs ice: no bonus, so the player survives the 80 damage
    const yeti = world.spawnNpcAt(YETI, CENTER + 2 * BALL_RADIUS, CENTER); // in reach: hit right away
    walking(world);
    world.tick(50);
    const yetiHealth = hp(world, yeti);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    const frozen = () => world.snapshot().find((b) => b.id === "a")!.frozen;
    expect(frozen()).toBe(true);
    // Frozen for the next 1.5 seconds: no movement and no damage to the Yeti.
    for (let i = 0; i < 30; i++) world.tick(50);
    expect(frozen()).toBe(false);
    expect(pos(world).x).toBe(CENTER);
    expect(hp(world, yeti)).toBe(yetiHealth);
    expect(vel(world).vx).toBe(0);
    // Then it can walk again, speeding up from standing still.
    world.tick(50);
    expect(pos(world).x).toBeLessThan(CENTER);
    expect(vel(world).vx).toBeLessThan(0);
    expect(vel(world).vx).toBeGreaterThan(-MOVE_SPEED / 4);
  });
});


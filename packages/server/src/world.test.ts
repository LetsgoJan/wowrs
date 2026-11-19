import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  DEFAULT_PLAYER_STATS,
  ELEMENTS,
  MOVE_SPEED,
  NO_INPUT,
  NPC_SPAWN_MIN_DISTANCE_FROM_CENTER,
  NPC_TYPES,
  REGEN_DELAY_MS,
  WORLD_SIZE,
} from "@wowrs/shared";
import { World } from "./world";

/** Random die achtereenvolgens de gegeven waarden teruggeeft. */
function fixedRandom(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

const CENTER = WORLD_SIZE / 2;

/** Wereld met één speler "a" in het midden (waar spelers altijd spawnen). */
function worldWithPlayerInMiddle() {
  const world = new World(fixedRandom(0));
  world.addPlayer("a", "Jan");
  return world;
}

function pos(world: World, id = "a") {
  const p = world.snapshot().find((p) => p.id === id)!;
  return { x: p.x, y: p.y };
}

function hp(world: World, id = "a") {
  return world.snapshot().find((p) => p.id === id)!.health;
}

describe("World: start", () => {
  it("voegt een speler toe met willekeurig element, in het midden", () => {
    const world = new World(fixedRandom(3 / 7));
    expect(world.addPlayer("a", " Jan ")).toEqual({ ok: true, name: "Jan" });
    const [p] = world.snapshot();
    expect(p).toMatchObject({ id: "a", name: "Jan", element: ELEMENTS[3], isNpc: false });
    expect(pos(world)).toEqual({ x: CENTER, y: CENTER });
  });

  it("geeft spelers een geldig element", () => {
    const world = new World();
    for (let i = 0; i < 100; i++) world.addPlayer(`p${i}`, `speler${i}`);
    for (const p of world.snapshot()) expect(ELEMENTS).toContain(p.element);
  });

  it("weigert NPC-namen als spelersnaam", () => {
    const world = new World();
    world.spawnNpcs();
    expect(world.addPlayer("a", "goblin")).toEqual({ ok: false, error: "verboden" });
  });

  it("weigert ongeldige en dubbele namen", () => {
    const world = new World();
    expect(world.addPlayer("a", "")).toEqual({ ok: false, error: "leeg" });
    expect(world.addPlayer("a", "Jan").ok).toBe(true);
    expect(world.addPlayer("b", "Jan")).toEqual({ ok: false, error: "bestaat-al" });
    expect(world.hasPlayer("b")).toBe(false);
  });

  it("geeft een naam weer vrij als de speler weggaat", () => {
    const world = new World();
    world.addPlayer("a", "Jan");
    world.removePlayer("a");
    expect(world.snapshot()).toEqual([]);
    expect(world.addPlayer("b", "Jan").ok).toBe(true);
  });
});

describe("World: bewegen", () => {
  const perMs = MOVE_SPEED / 1000;

  it("staat stil zonder input", () => {
    const world = worldWithPlayerInMiddle();
    world.tick(1000);
    expect(pos(world)).toEqual({ x: 1000, y: 1000 });
  });

  it.each([
    ["omhoog (W)", { up: true }, 0, -1],
    ["omlaag (S)", { down: true }, 0, 1],
    ["links (A)", { left: true }, -1, 0],
    ["rechts (D)", { right: true }, 1, 0],
  ])("beweegt %s", (_label, keys, dx, dy) => {
    const world = worldWithPlayerInMiddle();
    world.setInput("a", { ...NO_INPUT, ...keys });
    world.tick(100);
    expect(pos(world).x).toBeCloseTo(1000 + dx * perMs * 100);
    expect(pos(world).y).toBeCloseTo(1000 + dy * perMs * 100);
  });

  it("beweegt diagonaal even snel als recht", () => {
    const world = worldWithPlayerInMiddle();
    world.setInput("a", { ...NO_INPUT, up: true, right: true });
    world.tick(1000);
    const { x, y } = pos(world);
    expect(Math.hypot(x - 1000, y - 1000)).toBeCloseTo(MOVE_SPEED);
    expect(x - 1000).toBeCloseTo(1000 - y);
  });

  it("tegengestelde toetsen heffen elkaar op", () => {
    const world = worldWithPlayerInMiddle();
    world.setInput("a", { up: true, down: true, left: true, right: true });
    world.tick(1000);
    expect(pos(world)).toEqual({ x: 1000, y: 1000 });
  });

  it("blijft tegen de rand staan", () => {
    const world = worldWithPlayerInMiddle();
    world.setInput("a", { ...NO_INPUT, up: true, left: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: BALL_RADIUS, y: BALL_RADIUS });

    world.setInput("a", { ...NO_INPUT, down: true, right: true });
    for (let i = 0; i < 400; i++) world.tick(50);
    expect(pos(world)).toEqual({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("blijft bewegen met dezelfde input tot die verandert", () => {
    const world = worldWithPlayerInMiddle();
    world.setInput("a", { ...NO_INPUT, right: true });
    world.tick(50);
    world.tick(50);
    world.setInput("a", NO_INPUT);
    world.tick(50);
    expect(pos(world).x).toBeCloseTo(1000 + perMs * 100);
  });

  it("negeert input voor een onbekende speler", () => {
    const world = worldWithPlayerInMiddle();
    world.setInput("x", { ...NO_INPUT, right: true });
    world.setElement("x", "ijs");
    world.tick(50);
    expect(world.snapshot()).toHaveLength(1);
  });
});

describe("World: element wisselen", () => {
  it("wisselt het element", () => {
    const world = worldWithPlayerInMiddle();
    world.setElement("a", "stoom");
    expect(world.snapshot()[0].element).toBe("stoom");
  });
});

describe("World: health", () => {
  it("start met volle health van standaard 100", () => {
    const world = worldWithPlayerInMiddle();
    expect(world.snapshot()[0]).toMatchObject({ health: DEFAULT_PLAYER_STATS.maxHealth, maxHealth: DEFAULT_PLAYER_STATS.maxHealth });
    expect(DEFAULT_PLAYER_STATS.maxHealth).toBe(100);
  });

  it("verliest health door schade", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 20);
    expect(hp(world)).toBe(80);
  });

  it("gaat dood bij health 0 en verdwijnt uit de wereld", () => {
    const world = worldWithPlayerInMiddle();
    for (let i = 0; i < 4; i++) world.damage("a", 20);
    expect(world.takeDeaths()).toEqual([]);
    world.damage("a", 20);
    expect(world.hasPlayer("a")).toBe(false);
    expect(world.takeDeaths()).toEqual(["a"]);
    expect(world.takeDeaths()).toEqual([]);
  });

  it("gaat niet onder 0 bij meer schade dan health", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 1000);
    expect(world.takeDeaths()).toEqual(["a"]);
  });

  it("naam is na doodgaan weer vrij", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 100);
    expect(world.addPlayer("b", "Jan").ok).toBe(true);
  });

  it("regenereert pas na 3 seconden zonder schade", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 50);
    for (let i = 0; i < REGEN_DELAY_MS / 50; i++) world.tick(50);
    expect(hp(world)).toBe(50);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(55); // 5% van 100 per seconde
  });

  it("regenereert geleidelijk, ook over de grens van de wachttijd heen", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 50);
    world.tick(2900);
    world.tick(200); // 100 ms hiervan na de wachttijd
    expect(hp(world)).toBeCloseTo(50.5);
  });

  it("regeneratie hangt af van de maximale health", () => {
    const world = new World();
    world.addPlayer("a", "Jan", { ...DEFAULT_PLAYER_STATS, maxHealth: 200 });
    world.damage("a", 100);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(110); // 5% van 200
  });

  it("regeneratie hangt af van het regenpercentage", () => {
    const world = new World();
    world.addPlayer("a", "Jan", { ...DEFAULT_PLAYER_STATS, regenPercent: 10 });
    world.damage("a", 50);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(60); // 10% van 100
  });
});

describe("World: stats", () => {
  it("geeft spelers de standaard stats en total level 7", () => {
    const world = worldWithPlayerInMiddle();
    expect(world.snapshot()[0]).toMatchObject({ ...DEFAULT_PLAYER_STATS, health: 100, totalLevel: 7 });
  });

  it("geeft Goblins hun eigen stats en total level 1", () => {
    const world = new World();
    world.spawnNpcs();
    const goblin = world.snapshot().find((p) => p.isNpc)!;
    expect(goblin).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5, totalLevel: 1 });
    expect(goblin.elementLevels.aarde).toBe(1);
  });

  it("deelt geen stats-objecten tussen ballen of met de snapshot", () => {
    const world = new World();
    world.addPlayer("a", "Jan");
    world.addPlayer("b", "Piet");
    const [a] = world.snapshot();
    a.elementLevels.vuur = 99;
    expect(world.snapshot()[0].elementLevels.vuur).toBe(1);
    expect(DEFAULT_PLAYER_STATS.elementLevels.vuur).toBe(1);
  });

  it("stuurt geen interne velden mee in de snapshot", () => {
    const world = worldWithPlayerInMiddle();
    expect(world.snapshot()[0]).not.toHaveProperty("input");
    expect(world.snapshot()[0]).not.toHaveProperty("msSinceDamage");
  });

  it("nieuwe schade start de wachttijd opnieuw", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 20);
    world.tick(2500);
    world.damage("a", 20);
    world.tick(2500);
    expect(hp(world)).toBe(60);
  });

  it("regenereert niet boven het maximum", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("a", 10);
    world.tick(REGEN_DELAY_MS + 60_000);
    expect(hp(world)).toBe(DEFAULT_PLAYER_STATS.maxHealth);
  });

  it("negeert schade aan een onbekende speler en negatieve schade", () => {
    const world = worldWithPlayerInMiddle();
    world.damage("x", 20);
    world.damage("a", -20);
    expect(hp(world)).toBe(DEFAULT_PLAYER_STATS.maxHealth);
    expect(world.takeDeaths()).toEqual([]);
  });
});

describe("World: NPC's", () => {
  const npcs = (world: World) => world.snapshot().filter((p) => p.isNpc);

  it("spawnt 10 Goblins met 50 health en element aarde", () => {
    const world = new World();
    world.spawnNpcs();
    const goblins = npcs(world);
    expect(goblins).toHaveLength(10);
    for (const g of goblins) {
      expect(g).toMatchObject({ name: "Goblin", isNpc: true, health: 50, maxHealth: 50, element: "aarde" });
    }
    expect(new Set(goblins.map((g) => g.id)).size).toBe(10);
  });

  it("spawnt NPC's binnen de wereld en nooit binnen 200 van het midden", () => {
    const world = new World();
    world.spawnNpcs([{ ...NPC_TYPES[0], spawnCount: 500 }]);
    for (const g of npcs(world)) {
      expect(Math.hypot(g.x - CENTER, g.y - CENTER)).toBeGreaterThan(NPC_SPAWN_MIN_DISTANCE_FROM_CENTER);
      expect(g.x).toBeGreaterThanOrEqual(BALL_RADIUS);
      expect(g.x).toBeLessThanOrEqual(WORLD_SIZE - BALL_RADIUS);
      expect(g.y).toBeGreaterThanOrEqual(BALL_RADIUS);
      expect(g.y).toBeLessThanOrEqual(WORLD_SIZE - BALL_RADIUS);
    }
  });

  it("probeert opnieuw als de plek te dicht bij het midden is", () => {
    // Eerst het exacte midden (afgekeurd), dan de hoek linksboven.
    const world = new World(fixedRandom(0.5, 0.5, 0, 0));
    world.spawnNpcs([{ ...NPC_TYPES[0], spawnCount: 1 }]);
    expect(npcs(world)[0]).toMatchObject({ x: BALL_RADIUS, y: BALL_RADIUS });
  });

  it("NPC's bewegen niet uit zichzelf", () => {
    const world = new World();
    world.spawnNpcs();
    const before = npcs(world);
    world.tick(1000);
    expect(npcs(world)).toEqual(before);
  });
});

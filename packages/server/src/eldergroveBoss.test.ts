import { describe, it, expect } from "vitest";
import {
  ANCIENT_BRANCH, ANCIENT_ELEMENT_MS, ANCIENT_ENT, ANCIENT_TREE, ANCIENT_WAKE_MS, BALL_RADIUS, ELDERGROVE_ANCIENT, ELEMENTS, ELEMENT_ADVANTAGES, FIRE_PHASE, GROVE, GROVE_MARGIN, MAPS, TICK_MS, TILE_SIZE,
  STRONG_DAMAGE_MULTIPLIER, TALISMAN_DROPS, allStyles, blockedForPlayers, weakSpotCircle, emptyInventory, killCounter, perElement, xpForLevel, inGrove, terrainAt, zoneAt, type CombatStyle, type Element,
} from "@prymoris/shared";
import { setStyleXp, updatePlayerStats, type Ball } from "./ball";
import { BRANCH_COUNT, BRANCH_HEALTH, BULLET_DAMAGE, ELEMENT_GRACE_MS, HELPER_MS, MAX_HELPERS_PER_PLAYER, PHASE_HEALTH, RETURN_MS, SHAKE_DAMAGE, WALK_RADIUS, branchPlace, turnTowards } from "./eldergroveBoss";
import { entPlaces } from "./eldergroveEnts";
import { World } from "./world";

/** How far the arena goes to the east from the middle, over the path. */
const EAST = (() => {
  let away = GROVE.radius;
  while (inGrove({ x: GROVE.x + away + 1, y: GROVE.y })) away++;
  return away;
})();

/** Random numbers that are the same every time. */
function seeded(seed = 1) {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

/** Full health. */
function heal(p: Ball): Ball {
  p.health = p.maxHealth;
  return p;
}

function setup(random: () => number = seeded()) {
  const world = new World(random, MAPS.town, "town");
  world.spawnQuestNpcs();
  const ball = (id: string) => (world as unknown as { balls: Map<string, Ball> }).balls.get(id)!;
  const named = (name: string) => world.snapshot().filter((b) => b.name === name);
  const run = (ms: number, each: () => void = () => {}) => {
    for (let t = 0; t < ms; t += TICK_MS) {
      each();
      world.tick(TICK_MS);
    }
  };
  /** A player that does not die, at a place seen from the middle of the grove. */
  const join = (id: string, dx: number, dy = 0, style: CombatStyle = "ranged") => {
    world.addPlayer(id, `P${id}`);
    for (const e of ELEMENTS) world.unlockSpell(id, e);
    world.setStyle(id, style);
    setStyleXp(ball(id), allStyles(perElement(xpForLevel(99))));
    updatePlayerStats(ball(id));
    Object.assign(ball(id), { x: GROVE.x + dx, y: GROVE.y + dy });
    return heal(ball(id));
  };
  const boss = () => named(ELDERGROVE_ANCIENT)[0];
  const wake = () => {
    for (const ent of named(ANCIENT_ENT)) world.damage(ent.id, 1e6);
    run(ANCIENT_WAKE_MS);
  };
  const strong = () => ELEMENTS.find((e) => ELEMENT_ADVANTAGES[e].strong === boss().element)!;
  const events = (id: string) => world.ownState(id)!.events.flatMap((e) => ("text" in e ? [e.text] : []));
  return { world, ball, named, run, join, boss, wake, strong, events };
}

/** The fight in a phase, with a player in the grove that cannot die (it gets its health back every tick). */
function inPhase(phase: number, random?: () => number) {
  const s = setup(random);
  s.wake();
  const p = s.join("a", 420);
  const alive = () => void heal(p);
  s.run(TICK_MS);
  if (phase > 0) s.world.damage(s.boss().id, 1e6);
  s.run(2 * TICK_MS, alive);
  if (phase > 1) {
    for (const b of s.named(ANCIENT_BRANCH)) s.world.damage(b.id, 1e6);
    s.run(TICK_MS, alive);
  }
  return { ...s, p, alive };
}

describe("the grove", () => {
  it("is open everywhere, up to where the tree walks", () => {
    for (let y = -43; y <= 43; y++) {
      for (let x = -43; x <= 43; x++) {
        if (Math.hypot(x, y) > 42.5) continue;
        expect([x, y, blockedForPlayers(terrainAt(MAPS.town, 270 + x, 830 + y)!)]).toEqual([x, y, false]);
      }
    }
  });
});

describe("the arena", () => {
  it("is all light grass of the grove and a bit more, but not much more", () => {
    // Nothing else around the grove is light grass, so every light tile here is part of it.
    const light: { x: number; y: number }[] = [];
    for (let y = 740; y <= 920; y++) for (let x = 180; x <= 360; x++) if (terrainAt(MAPS.town, x, y) === "lightGrass") light.push({ x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE });
    expect(light.length).toBeGreaterThan(5000);
    const directions = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
    const from = (at: { x: number; y: number }, away: number) => directions.map((a) => ({ x: at.x + Math.cos(a) * away, y: at.y + Math.sin(a) * away }));
    for (const at of light) if (!from(at, GROVE_MARGIN).every(inGrove)) expect(at).toBe("at least the margin inside the arena");
    for (let y = 7400; y <= 9200; y += 20) {
      for (let x = 1800; x <= 3600; x += 20) {
        if (Math.hypot(x - GROVE.x, y - GROVE.y) <= GROVE.radius || !inGrove({ x, y })) continue;
        const near = light.some((l) => Math.hypot(l.x - x, l.y - y) <= GROVE_MARGIN + TILE_SIZE);
        if (!near) expect({ x, y }).toBe("near the light grass");
      }
    }
  });
});

describe("the Ancient Ents", () => {
  it("are three, on random places in Eldergrove away from the main path, each other and the grove", () => {
    expect(entPlaces(MAPS.town).length).toBeGreaterThan(500);
    const places = [1, 2, 3].map((seed) => setup(seeded(seed * 7919)).named(ANCIENT_ENT).map(({ x, y }) => ({ x, y })));
    expect(places[0]).not.toEqual(places[1]);
    for (const ents of places) {
      expect(ents).toHaveLength(3);
      for (const e of ents) {
        expect(zoneAt("town", e.x, e.y)!.name).toBe("Eldergrove");
        for (const o of ents) if (o !== e) expect(Math.hypot(o.x - e.x, o.y - e.y)).toBeGreaterThanOrEqual(1000);
        for (let dy = -20; dy <= 20; dy++) for (let dx = -20; dx <= 20; dx++) {
          if (Math.hypot(dx, dy) <= 20) expect(terrainAt(MAPS.town, Math.floor(e.x / TILE_SIZE) + dx, Math.floor(e.y / TILE_SIZE) + dy)).not.toBe("ground");
        }
      }
    }
  });

  it("do not respawn; 10 seconds after the last one the tree wakes up", () => {
    const { world, named, run, join, boss, events } = setup();
    join("a", 500);
    const [first, ...others] = named(ANCIENT_ENT);
    expect(named(ANCIENT_TREE)).toHaveLength(1);
    world.damage(first.id, 1e6);
    run(60_000);
    expect(named(ANCIENT_ENT)).toHaveLength(2);
    expect(events("a").join()).toContain("2 more keep");
    for (const e of others) world.damage(e.id, 1e6);
    run(ANCIENT_WAKE_MS - TICK_MS);
    expect(boss()).toBeUndefined();
    run(TICK_MS);
    expect(named(ANCIENT_TREE)).toHaveLength(0);
    expect(boss()).toMatchObject({ totalLevel: 153, phase: 0, health: PHASE_HEALTH[0] });
  });
});

describe("the first phase", () => {
  it("walks around, not in a circle, and stays 100 units from the trees", () => {
    const { boss, run, alive } = inPhase(0);
    const seen: { x: number; y: number }[] = [];
    run(60_000, () => {
      alive();
      seen.push(boss());
    });
    const away = seen.map((b) => Math.hypot(b.x - GROVE.x, b.y - GROVE.y));
    expect(Math.max(...away)).toBeLessThanOrEqual(WALK_RADIUS + 0.001);
    expect(Math.max(...away) - Math.min(...away)).toBeGreaterThan(150);
    // 150 units per second.
    expect(Math.hypot(seen[11].x - seen[10].x, seen[11].y - seen[10].y)).toBeCloseTo((150 * TICK_MS) / 1000, 1);
  });

  it("is hurt only by ranged, only with the element that is strong against its own, and only from inside the grove", () => {
    const dealt = (style: CombatStyle, element: (own: Element) => Element, dx = 230) => {
      const { world, ball, join, boss, run, wake } = setup();
      wake();
      const p = join("a", 0, 0, style);
      join("b", 0, 425); // somebody is always in the grove
      const alive = () => ["a", "b"].forEach((id) => heal(ball(id)));
      run(ANCIENT_ELEMENT_MS, alive);
      // Until just after its element changed.
      const before = boss().element;
      while (boss().element === before) run(TICK_MS, alive);
      run(ELEMENT_GRACE_MS + TICK_MS, alive);
      const start = boss().health;
      world.setElement("a", element(boss().element));
      run(1500, () => {
        alive();
        const b = boss();
        Object.assign(p, dx > 300 ? { x: GROVE.x + EAST + 5, y: GROVE.y } : { x: b.x + dx, y: b.y });
        if (dx > 300) Object.assign(ball(b.id), { x: GROVE.x + WALK_RADIUS, y: GROVE.y });
        world.aim("a", b);
      });
      return start - boss().health;
    };
    const strong = (own: Element) => ELEMENTS.find((e) => ELEMENT_ADVANTAGES[e].strong === own)!;
    const good = (own: Element) => ELEMENTS.find((e) => ELEMENT_ADVANTAGES[e].good.includes(own))!;
    expect(dealt("ranged", strong)).toBeGreaterThan(0);
    expect(dealt("ranged", good)).toBe(0);
    expect(dealt("ranged", (own) => own)).toBe(0);
    expect(dealt("magic", strong)).toBe(0);
    expect(dealt("ranged", strong, 400)).toBe(0); // from outside
  });

  it("changes its element every 7 seconds", () => {
    const { boss, run, alive } = inPhase(0);
    const changes: number[] = [];
    let last = boss().element;
    let ms = 0;
    run(4 * ANCIENT_ELEMENT_MS, () => {
      alive();
      if (boss().element !== last) changes.push(ms);
      last = boss().element;
      ms += TICK_MS;
    });
    expect(changes).toHaveLength(4);
    expect(changes[2] - changes[1]).toBe(7000);
  });

  it("shakes the ground every second: 1000 damage within 200 units, in the second phase 100", () => {
    const hits = (phase: number, distance: number) => {
      const { p, boss, run } = inPhase(phase);
      let count = 0;
      run(3000, () => {
        if (p.health <= p.maxHealth - SHAKE_DAMAGE) count++;
        heal(p);
        const b = boss();
        // Towards the middle, so it stays in the grove.
        const to = Math.atan2(GROVE.y - b.y, GROVE.x - b.x);
        Object.assign(p, { x: b.x + Math.cos(to) * distance, y: b.y + Math.sin(to) * distance });
      });
      return count;
    };
    expect(hits(0, 185)).toBeGreaterThanOrEqual(2);
    expect(hits(0, 215)).toBe(0);
    expect(hits(1, 90)).toBeGreaterThanOrEqual(2);
    expect(hits(1, 115)).toBe(0);
    expect(hits(2, 90)).toBe(0);
  });
});

describe("the second phase", () => {
  it("has five branches that must all break; the trunk cannot be hurt", () => {
    const { world, named, boss, run, alive } = inPhase(1);
    expect(named(ANCIENT_BRANCH)).toHaveLength(BRANCH_COUNT);
    expect(boss()).toMatchObject({ phase: 1, health: BRANCH_COUNT * BRANCH_HEALTH });
    world.damage(boss().id, 1e6);
    world.damage(named(ANCIENT_BRANCH)[0].id, 1e6);
    run(TICK_MS, alive);
    expect(boss()).toMatchObject({ phase: 1, health: (BRANCH_COUNT - 1) * BRANCH_HEALTH });
    for (const b of named(ANCIENT_BRANCH)) world.damage(b.id, 1e6);
    run(TICK_MS, alive);
    expect(boss()).toMatchObject({ phase: 2, health: PHASE_HEALTH[2] });
  });

  it("the branches are hurt by magic of the right element", () => {
    const { world, p, named, run, strong } = inPhase(1);
    const total = () => named(ANCIENT_BRANCH).reduce((sum, b) => sum + b.health, 0);
    const shoot = (style: CombatStyle) => {
      const before = total();
      world.setStyle("a", style);
      run(9000, () => {
        heal(p);
        world.setElement("a", strong());
        const b = named(ANCIENT_BRANCH)[0];
        const to = Math.atan2(GROVE.y - b.y, GROVE.x - b.x);
        Object.assign(p, { x: b.x + Math.cos(to) * 40, y: b.y + Math.sin(to) * 40 });
        world.aim("a", b);
      });
      return before - total();
    };
    expect(shoot("ranged")).toBe(0);
    expect(shoot("magic")).toBeGreaterThan(0);
  });

  it("the branches swing fast, outside the trunk", () => {
    let fastest = 0;
    for (let i = 0; i < BRANCH_COUNT; i++) {
      for (let s = 0; s < 20; s += 0.05) {
        const a = branchPlace({ x: 0, y: 0 }, i, s);
        const b = branchPlace({ x: 0, y: 0 }, i, s + 0.05);
        expect(Math.hypot(a.x, a.y)).toBeGreaterThan(95);
        fastest = Math.max(fastest, Math.hypot(b.x - a.x, b.y - a.y) / 0.05);
      }
    }
    expect(fastest).toBeGreaterThan(200);
    expect(fastest).toBeLessThan(450);
  });
});

describe("the third phase", () => {
  it("stands still, and is hurt only by melee at its weak spot", () => {
    const hurt = (style: CombatStyle, offset: number) => {
      const { world, p, boss, run, strong } = inPhase(2);
      world.setStyle("a", style);
      const { x, y, health } = boss();
      run(6000, () => {
        heal(p);
        world.setElement("a", strong());
        const b = boss();
        const angle = b.weakSpot! + offset;
        const away = b.radius + BALL_RADIUS;
        Object.assign(p, { x: b.x + Math.cos(angle) * away, y: b.y + Math.sin(angle) * away });
        world.aim("a", b);
      });
      expect(boss()).toMatchObject({ x, y, phase: FIRE_PHASE });
      return health - boss().health;
    };
    expect(hurt("melee", 0)).toBeGreaterThan(0);
    expect(hurt("melee", 1)).toBe(0);
    expect(hurt("ranged", 0)).toBe(0);
  });

  it("a swing hurts it 3 times as much, from wherever it touches the weak spot, and not when it misses the spot", () => {
    /** The damage of one swing from `away` units off the edge, `aside` radians from the weak spot, aimed at the spot or away from it. */
    const swing = (away: number, aside: number, aimAtSpot: boolean) => {
      const { world, p, boss, strong } = inPhase(2);
      world.setStyle("a", "melee");
      world.setElement("a", strong());
      const b = boss();
      const angle = b.weakSpot! + aside;
      Object.assign(p, { x: b.x + Math.cos(angle) * (b.radius + away), y: b.y + Math.sin(angle) * (b.radius + away) });
      const spot = weakSpotCircle(b, b.weakSpot!);
      world.aim("a", aimAtSpot ? spot : { x: b.x + Math.cos(angle + 0.6) * b.radius, y: b.y + Math.sin(angle + 0.6) * b.radius });
      world.tick(TICK_MS);
      return (b.health - boss().health) / p.attack;
    };
    expect(swing(BALL_RADIUS, 0, true)).toBeCloseTo(STRONG_DAMAGE_MULTIPLIER * 3);
    expect(swing(BALL_RADIUS, 0.5, true)).toBeCloseTo(STRONG_DAMAGE_MULTIPLIER * 3); // beside the spot, 40 units away
    expect(swing(BALL_RADIUS, 0.5, false)).toBe(0);
    expect(swing(60, 0, true)).toBe(0); // out of reach
  });

  it("shoots a bullet at every player every second; they follow, hit for 400, and end at the trees", () => {
    const { world, p, run, join, ball } = inPhase(2);
    join("b", 0, 420);
    world.takeProjectileEvents();
    let hits = 0;
    let most = 0;
    let shots = 0;
    run(60_000, () => {
      for (const id of ["a", "b"]) {
        const lost = ball(id).maxHealth - ball(id).health;
        if (id === "a" && lost > 0) hits += Math.floor(lost / BULLET_DAMAGE);
        heal(ball(id));
      }
      p.x = GROVE.x + 300;
      p.y = GROVE.y;
      const events = world.takeProjectileEvents();
      shots += events.projectiles.filter((s) => s.style === "magic").length;
      const time = world.time;
      most = Math.max(most, events.projectiles.filter((s) => s.firedAt >= time - 100).length);
    });
    expect(hits).toBeGreaterThan(50); // who stands still is hit by nearly all
    expect(shots).toBeGreaterThan(120);
    expect(most).toBeLessThan(40); // they do not pile up
  });

  it("the bullets cannot make sharp turns", () => {
    expect(turnTowards(0, Math.PI / 2, 0.1)).toBeCloseTo(0.1);
    expect(turnTowards(3, -3, 0.5)).toBeCloseTo(3 + (2 * Math.PI - 6));
  });
});

describe("the creatures that help", () => {
  it("come one per player, faster in every phase, and never leave the grove", () => {
    const { world, run, join, alive, p, ball } = inPhase(0);
    join("b", 0, 420);
    const helpers = () => world.snapshot().filter((b) => b.isNpc && ["Goblin", "Crow", "Crab", "Frog"].includes(b.name) && inGrove(b));
    run(HELPER_MS[0] - 200, () => { alive(); heal(ball("b")); });
    expect(helpers()).toHaveLength(0);
    run(400, () => { alive(); heal(ball("b")); });
    expect(helpers()).toHaveLength(2);
    const ids = new Set(helpers().map((b) => b.id));
    run(MAX_HELPERS_PER_PLAYER * HELPER_MS[0], () => {
      alive();
      heal(ball("b"));
      p.x = GROVE.x + EAST - 5; // at the edge
    });
    for (const b of world.snapshot()) if (ids.has(b.id)) expect(inGrove(b)).toBe(true);
    expect(helpers().length).toBe(MAX_HELPERS_PER_PLAYER * 2);
  });

  it("cannot be shot from outside the grove", () => {
    const { world, run, join, alive, ball } = inPhase(0);
    run(HELPER_MS[0] + 200, alive);
    const helper = world.snapshot().find((b) => b.isNpc && b.name !== ELDERGROVE_ANCIENT && inGrove(b))!;
    const place = { x: GROVE.x + EAST - 20, y: GROVE.y }; // on the path to the east
    const out = join("b", EAST + 5);
    const shoot = (x: number) => {
      const before = ball(helper.id).health;
      run(1000, () => {
        alive();
        heal(out);
        Object.assign(out, { x, y: GROVE.y });
        Object.assign(ball(helper.id), place);
        world.aim("b", place);
      });
      return before - ball(helper.id).health;
    };
    expect(shoot(GROVE.x + EAST + 5)).toBe(0);
    expect(shoot(GROVE.x + EAST - 80)).toBeGreaterThan(0);
  });
});

describe("the end of the fight", () => {
  it("goes on for who stands just outside the light grass", () => {
    const { p, boss, run, alive } = inPhase(1);
    run(1000, () => {
      alive();
      Object.assign(p, { x: GROVE.x + GROVE.radius + 40, y: GROVE.y });
    });
    expect(boss().phase).toBe(1);
    expect(boss().evading).toBeUndefined();
  });

  it("nobody left: it goes back to the middle, immune, and begins again from the first phase, awake", () => {
    const { world, named, p, boss, run } = inPhase(1);
    p.x = GROVE.x + EAST + 20;
    run(TICK_MS);
    expect(boss()).toMatchObject({ phase: 0, health: PHASE_HEALTH[0], evading: true });
    expect(named(ANCIENT_BRANCH)).toHaveLength(0);
    world.damage(boss().id, 1000);
    expect(boss().health).toBe(PHASE_HEALTH[0]);
    run(5000);
    expect(boss()).toMatchObject({ x: GROVE.x, y: GROVE.y });
    expect(boss().evading).toBeUndefined();
    run(RETURN_MS + 1000);
    expect(named(ANCIENT_ENT)).toHaveLength(0);
    expect(boss()).toBeDefined();
  });

  it("starts over when the last player dies", () => {
    const { world, boss, run } = inPhase(2);
    world.damage("a", 1e9);
    run(TICK_MS);
    expect(boss()).toMatchObject({ phase: 0, evading: true });
  });

  it("defeated: it counts as a kill, and after 5 minutes the tree and three new ents are there", () => {
    const { world, ball, named, boss, run } = inPhase(2);
    ball(boss().id).foughtBy = new Set(["a"]);
    world.damage(boss().id, 1e6);
    run(TICK_MS);
    expect(boss()).toBeUndefined();
    expect(world.progress("a")!.counts).toMatchObject({ [killCounter(ELDERGROVE_ANCIENT)]: 1 });
    expect(world.snapshot().filter((b) => b.isNpc && !b.friendly)).toEqual([]);
    run(RETURN_MS - 1000);
    expect(named(ANCIENT_ENT)).toHaveLength(0);
    run(2000);
    expect([named(ANCIENT_ENT).length, named(ANCIENT_TREE).length]).toEqual([3, 1]);
  });

  it("leaves at most one Nature Talisman, 1 in 5 times, for one of who fought it", () => {
    expect(TALISMAN_DROPS.natureTalisman.chance).toBe(1 / 5);
    const won = (roll: number) => {
      let fixed: number | null = null;
      const random = seeded();
      const { world, ball, boss, join } = inPhase(2, () => fixed ?? random());
      join("b", 0, 420);
      for (const id of ["a", "b"]) ball(id).inventory = emptyInventory();
      ball(boss().id).foughtBy = new Set(["a", "b"]);
      fixed = roll;
      world.damage(boss().id, 1e6);
      return ["a", "b"].flatMap((id) => ball(id).inventory!.filter((i) => i === "natureTalisman")).length;
    };
    expect(won(0.19)).toBe(1);
    expect(won(0.21)).toBe(0);
  });
});


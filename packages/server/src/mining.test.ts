import { describe, it, expect } from "vitest";
import { BALL_RADIUS, JOBS, MINING, crackAngle, tileCenter, xpForLevel, type CrackSide, type MoveInput } from "@wowrs/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { angleDifference, hitsCrack } from "./mining";
import { JobSystems } from "./jobGames";

const NO_KEYS: MoveInput = { up: false, down: false, left: false, right: false };

describe("the crack of an ore rock", () => {
  it("sides: north is up, east is right", () => {
    expect(crackAngle(0)).toBeCloseTo(-Math.PI / 2);
    expect(crackAngle(1)).toBeCloseTo(0);
    expect(crackAngle(2)).toBeCloseTo(Math.PI / 2);
    expect(crackAngle(3)).toBeCloseTo(Math.PI);
  });

  it("a contact within 45 degrees of the crack is a hit", () => {
    expect(hitsCrack(0, 1)).toBe(true);
    expect(hitsCrack(Math.PI / 4 - 0.01, 1)).toBe(true);
    expect(hitsCrack(Math.PI / 4 + 0.05, 1)).toBe(false);
    expect(hitsCrack(-Math.PI + 0.1, 3)).toBe(true);
    expect(angleDifference(3.1, -3.1)).toBeCloseTo(2 * Math.PI - 6.2);
  });
});

describe("mining as a job", () => {
  // An ore rock ("*") with room around it.
  const MAP = mapFromRows(["gggggggggg", "gggggggggg", "gPggg*gggg", "gggggggggg", "gggggggggg"]);
  const rock = { x: tileCenter(5), y: tileCenter(2) };
  const R = 16;

  /** Random 0: every crack starts north; after a hit it moves to the first other side. */
  function setup(random = () => 0) {
    const systems = new JobSystems(MAP, random);
    const p = testPlayer("a", 0, 0, "earth");
    p.styleXp!.melee.earth = xpForLevel(6);
    p.coins = 0;
    return { systems, p };
  }

  /** Puts the player just away from the rock on a side, then against it, moving towards it. */
  function bump(systems: JobSystems, p: ReturnType<typeof testPlayer>, side: CrackSide) {
    const a = crackAngle(side);
    p.x = rock.x + Math.cos(a) * (R + BALL_RADIUS + 20);
    p.y = rock.y + Math.sin(a) * (R + BALL_RADIUS + 20);
    systems.moved(p, NO_KEYS);
    p.x = rock.x + Math.cos(a) * (R + BALL_RADIUS);
    p.y = rock.y + Math.sin(a) * (R + BALL_RADIUS);
    const input = { up: side === 2, down: side === 0, left: side === 1, right: side === 3 };
    systems.moved(p, input);
  }

  const crack = (systems: JobSystems) => systems.state().rocks[0].crack;

  it("running into the rock starts mining; 3 hits on the crack mine the ore", () => {
    const { systems, p } = setup();
    expect(crack(systems)).toBe(0);
    bump(systems, p, 0);
    expect(systems.jobs.view("a")).toMatchObject({ job: "mining", hits: 1 });
    expect(crack(systems)).toBe(1); // moved to another side
    bump(systems, p, 1);
    bump(systems, p, 2); // the crack is on side 0 now: no hit
    expect(systems.jobs.view("a")).toMatchObject({ hits: 2 });
    bump(systems, p, 0);
    expect(p.inventory).toContain("copperOre");
    expect(p.coins).toBe(0); // coins come when it is handed in
    expect(crack(systems)).toBeNull();
    // Empty for 20 seconds: bumping does nothing.
    bump(systems, p, 0);
    expect(systems.jobs.isWorking("a")).toBe(false);
    systems.tick(new Map(), MINING.emptyMs);
    expect(crack(systems)).not.toBeNull();
  });

  it("only a new touch while moving towards the rock counts", () => {
    const { systems, p } = setup();
    bump(systems, p, 0);
    // Keeping on pushing against the rock is not another hit.
    systems.moved(p, { ...NO_KEYS, down: true });
    expect(systems.jobs.view("a")).toMatchObject({ hits: 1 });
    // Sliding into it without moving towards it is not a hit either.
    p.x = rock.x + R + BALL_RADIUS + 20;
    p.y = rock.y;
    systems.moved(p, NO_KEYS);
    p.x = rock.x + R + BALL_RADIUS;
    systems.moved(p, { ...NO_KEYS, up: true });
    expect(systems.jobs.view("a")).toMatchObject({ hits: 1 });
  });

  it("E does not start mining, and the wrong element is told", () => {
    const { systems, p } = setup();
    p.x = rock.x;
    p.y = rock.y - R - BALL_RADIUS;
    systems.jobs.key(p, true);
    expect(systems.jobs.isWorking("a")).toBe(false);
    p.element = "water";
    bump(systems, p, 0);
    expect(systems.jobs.isWorking("a")).toBe(false);
    expect(systems.jobs.takeEvents("a")).toEqual([{ type: "notice", text: "You need Earth to mine. Change your element at the Wizard." }]);
  });
});

import { describe, it, expect } from "vitest";
import { NPC_TYPES, tileCenter } from "@wowrs/shared";
import { createBall } from "./ball";
import { callCrows } from "./crowNest";
import { createNpcBrain } from "./npcBehaviour";
import { mapFromRows, openMap, testNpc, testPlayer } from "./testBalls";
import { World } from "./world";

const CROW = NPC_TYPES.find((t) => t.name === "Crow")!;
const map = openMap(200);
const NEST = { x: 1000, y: 1000 };

function crow(id: string, x: number, y: number) {
  const c = createBall(id, CROW.name, x, y, CROW.element, true, CROW.stats);
  c.brain = createNpcBrain(CROW, x, y, map);
  return c;
}

describe("callCrows", () => {
  it("gives every crow within 700 of the nest aggro on a player within 200 of it", () => {
    const near = crow("near", NEST.x + 650, NEST.y);
    const far = crow("far", NEST.x + 750, NEST.y);
    const player = testPlayer("p", NEST.x + 190, NEST.y);
    callCrows([NEST], [near, far], [player]);
    expect(near.brain).toMatchObject({ mode: "chasing", targetId: "p" });
    expect(far.brain).toMatchObject({ mode: "home", targetId: null });
  });

  it("does nothing while nobody is within 200 of the nest", () => {
    const c = crow("c", NEST.x + 100, NEST.y);
    callCrows([NEST], [c], [testPlayer("p", NEST.x + 210, NEST.y)]);
    expect(c.brain!.mode).toBe("home");
  });

  it("calls them on the player nearest to the nest, but a chasing crow keeps its target", () => {
    const idle = crow("idle", NEST.x, NEST.y + 300);
    const busy = crow("busy", NEST.x, NEST.y - 300);
    busy.brain!.mode = "chasing";
    busy.brain!.targetId = "other";
    const a = testPlayer("a", NEST.x + 150, NEST.y);
    const b = testPlayer("b", NEST.x + 50, NEST.y);
    callCrows([NEST], [idle, busy], [a, b]);
    expect(idle.brain!.targetId).toBe("b");
    expect(busy.brain!.targetId).toBe("other");
  });

  it("only calls NPCs that answer nests (crows)", () => {
    const goblin = testNpc("g", NEST.x + 100, NEST.y, map);
    callCrows([NEST], [goblin], [testPlayer("p", NEST.x, NEST.y + 150)]);
    expect(goblin.brain!.mode).toBe("home");
  });
});

describe("World with a crow nest", () => {
  it("sends a crow from 600 units away after a player standing near the nest", () => {
    // Open stone with the nest 15 tiles left of the player spawn and a crow 60 tiles right of the nest.
    const rows = Array.from({ length: 30 }, (_, y) => {
      const row = Array(100).fill("s");
      if (y === 15) {
        row[20] = "Q";
        row[35] = "P";
        row[80] = "C";
      }
      return row.join("");
    });
    const world = new World(() => 0, mapFromRows(rows));
    world.addPlayer("a", "Alice"); // 150 units from the nest
    world.spawnNpcs();
    const crowId = world.snapshot().find((b) => b.name === "Crow")!.id;
    const x0 = world.snapshot().find((b) => b.id === crowId)!.x;
    expect(x0).toBe(tileCenter(80));
    world.tick(1000);
    const x1 = world.snapshot().find((b) => b.id === crowId)!.x;
    expect(x1).toBeCloseTo(x0 - CROW.speed); // flying towards the player at full speed
  });
});

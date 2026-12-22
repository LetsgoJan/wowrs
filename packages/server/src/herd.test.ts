import { holdKeys } from "./testKeys";
import { describe, it, expect } from "vitest";
import { NPC_TYPES, tileCenter } from "@wowrs/shared";
import { createBall } from "./ball";
import { callHerd } from "./herd";
import { createNpcBrain } from "./npcBehaviour";
import { openMap, testNpc } from "./testBalls";
import { World } from "./world";

const MAMMOTH = NPC_TYPES.find((t) => t.name === "Mammoth")!;
const map = openMap(200);

function mammoth(id: string, x: number, y: number) {
  const m = createBall(id, MAMMOTH.name, x, y, MAMMOTH.element, true, MAMMOTH.stats);
  m.brain = createNpcBrain(MAMMOTH, x, y, map);
  return m;
}

function chase(npc: ReturnType<typeof mammoth>, targetId: string) {
  npc.brain!.mode = "chasing";
  npc.brain!.targetId = targetId;
}

describe("callHerd", () => {
  it("gives every Mammoth within 400 units of the caller aggro on its target", () => {
    const caller = mammoth("m1", 500, 500);
    chase(caller, "p");
    const near = mammoth("m2", 500 + 400, 500);
    const far = mammoth("m3", 500 - 401, 500);
    callHerd([caller], [caller, near, far]);
    expect([near.brain!.mode, near.brain!.targetId]).toEqual(["chasing", "p"]);
    expect(far.brain!.mode).toBe("home");
  });

  it("does not call Mammoths that already chase someone, or other NPC types", () => {
    const caller = mammoth("m1", 500, 500);
    chase(caller, "p");
    const busy = mammoth("m2", 600, 500);
    chase(busy, "q");
    const goblin = testNpc("g", 550, 500, map);
    callHerd([caller], [caller, busy, goblin]);
    expect(busy.brain!.targetId).toBe("q");
    expect(goblin.brain!.mode).toBe("home");
  });

  it("does nothing for callers without a herd", () => {
    const goblin = testNpc("g", 500, 500, map);
    chase(goblin as ReturnType<typeof mammoth>, "p");
    const m = mammoth("m", 550, 500);
    callHerd([goblin], [goblin, m]);
    expect(m.brain!.mode).toBe("home");
  });
});

describe("World: Mammoth herd", () => {
  const CENTER = tileCenter(100);

  function world() {
    const w = new World(() => 0, map);
    w.addPlayer("a", "Alice");
    return w;
  }
  const isChasing = (w: World, id: string, startX: number) => w.snapshot().find((b) => b.id === id)!.x !== startX;

  it("a Mammoth only gets aggro within 30 units, then calls the herd around it, but not further", () => {
    const w = world();
    const first = w.spawnNpcAt(MAMMOTH, CENTER + 31, CENTER);
    const herd = w.spawnNpcAt(MAMMOTH, CENTER + 31 + 390, CENTER);
    const chained = w.spawnNpcAt(MAMMOTH, CENTER + 31 + 390 + 390, CENTER); // only near the called one
    w.tick(500);
    expect(isChasing(w, first, CENTER + 31)).toBe(false); // 31 units away: no aggro
    w.spawnNpcAt(MAMMOTH, CENTER - 5000, CENTER); // unrelated, far away
    // The player steps to within 30 units.
    holdKeys(w, "a", { right: true, left: false, up: false, down: false });
    w.tick(150); // a few units, gliding a few more after releasing
    holdKeys(w, "a", { right: false, left: false, up: false, down: false });
    w.tick(500);
    expect(isChasing(w, herd, CENTER + 31 + 390)).toBe(true);
    expect(isChasing(w, chained, CENTER + 31 + 390 + 390)).toBe(false);
  });

  it("a Mammoth that is shot from outside its aggro range calls the herd around it, but not further", () => {
    const w = world();
    w.setStyle("a", "ranged");
    const first = w.spawnNpcAt(MAMMOTH, CENTER + 200, CENTER);
    const herd = w.spawnNpcAt(MAMMOTH, CENTER + 400, CENTER);
    const outside = w.spawnNpcAt(MAMMOTH, CENTER - 210, CENTER); // 410 from the first, 610 from the called one
    w.tick(500);
    expect(isChasing(w, first, CENTER + 200)).toBe(false); // too far away to notice the player
    w.aim("a", { x: CENTER + 200, y: CENTER });
    for (let i = 0; i < 20; i++) w.tick(50);
    expect(isChasing(w, first, CENTER + 200)).toBe(true);
    expect(isChasing(w, herd, CENTER + 400)).toBe(true);
    expect(isChasing(w, outside, CENTER - 210)).toBe(false);
  });
});

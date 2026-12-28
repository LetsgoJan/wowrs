import { describe, it, expect } from "vitest";
import { BALL_RADIUS, FISHING, LANDMARKS, TOWN_MAP, mapScenery, sceneryShape, TOWN_NAME, placeNameAt, tileCenter, xpForLevel } from "@prymoris/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { BUBBLE_SPOT_RADIUS, bubbleClearance, FishingGame, FishingWaters, fishingWaters } from "./fishing";
import { JobSystems } from "./jobGames";

// A pier ("=") into the water ("w"): rows 2 to 4 are pier from x = 3; ground on the left with the spawn.
const MAP = mapFromRows(["gggwwwwwww", "gggwwwwwww", "ggg=======", "gPg=======", "ggg=======", "gggwwwwwww", "gggwwwwwww", "gggwwwwwww"]);

describe("fishing waters", () => {
  it("are the water tiles within 40 units of the pier and within cast range of a place to stand on it", () => {
    const waters = fishingWaters(MAP);
    // The pier is rows 2 to 4 (y 20 to 50): the center of row 7 (y 75) is 25 units away, but a ball only fits
    // in the middle row (y 35), 40 units from it: all rows count.
    const rows = new Set(waters.map((w) => (w.y - 5) / 10));
    expect(rows).toEqual(new Set([0, 1, 5, 6, 7]));
    // Water tiles only: none on the ground.
    expect(waters.every((w) => w.x > tileCenter(2))).toBe(true);
  });

  describe("on the map of the town", () => {
    const waters = fishingWaters(TOWN_MAP);
    const lighthouse = LANDMARKS.find((l) => l.type === "lighthouse")!;

    it("are along the whole pier of the town, also its far end in Eldergrove, and not by other piers or bridges", () => {
      expect(waters.length).toBeGreaterThan(180);
      expect(waters.every((w) => Math.abs(w.y - 6120) < 170 && w.x > 12900 && w.x < 13700)).toBe(true);
      for (const place of [TOWN_NAME, "Eldergrove"]) expect(waters.filter((w) => placeNameAt("town", w.x, w.y) === place).length, place).toBeGreaterThan(80);
    });

    it("are not on the boats and the bollards along the pier", () => {
      for (const o of mapScenery(TOWN_MAP)) {
        const onIt = waters.filter((w) => sceneryShape(o).some((c) => Math.hypot(w.x - c.x, w.y - c.y) < c.radius + bubbleClearance(o)));
        expect(onIt, `${o.type} at ${o.x}, ${o.y}`).toEqual([]);
      }
    });

    it("are not around the end of the pier, where the lighthouse leaves no room to stand", () => {
      // Nowhere to stand within 30 + 10 units of the lighthouse's center: a bubble spot is within cast range of a place to stand.
      const nearest = Math.min(...waters.map((w) => Math.hypot(w.x - lighthouse.x, w.y - lighthouse.y)));
      expect(nearest).toBeGreaterThan(lighthouse.radius + BALL_RADIUS);
      expect(waters.every((w) => w.x < lighthouse.x + lighthouse.radius)).toBe(true);
    });
  });
});

describe("bubble spots", () => {
  /** A random that walks over the water tiles, so the bubbles find room. */
  const spread = () => {
    let n = 0;
    return () => (n++ * 0.37) % 1;
  };

  it("there are always 4 free ones, right from the start, and each lasts 15 seconds", () => {
    const waters = new FishingWaters(fishingWatersMap(), spread());
    waters.tick(0);
    expect(waters.state()).toHaveLength(FISHING.freeBubbles);
    const first = waters.state().map((b) => b.id);
    waters.tick(FISHING.bubbleMs - 1);
    expect(waters.state().map((b) => b.id)).toEqual(first);
    waters.tick(1);
    // They ran out and 4 new ones appeared right away.
    expect(waters.state()).toHaveLength(FISHING.freeBubbles);
    expect(waters.state().some((b) => first.includes(b.id))).toBe(false);
    for (let i = 0; i < 40; i++) waters.tick(1000);
    expect(waters.state()).toHaveLength(FISHING.freeBubbles);
  });

  it("a bubble somebody fishes on does not count: a new free one appears right away", () => {
    const waters = new FishingWaters(fishingWatersMap(), spread());
    waters.tick(0);
    const [b] = waters.state();
    expect(waters.factory({ job: "fishing", x: b.x, y: b.y, radius: BUBBLE_SPOT_RADIUS }, testPlayer("a", b.x, b.y, "water"))).not.toBeNull();
    waters.tick(0);
    expect(waters.state()).toHaveLength(FISHING.freeBubbles + 1);
  });

  it("not too close to each other: on a small pier there are fewer", () => {
    const waters = new FishingWaters(MAP, () => 0); // always the first water tile
    waters.tick(0);
    expect(waters.state()).toHaveLength(1);
  });
});

/** A long pier with lots of water around it, room for many bubble spots. */
function fishingWatersMap() {
  const water = "w".repeat(40);
  return mapFromRows(["gg" + water, "gg" + water, "gg" + "=".repeat(40), "gP" + "=".repeat(40), "gg" + "=".repeat(40), "gg" + water, "gg" + water]);
}

describe("a cast", () => {
  const ends: string[] = [];
  const cast = (biteAt = 3000) => new FishingGame({ x: 0, y: 0 }, biteAt, (o) => ends.push(o));

  it("catches the fish with E while the bobber dips (and a little after, for the ping)", () => {
    const g = cast();
    expect(g.tick(2900)).toBeNull();
    expect(g.view().dipping).toBe(false);
    expect(g.tick(200)).toBeNull();
    expect(g.view().dipping).toBe(true);
    expect(g.key(true)).toBe("success");
    const late = cast();
    late.tick(3000 + FISHING.dipMs + FISHING.graceMs - 10);
    expect(late.key(true)).toBe("success");
  });

  it("E too early, or no E during the dip: the fish flees", () => {
    const early = cast();
    early.tick(1000);
    expect(early.key(true)).toBe("fail");
    const missed = cast();
    expect(missed.tick(3000 + FISHING.dipMs + FISHING.graceMs + 1)).toBe("fail");
  });

  it("releasing E does nothing", () => {
    expect(cast().key(false)).toBeNull();
  });
});

describe("fishing as a job", () => {
  function setup() {
    // Random 0: one bubble, on the first water tile (the others would be too close to it), the bite after 2 s.
    const systems = new JobSystems(MAP, () => 0);
    systems.tick(new Map(), 3000);
    const [bubble] = systems.state().bubbles;
    const p = testPlayer("a", bubble.x, bubble.y - BUBBLE_SPOT_RADIUS - 10 - 20, "water");
    p.styleXp!.melee.water = xpForLevel(5);
    p.coins = 0;
    return { systems, p, players: new Map([["a", p]]), bubble };
  }

  it("E near a bubble casts; E during the dip catches the fish: XP, the item, and the bubble is gone", () => {
    const { systems, p, players } = setup();
    systems.jobs.key(p, true);
    expect(systems.jobs.view("a")).toMatchObject({ job: "fishing", dipping: false });
    systems.tick(players, 2100);
    expect(systems.jobs.view("a")).toMatchObject({ dipping: true });
    systems.jobs.key(p, true);
    expect(p.inventory).toContain("fish");
    expect(p.coins).toBe(0); // coins come when it is handed in
    expect(systems.state().bubbles).toEqual([]);
  });

  it("a fail also takes the bubble; walking away keeps it", () => {
    const failed = setup();
    failed.systems.jobs.key(failed.p, true);
    failed.systems.jobs.key(failed.p, true); // too early
    expect(failed.systems.state().bubbles).toEqual([]);
    expect(failed.p.coins).toBe(0);

    const away = setup();
    away.systems.jobs.key(away.p, true);
    away.p.y -= 200;
    away.systems.tick(away.players, 50);
    expect(away.systems.jobs.isWorking("a")).toBe(false);
    expect(away.systems.state().bubbles).toHaveLength(1);
  });

  it("only one player fishes on a bubble at a time", () => {
    const { systems, p, bubble } = setup();
    systems.jobs.key(p, true);
    const other = testPlayer("b", bubble.x, bubble.y + BUBBLE_SPOT_RADIUS + 10 + 20, "water");
    other.styleXp!.melee.water = xpForLevel(5);
    systems.jobs.key(other, true);
    expect(systems.jobs.isWorking("b")).toBe(false);
  });

  it("a busy bubble does not run out while someone fishes on it", () => {
    const { systems, p, players } = setup();
    systems.jobs.key(p, true);
    systems.tick(players, 1000);
    expect(systems.state().bubbles).toHaveLength(1);
  });
});

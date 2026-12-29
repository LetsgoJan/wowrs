import { describe, it, expect } from "vitest";
import { ELEMENTS, emptyInventory, type BallState, type JobView, type WorkState } from "@prymoris/shared";
import { BulletSounds, ballSounds, inventorySounds, jobSounds, shopSounds, workSounds } from "./soundEvents";

const LEVELS = { fire: 1, lava: 1, earth: 1, nature: 1, ice: 1, water: 1, air: 1 };

function ball(id: string, changes: Partial<BallState> = {}): BallState {
  return {
    id,
    name: id,
    x: 100,
    y: 50,
    radius: 10,
    element: "fire",
    isNpc: false,
    health: 50,
    maxHealth: 100,
    attack: 10,
    regenPerSecond: 1,
    elementXp: { ...LEVELS },
    elementLevels: { ...LEVELS },
    totalLevel: 7,
    frozen: false,
    friendly: false,
    availableSpells: [],
    inputSeq: 0,
    vx: 0,
    vy: 0,
    speedFactor: 1,
    ...changes,
  } as BallState;
}

const sounds = (events: { sound: string }[]) => events.map((e) => e.sound);

describe("sounds of the balls", () => {
  it("nothing on the first state of a map", () => {
    expect(ballSounds(null, [ball("a")], "a")).toEqual([]);
  });

  it("getting hit, freezing, switching spell and a level up, where the ball is", () => {
    const before = [ball("a"), ball("g", { isNpc: true })];
    const now = [
      ball("a", { health: 40, element: "ice", elementLevels: { ...LEVELS, ice: 2 }, totalLevel: 8 }),
      ball("g", { isNpc: true, health: 30, frozen: true, element: "earth" }),
    ];
    expect(ballSounds(before, now, null)).toEqual([
      { sound: "hit", x: 100, y: 50, source: "a" },
      { sound: "spellIce", x: 100, y: 50, source: "a" },
      { sound: "levelUp", x: 100, y: 50, source: "a" },
      { sound: "hit", x: 100, y: 50, source: "g" },
      { sound: "freeze", x: 100, y: 50, source: "g" },
    ]);
  });

  it("healing makes no sound", () => {
    expect(ballSounds([ball("a")], [ball("a", { health: 60 })], "a")).toEqual([]);
  });

  it("a spell unlocked at an altar or lent by the Wizard is heard by the own player only, without a place", () => {
    const before = [ball("a"), ball("b")];
    const now = [ball("a", { availableSpells: ["fire"] }), ball("b", { availableSpells: ["fire"] })];
    expect(ballSounds(before, now, "a")).toEqual([{ sound: "spellUnlock" }]);
    const wizard = ball("w", { name: "Wizard", isNpc: true, friendly: true });
    expect(ballSounds([...before, wizard], [...now, wizard], "a")).toEqual([{ sound: "spellAvailable" }]);
  });

  it("the sea rises when the Tide Warden comes, and splashes when his shield comes and goes", () => {
    const warden = (changes = {}) => ({ ...ball("w", changes), name: "Tide Warden", isNpc: true });
    const sounds = (before: BallState[], now: BallState[]) => ballSounds(before, now, "a").map((e) => e.sound);
    expect(sounds([], [warden()])).toEqual(["seaRises"]);
    expect(sounds([warden()], [warden()])).toEqual([]);
    expect(sounds([warden()], [warden({ shielded: true })])).toEqual(["splash"]);
    expect(sounds([warden({ shielded: true })], [warden()])).toEqual(["splash"]);
  });

  it("a spell being unlocked at its altar rattles in steps for the own player, and no further when it is stopped", () => {
    const heard = (steps: (number | undefined)[], myId = "a") =>
      steps.slice(1).flatMap((p, i) => {
        const at = (q: number | undefined) => ball("a", q === undefined ? {} : { unlocking: { element: "fire", progress: q } });
        return ballSounds([at(steps[i])], [at(p)], myId).map((e) => e.sound);
      });
    expect(heard([undefined, 0, 0.1, 0.3, 0.55, 0.8, 0.99])).toEqual(["lockRattle1", "lockRattle2", "lockRattle3", "lockRattle4"]);
    expect(heard([undefined, 0.05, 0.2, undefined, undefined])).toEqual(["lockRattle1"]);
    expect(heard([undefined, 0, 0.5], "b")).toEqual([]);
  });

  it("a recall is heard by the own player, in three steps, and no further when it is stopped", () => {
    const heard = (steps: (number | undefined)[], myId = "a") =>
      steps.slice(1).flatMap((recall, i) => ballSounds([ball("a", { recall: steps[i] })], [ball("a", { recall })], myId).map((e) => e.sound));
    expect(heard([undefined, 0, 0.1, 0.32, 0.34, 0.6, 0.7, 0.99, 1])).toEqual(["recall1", "recall2", "recall3"]);
    expect(heard([undefined, 0.01, 0.2, undefined, undefined])).toEqual(["recall1"]);
    expect(heard([0.2, undefined, 0.01])).toEqual(["recall1"]);
    expect(heard([undefined, 0, 0.5, 1], "b")).toEqual([]);
  });

  it("every element has its own sound when switching to it", () => {
    const sounds = ELEMENTS.map((element) => ballSounds([ball("a", { element: element === "fire" ? "ice" : "fire" })], [ball("a", { element })], "a").map((e) => e.sound));
    expect(sounds.every((s) => s.length === 1)).toBe(true);
    expect(new Set(sounds.flat()).size).toBe(ELEMENTS.length);
  });

  it("a recall in the town itself ends with the sound of teleporting; one that was stopped is silent", () => {
    const before = [ball("a", { recall: 0.98 })];
    expect(ballSounds(before, [ball("a", { x: 500 })], "a")).toEqual([{ sound: "teleport" }]);
    expect(ballSounds(before, [ball("a", { x: 101 })], "a")).toEqual([]);
  });

  it("an NPC that disappears was defeated; players and friendly NPCs that leave make no sound", () => {
    const before = [ball("g", { isNpc: true, x: 7, y: 8 }), ball("w", { isNpc: true, friendly: true }), ball("b")];
    expect(ballSounds(before, [], null)).toEqual([{ sound: "npcDefeated", x: 7, y: 8, source: "g" }]);
  });
});

describe("sounds of the world", () => {
  const work = (stumps: { x: number; y: number }[], crack: 0 | null): WorkState => ({ bubbles: [], stumps, rocks: [{ x: 5, y: 6, crack }] });

  it("a tree that falls and a rock that is mined", () => {
    expect(sounds(workSounds(work([], 0), work([{ x: 1, y: 2 }], null)))).toEqual(["treeFall", "rockCrumble"]);
    expect(workSounds(work([{ x: 1, y: 2 }], null), work([{ x: 1, y: 2 }], 0))).toEqual([]);
    expect(workSounds(null, work([{ x: 1, y: 2 }], null))).toEqual([]);
  });
});

describe("sounds of fire bullets", () => {
  it("where a bullet is fired, and where it hits", () => {
    const b = new BulletSounds();
    const shot = { id: 1, x: 0, y: 0, dx: 1, dy: 0, firedAt: 1000 };
    expect(b.receive([shot], [])).toEqual([{ sound: "shot", x: 0, y: 0 }]);
    const [hit] = b.receive([], [{ id: 1, time: 1500 }]);
    expect(hit.sound).toBe("bulletHit");
    expect(hit.x).toBeGreaterThan(0);
    expect(b.receive([], [{ id: 1, time: 1500 }, { id: 9, time: 1500 }])).toEqual([]);
  });
});

describe("sounds of the inventory", () => {
  it("one pop when it gets more of an item, none when items go", () => {
    const before = emptyInventory();
    const now = emptyInventory();
    now[0] = "fish";
    now[1] = "fish";
    expect(inventorySounds(before, now)).toEqual([{ sound: "pop" }]);
    expect(inventorySounds(now, before)).toEqual([]);
    expect(inventorySounds(null, now)).toEqual([]);
  });
});

describe("sounds of the own job", () => {
  const fishing = (dipping: boolean): JobView => ({ job: "fishing", x: 1, y: 1, dipping });

  it("a tick when an attempt starts; a chime when it succeeds, a low tone when it fails or stops", () => {
    expect(sounds(jobSounds(null, fishing(false), false))).toEqual(["jobStart"]);
    expect(sounds(jobSounds(fishing(false), null, true))).toEqual(["success"]);
    expect(sounds(jobSounds(fishing(false), null, false))).toEqual(["fail"]);
    expect(jobSounds(null, null, false)).toEqual([]);
  });

  it("fishing: a splash when the bobber dips", () => {
    expect(sounds(jobSounds(fishing(false), fishing(true), false))).toEqual(["splash"]);
    expect(jobSounds(fishing(true), fishing(true), false)).toEqual([]);
  });

  it("woodcutting and mining: a chop or a clink for every good chop or hit, also the first bump", () => {
    const tree = (chops: number): JobView => ({ job: "woodcutting", x: 1, y: 1, radius: 14, chops, ring: chops, waitMs: 0 });
    expect(sounds(jobSounds(tree(0), tree(1), false))).toEqual(["chop"]);
    expect(jobSounds(tree(1), tree(1), false)).toEqual([]);
    expect(jobSounds(tree(2), tree(0), false)).toEqual([]); // a miss
    const rock = (hits: number): JobView => ({ job: "mining", x: 1, y: 1, radius: 16, hits });
    expect(sounds(jobSounds(null, rock(1), false))).toEqual(["jobStart", "clink"]);
  });

  it("smelting roars while the temperature rises; ice sawing scrapes while sawing on", () => {
    const furnace = (temperature: number): JobView => ({ job: "smelting", x: 1, y: 1, temperature, progress: 0 });
    expect(sounds(jobSounds(furnace(10), furnace(12), false))).toEqual(["roar"]);
    expect(jobSounds(furnace(12), furnace(11), false)).toEqual([]);
    const ice = (sawn: number): JobView => ({ job: "iceSawing", x: 1, y: 1, points: [], sawn, msLeft: 5000 });
    expect(sounds(jobSounds(ice(10), ice(14), false))).toEqual(["scrape"]);
    expect(jobSounds(ice(14), ice(14), false)).toEqual([]);
  });

  it("cooking sizzles while raw, and dings when it turns golden brown", () => {
    const meat = (stage: "raw" | "golden"): JobView => ({ job: "cooking", x: 1, y: 1, stage, progress: 0.5 });
    expect(sounds(jobSounds(meat("raw"), meat("raw"), false))).toEqual(["sizzle"]);
    expect(sounds(jobSounds(meat("raw"), meat("golden"), false))).toEqual(["ding"]);
    expect(jobSounds(meat("golden"), meat("golden"), false)).toEqual([]);
  });

  it("brewing whistles when a valve starts whistling, and hisses for every release", () => {
    const kettle = (whistling: number, releases: number): JobView => ({ job: "brewing", x: 1, y: 1, valves: [], whistling, pressure: 0, releases });
    expect(sounds(jobSounds(null, kettle(0, 0), false))).toEqual(["jobStart", "whistle"]);
    expect(sounds(jobSounds(kettle(0, 0), kettle(2, 1), false))).toEqual(["whistle", "hiss"]);
    expect(jobSounds(kettle(2, 1), kettle(2, 1), false)).toEqual([]);
  });
});

describe("sounds of the Wizard's shop", () => {
  const owned = (coins: number, potions: number, teleportUnlocked = false) => {
    const inventory = emptyInventory();
    for (let i = 0; i < potions; i++) inventory[i] = "healthPotion";
    return { coins, inventory, equipment: {}, teleportUnlocked, scrollBought: false, bank: null };
  };

  it("the coin jingle when coins are paid, a gulp for a potion drunk, a chime when teleporting is unlocked", () => {
    expect(sounds(shopSounds(owned(300, 0), owned(200, 1), false))).toEqual(["coins"]);
    expect(sounds(shopSounds(owned(200, 2), owned(200, 1), false))).toEqual(["gulp"]);
    expect(sounds(shopSounds(owned(200, 0), owned(200, 0, true), false))).toEqual(["chime"]);
  });

  it("no gulp for a dropped potion, and nothing on the first message", () => {
    expect(shopSounds(owned(200, 2), owned(200, 1), true)).toEqual([]);
    expect(shopSounds(null, owned(200, 1), false)).toEqual([]);
  });
});

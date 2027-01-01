import type { SceneryType } from "./scenery";

/**
 * What stands where on the places of the maps: for every place its middle (tiles) and its objects around it. What lies on the ground
 * comes first: later objects are drawn over it. Creatures keep room around the points where they appear (see scenery.test.ts).
 */

/** An object with its middle in tiles from the middle of the place (0, 0 is the middle of that tile), turned by degrees. */
export type Spot = readonly [type: SceneryType, x: number, y: number, look?: number, degrees?: number, scale?: number];
export type Place = readonly [name: string, middle: readonly [number, number], spots: readonly Spot[]];

/** A fence around a box (tiles), in stretches of 6 tiles; `open` are the stretches that are left out, clockwise from the upper left. */
function fenced(left: number, top: number, right: number, bottom: number, open: readonly number[] = [], look = 0): Spot[] {
  const spots: Spot[] = [];
  for (let x = left + 3; x < right; x += 6) spots.push(["fence", x, top, look]);
  for (let y = top + 3; y < bottom; y += 6) spots.push(["fence", right, y, look, 90]);
  for (let x = right - 3; x > left; x -= 6) spots.push(["fence", x, bottom, look]);
  for (let y = bottom - 3; y > top; y -= 6) spots.push(["fence", left, y, look, 90]);
  return spots.filter((_, i) => !open.includes(i));
}
/** The same object at `count` points around a circle, turned along it. */
function ring(type: SceneryType, count: number, radius: number, { from = 0, look = 0, turn = 90, scale = 1, looks = 1 } = {}): Spot[] {
  return Array.from({ length: count }, (_, i) => {
    const degrees = from + (i * 360) / count;
    const a = (degrees * Math.PI) / 180;
    return [type, Math.cos(a) * radius, Math.sin(a) * radius, look + (i % looks), degrees + turn, scale] as const;
  });
}

const COAST: Place[] = [
  ["Pirate outpost", [1845, 1185], [
    ["pirateShip", 66, 14.5, 0, 0, 1.08],
    ["digSite", -44, -12], ["shells", 30, 26], ["shells", -38, 6], ["bones", 42, -9], ["rug", 2, 9, 2, 80],
    ["campfire", 3, 3], ["log", -2, 7, 0, 60], ["log", 8, 0, 0, 110], ["log", 5, 8.5, 0, -10],
    ["banner", -8, -8, 4], ["banner", 25, -7, 4], ["skullPole", 38, 1], ["skullPole", 38, 9],
    ["weaponRack", -12, 4, 0, 90], ["table", -9, 11, 2, 20], ["target", -30, -6, 0, 180], ["dummy", -28, 2],
    ["barrels", 26, -11], ["barrels", 28, 18, 0, 60], ["crate", 27, -7, 0, 15], ["crate", 29.5, -9, 1, 40], ["chest", 11, 11, 1, 20], ["gold", 13.5, 12.5, 0, 0, 0.7], ["barrel", 12, -3], ["barrel", 10, -4.5],
    ["cannon", -14, 28, 0, 95], ["cannon", -2, 28.5, 0, 90], ["cannon", 10, 28, 0, 85], ["cannon", -8, -19, 0, -90], ["cannon", 4, -20, 0, -88],
    ["palm", -48, -20], ["palm", -53, -8, 1], ["palm", -36, -19, 0, 40], ["palm", 1, -16, 1], ["palm", 34, -13], ["palm", 45, -3, 1, 30], ["palm", 42, 14, 0, 70], ["palm", 34, 23, 1], ["palm", -32, 19], ["palm", -38, 11, 1, 50], ["palm", 6, 24, 0, 20], ["palm", -20, 25, 1],
    ["rowboat", 46, -10, 4, 40], ["bush", -26, 10], ["bush", 5, -9, 1], ["bush", 32, 8],
  ]],
  ["Lighthouse", [1928, 455], [
    ["lantern", 4, 7], ["bench", 8, 4, 0, 200], ["garden", -18, 8, 0, 90, 0.85], ["barrels", -1, 12], ["crate", -15, 3, 0, 12],
    ["rowboat", 15, 14, 3, 35], ["net", 6, 16, 1, 15, 0.8], ["boulder", 18, -7, 4, 0, 1.1], ["boulder", 22, 6, 4, 60, 0.8], ["boulder", -4, -18, 4, 30], ["boulder", 9, -16, 4, 100, 0.7],
    ["fence", -21, 14, 1, 90], ["fence", -21, 8, 1, 90], ["fence", -21, 2, 1, 90],
  ]],
  ["Windmill farm", [1800, 455], [
    ...fenced(-33, 6, -9, 18, [1]), ...fenced(3, 8, 27, 20, [2]),
    ["windmill", -3.5, -14.5], ["scarecrow", -20, 12], ["scarecrow", 15, 14],
    ["hayBale", 12, -5, 1], ["hayBale", 16.5, -6, 1, 0, 0.85], ["hayBale", 15, -2, 0, 20], ["cart", -13, -4, 1, 15],
    ["barrels", 7, -8], ["crate", 4, -9, 0, 10], ["flowerBed", -20, -8.5], ["garden", -29, -14, 1, 90, 0.9], ["log", 1, 2, 0, 12], ["wagon", 32, 4.5, 0, 195], ["tree", -28, -24, 0], ["tree", 28, -25, 3], ["tree", 6, -24, 1, 0, 0.9],
  ]],
  ["Whale bones", [1855, 655], [
    ["bones", -14, -11], ["shells", 13, -9], ["shells", -20, 8], ["feathers", 2, -14, 0], ["whale", 0, 3.5, 0, 3, 1.05], ["rowboat", 13, 14, 5, 150], ["boulder", -26, -9, 3, 0, 0.8], ["campfire", -27, 8, 0, 0, 0.8],
  ]],
  ["Stone circle", [1720, 575], [
    ["flowers", -16, 5, 1], ["flowers", 6, -17], ["flowers", 15, 11, 1], ["flowers", -4, 18],
    ...ring("trilithon", 4, 13.5, { from: 0 }), ...ring("menhir", 4, 13.5, { from: 32, scale: 1.15, looks: 3 }), ...ring("menhir", 4, 13.5, { from: 58, scale: 1.05, look: 1, looks: 3 }),
    ...ring("runestone", 4, 6.8, { from: 45, look: 4, turn: 0, scale: 0.75 }), ["slab", 0, 0],
  ]],
  ["Sunken harbour", [1785, 745], [
    ["sunkenShip", 27, -2, 0, 9, 1.05], ["brokenPlanks", 10, -10, 0, 30], ["brokenPlanks", 22, -11, 0, 80], ["brokenPlanks", 10, 9, 0, 120], ["brokenPlanks", 23, 9, 0, 10],
    ["bollard", -5, -13], ["bollard", 2, -13], ["bollard", -3, 12], ["bollard", 6, 12], ["barrels", -8, -6, 0, 30], ["crate", -9, 1, 0, 20], ["crate", -6.5, 3, 1, 50], ["rowboat", 3, 2, 4, 60], ["net", 2, -4, 1, 10], ["fallenMast", 6, -18, 0, 200, 0.8],
    ["cannon", -8, 7, 0, 5], ["rubble", -11, -12], ["rubble", -10, 12, 0, 80, 0.8], ["ribs", 34, 11, 0, 20, 0.8], ["seaRock", 37, -12], ["cairn", -13, 4, 0, 0, 0.7],
  ]],
  ["Tide pools", [1893, 890], [
    ["seaLife", -9, -10], ["seaLife", -3.5, -14, 1, 40, 0.7], ["seaLife", -1, -6, 2, 0, 0.8], ["seaLife", 9.5, -4, 3, 80, 0.8], ["seaLife", -8, 6.5, 4, 0, 0.8], ["seaLife", 1, 13, 1, 200, 0.8], ["seaLife", 8, 13, 2, 90, 0.8],
    ["shells", 15, -9], ["shells", 1, 2, 0, 50], ["shells", -12, 12, 0, 100], ["pebbles", 12, 4, 0, 0, 0.8], ["pebbles", -4, 19, 0, 0, 0.8], ["boulder", -14, -8, 4, 0, 0.7], ["boulder", 14, 17, 4, 70, 0.8], ["boulder", -14, 9, 4, 200, 0.6],
  ]],
  ["Old inn", [1690, 840], [
    ["signpost", 27, 4], ["table", -9, 5], ["table", 0, 7, 3, 12], ["table", 8, 5, 0, -8], ["lantern", -13, 2], ["lantern", 7.5, -1], ["lantern", 19, 4],
    ["barrels", 8.5, -3.5], ["barrels", -16, -7, 0, 80], ["crate", -15.5, -3, 0, 10], ["well", -14, 9], ["wagon", 18, 10, 1, 200], ["horse", 17, 0, 0, 175], ["horse", 22, 0.5, 2, 160], ["trough", 13, -1.5, 0, 10], ["logPile", 8, -10, 0, 90, 0.8], ["hayBale", 22.5, -12.5, 1], ["flowerBed", -8, 0.2], ["flowerBed", 2, 0.2, 1],
    ["tree", -20, 3, 0], ["tree", -4, 13.5, 2], ["tree", 24, 15, 0, 0, 1.1], ["bush", -18, 7, 1],
  ]],
  ["Gallows tree", [1665, 1000], [
    ["bones", 4, -4], ["bones", -4.5, 4, 1], ["feathers", -3, -7, 2], ["feathers", 6, 6, 2, 100], ["deadTree", 0, 0, 3, 0, 1.15], ["gibbet", 5.5, 9.5], ["skullPole", -8, 8], ["skullPole", 13, -3], ["gravestone", -13, -5, 2, -10], ["gravestone", -15.5, -3, 1, 8], ["gravestone", 12, 10.5, 2, 12], ["cart", -13, 8, 6, 160], ["deadTree", 14, -11, 0, 0, 0.7], ["deadTree", -12, -13, 0, 90, 0.6],
  ]],
  ["Net mender", [100, 1018], [
    ["net", -14, -1, 1, 20], ["shells", 16, -12], ["net", 6, -15, 0, 4, 1.25], ["net", 15, -17, 0, -10], ["fishRack", -14, -12, 0, 90], ["fishRack", -17.5, -12, 0, 90], ["barrels", 3.5, -11], ["crate", 13, -10.5, 0, 14], ["bench", -4, -6.8, 0, 180], ["campfire", 9, -21, 0, 0, 0.8], ["log", 13, -23, 0, 30],
    ["rowboat", 11, 13, 0, 90], ["rowboat", 2, 7, 1, 82], ["rowboat", -19, -5, 2, 200], ["bollard", 5, 17], ["bollard", 8, 17], ["bollard", 5, 3], ["bollard", 8, -5],
  ]],
  ["Castaway island", [500, 1165], [
    ["help", 2, 20, 0, 0, 1.15], ["shells", -9, 17], ["bones", 13, 15], ["digSite", -9, 7, 0, 0, 0.8], ["hut", -3, -4, 1, 20, 0.95], ["bonfire", 9, -4, 0, 0, 0.75], ["log", 4, 1, 0, 100], ["barrel", -9, -7], ["crate", -9, -4, 0, 25], ["raft", -11, 15, 0, 25, 0.9], ["clothesline", 3, -11.5, 0, 12], ["fishRack", 14, 3, 0, 80, 0.9],
    ["palm", -7, -14], ["palm", 0, -17, 1], ["palm", 10, -13], ["palm", 18, -9, 1, 30], ["palm", 19, 4, 0, 60], ["palm", 15, 12, 1], ["palm", -7, 1, 0, 100], ["palm", -5, 12, 1], ["bush", 0, 12], ["bush", 14, -8, 1],
  ]],
  ["Treasure island", [160, 1160], [
    ["digSite", 9, -5], ["gold", 14, 1, 0, 0, 0.8], ["body", 5, 6, 1, 200], ["shells", -16, 5], ["shells", 18, 6, 0, 60], ["chest", 13.5, -2, 1, 12], ["skullPole", -7, -5], ["skullPole", 4, -7],
    ["rowboat", -17, -3, 4, 200], ["banner", 9, 9, 4], ["palm", -11, -7], ["palm", 14, -9, 1], ["palm", 1, -12, 0, 50], ["palm", -10, 5, 1, 20], ["palm", -4, 11, 0, 80], ["palm", 19, 2, 1, 90], ["boulder", 21, -5, 3, 0, 0.7],
  ]],
  ["Broken galleon", [455, 1062], [
    ["brokenPlanks", 0, 2, 0, 0, 1.2], ["brokenPlanks", -23, 8, 0, 60], ["brokenPlanks", 3, 9, 0, 100], ["fallenMast", -2, -10, 0, 14, 1.05], ["wreckStern", -15, -1, 0, 8, 1.35], ["wreckBow", 12, 5, 0, 17, 1.35],
    ["cannon", -2.5, 5, 0, 40], ["cannon", -25, -6, 0, 200], ["barrels", -8, 8, 0, 20], ["barrel", 1, 13], ["crate", -4, 9.5, 0, 33], ["crate", 24, 1, 1, 12], ["chest", 8, -7, 0, 200], ["body", 14, -9, 1, 40], ["shells", 20, -8], ["bones", -18, 10, 1],
  ]],
];

const ELDERGROVE: Place[] = [
  ["Lumber camp", [560, 900], [
    ["logPile", -10, 8], ["logPile", -10, 13, 1], ["logPile", -2, 13.5], ["hideRack", -12, -2, 2, 10], ["sawhorse", 1, 1, 0, 10], ["sawhorse", 9, 5, 0, -15], ["stump", -5, -5, 3], ["log", 10, -1, 0, 80], ["log", -7, 3, 0, 25], ["cart", 14, 2, 4, 200], ["campfire", 3, -7, 0, 0, 0.8], ["table", 8, 13.5, 1, 5], ["barrels", 4.5, -11], ["crate", -6, -10, 0, 9],
    ["stump", -22, 3], ["stump", -19, 7, 1], ["stump", -24, 9], ["stump", -18.5, 15, 1], ["stump", -7, 19], ["stump", 4, 19, 0, 40], ["stump", 9, 21, 1], ["stump", 24, -2], ["stump", 26, 4, 1], ["stump", -24, -14], ["stump", -3, -17, 0, 80], ["stump", 2, -20, 1], ["log", -26, 0, 0, 70], ["log", 1, 23, 0, -12], ["weaponRack", 17, -4, 0, 90, 0.8],
  ]],
  ["Ruin", [1040, 662], [
    ["rubble", -14, -8], ["rubble", 2, -16, 0, 40, 0.8], ["rubble", 18, 5, 0, 90], ["rubble", -7, 11, 0, 200, 0.8], ["column", -11, -13], ["column", -4, -13], ["fallenColumn", -8, -5, 0, 24], ["column", -11, 2], ["fallenColumn", -10, 8, 0, -14], ["column", -4, 4], ["fallenStatue", 11, -7, 0, 170, 0.95], ["statue", 21, 0, 0, 0, 1.15],
    ["bush", 25, 9], ["bush", -17, 5], ["tree", 12, 9, 2, 0, 0.8], ["bush", 5, -6, 0, 0, 0.8], ["tree", -18, -13, 0, 0, 0.9], ["mushrooms", 16, 9, 1], ["slab", 10, 3, 0, 5, 0.7],
  ]],
  // Only what nobody bumps into: this is where the Eldergrove Ancient fights.
  ["Ancient tree", [842, 824], [
    ...ring("flowers", 11, 17, { looks: 3, turn: 0, from: 8 }), ...ring("mushrooms", 9, 13.5, { looks: 5, turn: 30 }), ...ring("flowers", 14, 31, { looks: 3, turn: 0, from: 20 }), ["mushroomRing", -26, 12], ["mushroomRing", 14, -31, 0, 40, 0.8], ["feathers", -12, 20], ["pebbles", 20, 9], ["pebbles", -18, -13],
  ]],
  // For Speedy and Afator, the first players who defeated the Eldergrove Ancient (see inscriptions.ts).
  ["Overgrown statues", [783, 920], [
    ["pebbles", 5, 4], ["flowers", -4.5, 4.5, 1, 0, 0.6], ["statue", -2.5, 1.5, 5, 140], ["statue", 3, -2, 6, 130], ["oldPlaque", 3.5, 3.5, 0, -42], ["mushrooms", 6.5, -3, 1, 0, 0.6], ["mushrooms", -4.5, -0.5, 3, 50, 0.6],
  ]],
  ["Witch's hut", [750, 985], [
    ["mushroomRing", 14, -13], ["witchHut", 0, -6, 0, 90], ["cauldron", 1, 6], ["garden", 14, -2, 2, 90, 0.9], ["garden", 14, 6, 0, 90, 0.85], ["cart", 8, 8, 5, 30], ["skullPole", -7, 1], ["skullPole", 6, 1], ["lantern", -5, 10, 2], ["barrel", 7, -6], ["deadTree", -11, -9, 0, 0, 0.9], ["deadTree", 7, 14, 2, 80, 0.7], ["mushrooms", -8, -13, 1], ["mushrooms", 8, -10, 0], ["mushrooms", -5, 13, 3], ["lilies", -14, 5], ["reeds", -10, 1], ["reeds", -19, 8, 1], ["bones", 5, 10, 1, 0, 0.8],
    ["fence", 18, 9, 2, 90], ["fence", 18, 3, 2, 90], ["fence", 18, -3, 2, 90],
  ]],
];

/** The same object along a part of a circle, from one angle to another (degrees, clockwise from the right). */
function arc(type: SceneryType, count: number, radius: number, from: number, to: number, look = 0, scale = 1): Spot[] {
  return Array.from({ length: count }, (_, i) => {
    const degrees = from + ((to - from) * i) / Math.max(1, count - 1);
    const a = (degrees * Math.PI) / 180;
    return [type, Math.cos(a) * radius, Math.sin(a) * radius, look, degrees + 90, scale] as const;
  });
}

const ELDERGROVE_DEEP: Place[] = [
  ["Mushroom hollow", [455, 655], [
    ["mushroomRing", 3, 2, 0, 0, 0.8], ["mushroom", -13, -5, 0, 0, 1.3], ["mushroom", 10, -7, 1, 60, 1.45], ["mushroom", -2, 9, 2, 200, 1.15], ["mushroom", -14, 9, 3, 90, 1], ["mushroom", 18, 3, 0, 150, 1.1],
    ["mushrooms", -6, -2, 1], ["mushrooms", 3, -11, 0, 80], ["mushrooms", 5, 12, 3], ["mushrooms", -7, 13, 0, 200], ["mushrooms", 13, 1, 2], ["mushrooms", -19, 1, 4, 40], ["mushrooms", 22, 9, 1, 300], ["log", -4, -13, 2, 15], ["boulder", 14, -13, 0, 0, 0.7], ["boulder", -18, -8, 0, 80, 0.8],
  ]],
  ["Fallen giant", [985, 835], [
    ["giantTrunk", 0, -0.5, 0, 7, 1.9], ["mushrooms", -14, 10, 2], ["mushrooms", 12, -9, 0, 60], ["mushrooms", 31, 7, 2, 100], ["bush", -12, -14], ["bush", 16, 12], ["bush", 4, 12, 1], ["pebbles", -27, -3], ["flowers", 7, 15, 1], ["flowers", -4, -11], ["log", 24, -9, 2, 60],
  ]],
  ["Webwood", [700, 860], [
    ["bones", 2, 3], ["bones", -6, -10, 1], ["body", 11, 9, 0, 40], ["bones", -14, 3, 1, 90],
    ["deadTree", 0, -21, 2], ["deadTree", 13, -11, 0, 40], ["deadTree", -23, -5, 2, 90], ["deadTree", -18, 8, 0, 10], ["deadTree", 17, 9, 2, 200], ["deadTree", -10, 17, 0, 100], ["deadTree", 6, 17, 2, 260], ["deadTree", -13, -15, 0, 130, 0.8],
    ["web", 0, 0, 0, 0, 1.2], ["web", -17, -10, 1, 20, 0.85], ["web", 7, -17, 2, 70, 0.8], ["web", 20, -1, 3, 0, 0.85], ["web", -2, 18, 4, 30, 0.9], ["web", -21, 2, 5, 10, 0.6], ["web", 11, 14, 6, 0, 0.7],
    ["cocoons", -13, -3, 0], ["cocoons", 9, -12, 1], ["cocoons", 7, 9, 1, 60], ["cocoons", -15, 13, 0, 20], ["cocoons", 16, 2, 1, 100], ["eggSacs", 0, 0], ["eggSacs", -4, 13, 0, 60], ["eggSacs", 14, -5, 0, 10, 0.9],
  ]],
  ["Moonwell", [905, 700], [
    ["moonBasin", 1, 0, 0, 0, 1.05], ...arc("column", 5, 13.5, -78, 70, 1), ...arc("runestone", 6, 10, -95, 95, 0, 0.9), ["lantern", -6, -11, 1], ["lantern", -4, 13, 1], ["fallenColumn", 15, 14, 1, 30, 0.8],
    ["flowers", 9, -15, 1], ["flowers", 18, 4, 1], ["flowers", 2, 15, 1], ["bush", 18, -10], ["bush", 17.5, 8], ["mushrooms", -5, -14, 3],
  ]],
  ["Seat of the guardian", [955, 960], [
    ["throne", 0, -9, 2, 0, 1.45], ...ring("menhir", 8, 18, { from: 22, scale: 1.5, looks: 3, turn: 0 }), ...ring("runestone", 6, 12.5, { from: 0, look: 1, turn: 0 }).filter(([, , y]) => y > -5), ["mushrooms", -9, -12, 3], ["mushrooms", 9, -13, 3, 90],
    ["flowers", -6, 6], ["flowers", 7, 7, 1], ["flowers", 0, 14, 2], ["flowers", -15, -4, 1], ["flowers", 15, -4], ["feathers", 4, 4, 1], ["tree", -21, 15, 3], ["tree", 21, 15, 0, 0, 1.1], ["bush", -11, 17, 1], ["bush", 21, -7],
  ]],
  ["Forgotten graves", [1262, 935], [
    ["crypt", 2, -15, 0, 0, 1.25], ["statue", -9, -13, 1], ["statue", 13, -13, 1], ["lantern", -5, -8, 2], ["lantern", 9, -8, 2], ["deadTree", -16, -10, 0, 0, 1.1], ["deadTree", 14, 14, 0, 100, 0.8],
    ...([[-17, 0, 0], [-11, -0.5, 1], [-5, 0, 3], [8, -0.5, 1], [13, 0, 0], [-12, 6.5, 2], [13, 7, 3], [-13, 12.5, 1], [-7, 12, 0], [-1.5, 12.5, 2], [8, 12, 0]] as const).map(([x, y, look], i) => ["gravestone", x, y, look, ((i * 37) % 17) - 8, 1.15] as const),
    ["openGrave", -18, 7, 0, -6, 1.1], ["bones", 10, 5, 1], ["feathers", -2, 5, 2], ["mushrooms", 16, -6, 4], ["mushrooms", -20, -4, 1],
    ["fence", -17, 17, 3], ["fence", -11, 17, 3], ["fence", -5, 17, 3], ["fence", 11, 17, 3], ["fence", -20, 14, 3, 90],
  ]],
  ["Goblin village", [1290, 770], [
    ["bones", -5, 4], ["bones", 15, -9, 1], ["rug", -4, -8, 2, 40], ["bonfire", 0, 0, 0, 0, 0.9], ["log", -6, -2, 0, 100], ["log", 3, 6, 0, 170],
    ["goblinHut", -8, -17, 0, 65, 1.15], ["goblinHut", 10, -16, 1, 120, 1.15], ["goblinHut", -21, -6, 2, 16, 1.15], ["goblinHut", 23, -5, 0, 168, 1.15], ["goblinHut", 22, 12, 1, 208, 1.15], ["goblinHut", -14, 16, 2, -48, 1.15], ["goblinHut", -6, 22, 1, -75, 1],
    ["cauldron", 8, 1, 1], ["totem", 1, -17, 0, 0, 1.15], ["totem", -17, 5, 1, -90, 1.1], ["totem", 17, 4, 2, 90, 1.1], ["skullPole", -1, 25], ["skullPole", 9, 25], ["hideRack", 16, -12, 0, 30], ["hideRack", 13, 17, 1, 100], ["weaponRack", -16, -12, 0, -40], ["cart", -19, 12, 6, 20], ["barrels", 27, 3], ["crate", 24, 5, 0, 20], ["dummy", -24, 1, 0, 180], ["target", -29, -2, 0, 180],
    ...arc("spikes", 7, 32, 178, 245), ...arc("spikes", 6, 32, 8, 62), ["banner", 2, 28, 4], ["banner", 7, 28, 4],
  ]],
  ["Boar wallow", [420, 1010], [
    ["pool", -7, -2, 2, 0, 1.1], ["pool", 5, 5, 2, 50, 1.35], ["pool", -11, 7, 2, 100, 0.7], ["pool", 14, -4, 2, 70, 0.6], ["tusk", -2, -9, 0, 20, 0.8], ["tusk", 12, 11, 0, 140, 0.7], ["bones", 2, -5, 1], ["bones", -15, 3], ["log", -14, -9, 2, 60], ["log", 11, -13, 2, 12], ["stump", 17, 4, 1], ["stump", -18, 9, 1], ["stump", 3, -14, 0], ["boulder", 18, -9, 0, 0, 0.7], ["boulder", -19, -3, 0, 100, 0.7], ["bush", -10, 15, 1], ["bush", 10, 15], ["mushrooms", 20, 9, 2], ["deadTree", 21, 1, 0, 0, 0.8],
  ]],
  ["Scorched grove", [775, 745], [
    ["scorch", -4, 0, 1, 0, 1.3], ["scorch", 7, 8, 1, 60], ["scorch", -13, 8, 0, 100, 1.1], ["lavaCracks", -10, -5, 0, 20, 0.8], ["lavaCracks", 7, 3, 1, 60, 0.7], ["lavaCracks", -2, 9, 0, 110, 0.7],
    ["deadTree", 1, 0, 1, 0, 1.35], ["deadTree", -14, -10, 1, 80, 1.1], ["deadTree", -5, -13, 1, 200], ["deadTree", 11, -11, 1, 120, 1.15], ["deadTree", 17, -2, 1, 40], ["deadTree", 14, 9, 1, 160, 1.1], ["deadTree", 3, 14, 1, 280], ["deadTree", -10, 13, 1, 20, 1.1], ["deadTree", -20, 3, 1, 100, 1.2], ["stump", -14, -3, 2], ["stump", 10, -4, 2], ["stump", 5, -13, 2], ["stump", 8, 13, 2], ["log", -2, -9, 1, 20], ["log", 13, 4, 1, 80], ["log", -15, 7, 1, -30], ["bones", 4, 6, 1], ["smoke", 11, -1], ["smoke", -8, 3],
  ]],
  ["Treehouses", [1235, 1030], [
    ["ladder", 7, -6, 0, 70], ["ladder", -2, 14, 0, 40], ["flowers", 1, 3], ["flowers", 12, 13, 1], ["campfire", 2, -1], ["log", -3, 1, 0, 60], ["log", 6, 2.5, 0, -40],
    ["ropeBridge", -8, -11, 0, -17, 1.15], ["ropeBridge", 9.5, -6.5, 0, 45, 0.95], ["ropeBridge", 5, 4, 0, -19, 1.45], ["ropeBridge", -12.5, 0, 0, 55, 0.95],
    ["treehouse", -18, -8, 0, 0, 1.2], ["treehouse", 2, -14, 1, 90, 1.25], ["treehouse", 17, 1, 2, 200, 1.2], ["treehouse", -7, 8, 0, 270, 1.15],
    ["lantern", 10, -14], ["lantern", -10, -3], ["lantern", 7, 9], ["barrels", 9, 15], ["target", -17, 15, 0, 200], ["bench", 24, -6, 0, 90], ["tree", 19, -15, 0, 0, 1.2], ["tree", -20, 6, 1], ["tree", 25, 8, 1], ["tree", -7, -21, 0, 0, 1.1], ["bush", 12, -10, 1], ["bush", -14, 16],
  ]],
];

const ROCKY_SHORE: Place[] = [
  ["Cape", [1700, 1120], [
    ["flowers", 15, -8, 1], ["cairn", 16, 0, 0, 0, 1.4], ["banner", 11, -3, 0, 0, 1.2], ["tent", 5, -4, 0, 20], ["campfire", 13, 6], ["log", 18, 10, 0, 40], ["bench", 20, 4, 1, 70], ["crate", 1, -9, 0, 20], ["barrels", 11, -9], ["signpost", -15, -20], ["boulder", 17, 30, 4], ["boulder", -28, 26, 4, 60, 1.1], ["boulder", 25, -29, 4, 100, 1.2], ["boulder", -18, 34, 4, 30, 0.8], ["menhir", -20, -28, 1, 0, 1.3], ["menhir", -24, -25, 0, 40, 1.1],
    ["seaRock", 32, 2], ["seaRock", 36, 9, 1, 0, 0.8], ["seaRock", -38, 40, 2, 0, 1.2], ["seaRock", -33, 47, 0, 0, 0.8], ["seaRock", 34, 45, 1, 0, 1.1], ["wreckBow", -35, 14, 1, 215, 0.8],
  ]],
  ["Smugglers' cave", [1712, 1185], [
    ["rug", 9, 0, 1, 90], ["gold", 13, 3], ["chest", 12.5, 0, 1, 90], ["chest", 9, 7, 0, 10], ["barrels", -1.5, 4, 0, 40], ["barrels", 13, -5, 0, 100], ["crate", 6, 8, 0, 20], ["crate", 11, -2.5, 1, 30], ["table", 6, 3, 2, 100], ["lantern", 1.5, 3.5], ["lantern", 13, 6], ["body", 7, -4, 1, 300], ["skullPole", 5, -11], ["skullPole", -4, 9], ["cannon", -4, 6, 0, 180],
    ["rowboat", 6, 18, 4, 10], ["net", -2, 15, 1, 20, 0.7], ["boulder", 20, -8, 4, 0, 0.8], ["boulder", 21, 9, 4, 100, 0.8], ["bones", -5, 0, 1],
  ]],
  ["Old watchtower", [1530, 985], [
    ["rubble", 1, 11, 0, 0, 1.1], ["rubble", -17, 11, 0, 70], ["rubble", 1, 17, 0, 200, 0.8], ["tower", -8, 14], ["brokenPlanks", 4, 15, 0, 0, 0.9], ["brazier", -4, 4, 1], ["lantern", -7.5, 3], ["lantern", -1, 2.5], ["lantern", -5, 7.5], ["statue", -11, -4], ["bench", -6.5, -3, 1, 90], ["rubble", -13, 0, 0, 40, 0.6], ["cart", 9, 12, 0, 200], ["banner", -1, 8.5, 0, 20], ["bush", -19, 16], ["bush", 5, 10, 1], ["stump", -20, 13, 1], ["gravestone", 12, 15, 0, 10], ["gravestone", 15, 14, 1, -8],
  ]],
  ["Sirens' rock", [1340, 1165], [
    ["shells", -5, 5], ["shells", 4, 7, 0, 70], ["shells", -13, 1, 0, 30], ["shells", -20, -8], ["seaLife", -16, -12, 1, 0, 0.8], ["harp", 0, -5, 0, 0, 1.35], ["gold", 4, -3], ["chest", 7, -4, 1, 25], ["body", -11, -6, 1, 60], ["bones", 11, 1, 1], ["bones", -3, 9], ["fallenMast", 9, 11, 2, 200, 0.8],
    ["wreckBow", 20, 11, 1, -25, 1.15], ["wreckStern", -17, 12, 1, 18, 1.15], ["brokenPlanks", -6, 13, 0, 0], ["barrel", -8, 9], ["barrels", 12, 5], ["boulder", 12, -9, 4], ["boulder", -9, -13, 4, 80, 0.8], ["cairn", 15, -3, 0, 0, 0.8], ["seaRock", 4, 21, 0, 0, 1.2], ["seaRock", 13, 21, 1, 0, 0.9], ["seaRock", -4, 23, 2, 0, 0.9], ["seaRock", 31, 9, 1, 0, 1.1],
  ]],
  // The wreck of Forty Paces: she broke in two on the sand, and between the halves her hold stands open (see HOLD_PLACE).
  ["Grey gull", [1578, 1068], [
    ["brokenPlanks", 1, 7.5, 0, 20], ["brokenPlanks", -3, 16, 0, 100], ["brokenPlanks", 23, 11, 0, 60], ["fallenMast", 9, 3, 0, 24, 0.95],
    ["wreckStern", -14.5, 9.5, 0, 14, 1.4], ["wreckBow", 11, 13, 0, -9, 1.4],
    ["barrel", 0, 5], ["crate", -5.5, 0.5, 0, 25], ["barrels", 21, 7, 0, 40], ["cannon", -28, -1, 0, 200], ["net", 18, -1, 1, 30], ["shells", 14, 3], ["shells", -30, 4, 0, 40], ["seaRock", 30, 20, 0, 0, 0.8], ["seaRock", -30, 19, 1, 0, 0.9], ["bones", 24, 4, 1],
  ]],
];

const DELTA_MARSH: Place[] = [
  ["Kraken's deep", [1075, 1195], [
    ["abyss", 0, 0], ["tentacle", -11, -8, 0, 0, 1.3], ["tentacle", 10, -10, 0, 80, 1.2], ["tentacle", 14, 5, 0, 160, 1.3], ["tentacle", -13, 6, 0, 260, 1.2], ["tentacle", 1, 12, 0, 220, 1.1], ["wreckBow", 24, -4, 1, 200, 1], ["wreckStern", -24, 1, 1, 30, 0.95], ["fallenMast", -5, -15, 2, 20, 0.9], ["brokenPlanks", 6, 15], ["brokenPlanks", 18, 12, 0, 60], ["barrel", -17, 13], ["barrel", 20, 7], ["crate", 9, -17, 0, 20], ["seaRock", -16, -15], ["seaRock", 21, -13, 1], ["seaRock", -9, 17, 2, 0, 0.9], ["ribs", 30, 5, 0, 30, 0.9],
  ]],
  ["Stilt village", [985, 1085], [
    ["stiltHut", -20, -8, 0, 0, 1.05], ["stiltHut", -3, -13, 1, 90, 1.05], ["stiltHut", 15.5, -8, 2, 180, 1.05], ["stiltHut", -14, 10, 1, 0, 1.05], ["stiltHut", 21.5, 10, 0, 180, 1.05], ["stiltHut", 5.5, 7, 2, 180, 0.9],
    ["brazier", 0, 0], ["table", 6, 0, 0, 90], ["fishRack", -4.5, 4, 0, 90, 0.9], ["net", -14.5, -20, 1, 90, 0.8], ["barrels", -13, -17], ["bollard", -17, -25], ["bollard", -12, -25], ["lantern", -8, 13, 2], ["lantern", 9.5, -4, 2], ["lantern", -12, -3, 2], ["totem", -6, -2, 1],
    ["canoe", -21, -20, 0, 80], ["canoe", -31, -4, 1, 100], ["canoe", 0, 20, 0, 85], ["canoe", 5, -21, 1, 30], ["lilies", 2, 25], ["lilies", -10, 0, 1, 0, 0.8], ["lilies", 13, -14], ["reeds", -11, 19], ["reeds", 14, 14, 1], ["reeds", 8, -23, 2], ["reeds", -29, 8, 1], ["reeds", 28, 1], ["mushrooms", 20, -17, 3], ["bush", 24, 17],
  ]],
  ["Sunken temple", [905, 1145], [
    ["stairs", 0, -5.5, 1, 90, 1.1], ["statue", 0, -10, 2, 0, 1.35], ["statue", -13, -8, 2], ["statue", 13, -8, 2], ["statue", -13, 9, 2], ["statue", 12, 10, 2],
    ["column", -7, -10, 1], ["column", 7, -10, 1], ["fallenColumn", 1, 9, 0, 8], ["column", -8, 10], ["column", -17, 1], ["fallenColumn", 16, 0, 0, 100, 0.8], ["rubble", -12, 1, 0, 0, 0.8], ["rubble", 9, 6, 0, 90, 0.7], ["lantern", -5.5, -6, 2], ["lantern", 5.5, -6, 2],
    ["lilies", 1, 1, 0, 0, 0.8], ["lilies", -15, -14], ["lilies", 19, 12, 1], ["reeds", -21, 8], ["reeds", 20, -5, 1], ["reeds", -18, -10, 2], ["bush", -16, 5], ["bush", 17, -3, 0, 0, 0.8], ["gold", -3, 6, 0, 0, 0.6],
  ]],
  ["Crocodile bank", [1165, 1120], [
    ["eggs", -4, -3], ["eggs", 14, -2, 0, 80], ["eggs", 3, 6, 0, 200, 0.9], ["bones", -7, 4], ["bones", 8, 5, 1], ["bones", 2, -7, 1, 60], ["bigSkull", 3, 0, 0, 200, 0.75], ["body", -8, 9, 0, 40], ["feathers", 6, -3, 0], ["log", -13, 6, 2, 25], ["log", 15, 5, 2, -35], ["log", -14, -5, 2, 80, 0.8], ["rowboat", -18, 3, 4, 100], ["boulder", 11, -5, 4, 0, 0.6],
    ["reeds", -17, -2], ["reeds", -12, 9, 1], ["reeds", 19, 3, 2], ["reeds", 11, 9, 1], ["reeds", -10, -9], ["reeds", 13, -9, 2], ["lilies", -20, 8], ["lilies", 17, -13, 1], ["lilies", 20, 10], ["lilies", -14, -13, 1], ["lilies", -2, 15],
  ]],
];

const GREAT_PLAIN: Place[] = [
  ["Lone oak", [75, 560], [
    ["flowers", -11, 6], ["flowers", 5, -13, 1], ["flowers", -9, -11, 2], ["pebbles", 7, 9], ["oak", -1, 0], ["bench", -11, -3, 0, 90], ["mushrooms", -7, 9, 2], ["bush", 9, -9], ["bush", -14, 9, 1], ["signpost", 7, 13, 0, 200], ["bones", -15, -7, 1, 0, 0.8],
  ]],
  ["Sleeping stones", [205, 905], [
    ["flowers", -4, 9], ["flowers", 18, 8, 1], ["stoneFace", -8, 1, 0, -8, 1.1], ["stoneFace", 16, -4, 1, 24, 0.85], ["boulder", 3, -9, 0, 20, 0.8], ["boulder", 1, 12, 0, 130, 0.65], ["boulder", 23, 5, 0, 200, 0.6],
    ["menhir", -21, -7, 0, 0, 1.2], ["menhir", -22, 6, 1, 0, 1.1], ["cairn", 8, 1], ["bush", -14, -11, 1], ["bush", 11, 9], ["lantern", -1, 2], ["pebbles", 9, -12], ["pebbles", -18, 11],
  ]],
  ["Firebreak", [86, 497], [
    ["brazier", 3, -3], ["yurt", -8, -12, 3, 40, 0.95], ["yurt", 8, -14, 1, 100, 0.95], ["yurt", 13, 7, 0, 200, 0.95], ["trough", -4, 7, 0, 10], ["barrels", 1, 8], ["barrel", -7, 5], ["weaponRack", -13, -3, 0, 80], ["hideRack", 12, -4, 1, 90], ["log", 6, 3, 0, 30],
    ["banner", -4, -7, 2], ["signpost", -15, 8, 0, 180], ["smoke", 22, -7], ["smoke", 18, 16], ["smoke", 33, 0], ["deadTree", 27, -12], ["deadTree", 28, 6, 1], ["deadTree", 15, 24], ["stump", 26, -2, 1],
  ]],
  ["Nomad camp", [250, 800], [
    ["rug", 5, 5, 0, 20], ["rug", -4, 6, 1, -30], ["rug", 6, -2, 0, 100], ["campfire", 0, 1, 0, 0, 1.15], ["yurt", -19, -7, 0, 20, 1.15], ["yurt", 9, -14, 1, 95, 1.15], ["yurt", 20, -2, 2, 175], ["yurt", 12, 13, 3, 225, 1.1], ["yurt", -13, 12, 1, -45],
    ["wagon", -9, -17, 0, 60], ["wagon", 27, 10, 2, 200], ["horse", -24, 5, 0, 30], ["horse", -27, 10, 1, 80], ["horse", -21, 15, 2, 300], ["trough", -26, 14, 0, 40], ["hayBale", -30, 6, 1],
    ["table", 0, 12, 3, 10], ["banner", 3, -8, 2], ["banner", -8, -6, 0], ["hideRack", 24, -11, 2, 10], ["hideRack", 21, 7, 3, 80], ["clothesline", 1, 19, 0, -8], ["barrels", 14, 3], ["crate", 16, 6, 0, 20], ["weaponRack", -10, 4, 0, 90], ["tree", -9, 21, 1], ["log", -3, -4, 0, 30],
  ]],
];

const STONECROWN: Place[] = [
  ["Abandoned mine", [1052, 310], [
    ...[-18, -10, -2, 6, 14, 22, 30].map((x): Spot => ["rails", x, -0.5]), ["rails", -7, -5, 0, 90], ["mineMouth", -23, -0.5, 0, -90, 0.95],
    ["minecart", -8, -0.5, 2], ["minecart", 27, -0.5, 3, 4], ["minecart", 22, 4, 0, 60], ["orePile", -7, -9, 2, 0, 0.8], ["orePile", 3, 7, 1], ["orePile", 21, -5, 3], ["orePile", 26, 5, 0, 40, 1.1], ["crane", 25, -13, 0, 90, 0.9], ["cutBlocks", 34, -9], ["ladder", 1, 4, 0, 0, 0.8],
    ["lantern", 15, -3.5], ["lantern", 15, 2.5], ["lantern", -13, -5.5], ["lantern", -13, 4.5], ["crate", -11.5, 1.5, 0, 12], ["barrel", -6.5, -5.5], ["bones", -14, 3, 1], ["brokenPlanks", 31, 7, 0, 30], ["signpost", 32, -4, 0, 180], ["weaponRack", 19, -9, 0, 0, 0.9], ["cart", 35, 6, 2, 200],
  ]],
  ["Mountain lake", [1380, 237], [
    ["bollard", 7.5, 13], ["bollard", 10.5, 13], ["rowboat", 13, 15, 1, 85], ["rowboat", -18, 19, 4, 30], ["tent", 21, 27, 1, 200], ["campfire", 15, 28, 0, 0, 0.8], ["log", 15, 32, 0, 5], ["fishRack", 3, 28, 0, 5], ["barrels", 5, 25], ["bench", -3, 25, 1, 180],
    ["reeds", -40, -4], ["reeds", -38, 4, 1], ["reeds", -31, 13, 2], ["reeds", 34, 9], ["reeds", 36, -4, 1], ["reeds", 28, 18, 2], ["reeds", -24, -19], ["reeds", 24, -17, 1], ["lilies", -29, 8], ["lilies", 26, 12, 1], ["lilies", -22, -13, 1], ["boulder", 32, -18, 0], ["boulder", 1, 23.5, 0, 50, 0.7], ["seaRock", -14, 3, 0, 0, 0.9], ["seaRock", 21, -6, 1, 0, 0.8], ["cairn", 29, 25],
  ]],
  ["Pass gate", [985, 515], [
    ["rubble", -8, -1], ["rubble", -6, 4, 0, 80, 0.8], ["brokenPlanks", 14, 5, 0, 30, 1.1], ["brokenPlanks", 25, -11, 0, 100], ["brazier", 14, -8], ["brazier", 23, 3], ["banner", 12, -10, 1, 0, 1.2], ["banner", 38, -4, 1, 0, 1.2], ["statue", 5.5, 6.5, 0, 180, 1.1], ["statue", 22, 9, 0, 180, 1.1],
    ["fallenColumn", 0, -13, 0, 30], ["cannon", 6, -10, 0, -90], ["column", -12, -9, 4], ["column", 5, -17, 4], ["rubble", 0, 9, 0, 200, 0.7], ["cart", 15.5, 15, 0, 110], ["weaponRack", -2, 6, 0, 10], ["cairn", 21, 14], ["boulder", -13, 7, 1],
  ]],
  ["Hall of the mountain king", [860, 447], [
    ["rug", 0, -2, 0, 90, 1.4], ["throne", 0, -9.5, 0, 0, 1.25], ["gold", -9, -11, 1, 0, 0.75], ["gold", 9, -11, 1, 90, 0.75], ["chest", -12, -8, 1, 20], ["chest", 12, -8, 1, -20], ...[-10, 11].flatMap((x): Spot[] => [["column", x, -4.5, 4, 0, 1.2], ["column", x, 11, 4, 0, 1.2], ["column", x, 18, 4, 0, 1.2]]),
    ["brazier", -5, -1.5, 2], ["brazier", 6, -1.5, 2], ["statue", -8, 25, 3, 0, 1.3], ["statue", 9, 25, 3, 0, 1.3], ["brazier", -6, 7, 2], ["brazier", 7, 7, 2], ["banner", -14, -2, 2], ["banner", 14, -2, 2], ["table", -13, -13.5, 3], ["weaponRack", 13.5, -13, 0, 0],
  ]],
  ["Thunder peak", [850, 110], [
    ["scorch", -13, 4, 2, 0, 1.1], ["scorch", 14, -5, 2, 80], ["scorch", 2, 16, 2, 150, 0.9], ["nest", 0, 0, 0, 0, 1.05], ["feathers", -17, -4, 0], ["feathers", 13, 9, 0, 80], ["feathers", 5, -17, 0, 140], ["bones", -14, 11], ["bones", 17, 2, 1], ["bigSkull", -9, 15, 0, 30, 0.8],
    ["menhir", -21, -7, 2, 0, 1.4], ["menhir", 20, -8, 2, 40, 1.5], ["menhir", -21, 4, 2, 90, 1.3], ["menhir", 21, 6, 2, 10, 1.3], ["crystals", 10, -14, 1, 0, 0.8], ["crystals", 13, 13, 1, 60, 0.8], ["ironRod", -36, 10], ["scorch", -33, 7, 2, 40, 0.8], ["scorch", -40, 13, 2, 190, 0.7], ["crystalShards", -11, -11, 1], ["crystalShards", 17, 11, 1],
  ]],
];

const FROSTPEAK: Place[] = [
  ["City gate", [970, 30], [
    ["gateDoors", 0.5, -7], ["statue", -10, 9, 0, 180, 1.4], ["statue", 11, 6, 0, 180, 1.4], ["brazier", -7, 4, 1], ["brazier", 8, 1.5, 1], ["banner", -12, 3, 1, 0, 1.5], ["banner", 13, 3, 1, 0, 1.5], ["banner", -32, 0, 1, 0, 1.4], ["banner", 35, -2, 1, 0, 1.4], ["cannon", -21, -10, 0, 90], ["cannon", 25, -10, 0, 90], ["cannon", -44, -9, 0, 90], ["cannon", 46, -9, 0, 90],
    ["wagon", 9, 16, 0, 110], ["crate", 14, 14, 1, 20], ["barrels", 13, 19], ["campfire", -22, 14], ["tent", -29, 14, 3, 20], ["tent", -24, 21, 1, -40], ["log", -17, 17, 0, 70], ["signpost", -7, 24, 0, 260],
  ]],
  ["Black pond", [1545, 108], [
    ["crevasse", 2, 2, 0, 20, 0.8], ["crevasse", 7, -3, 0, 100, 0.6], ["bollard", -17, 0], ["chain", -14.5, 0.5, 0, 5], ["cutBlocks", -14, -8, 0, 20], ["cutBlocks", -10, -11, 0, 80, 0.8], ["cart", -19, 7, 1, 20], ["lantern", -20, -3], ["tent", 9, -15, 1, 100], ["campfire", 2, -14, 0, 0, 0.8], ["log", -3, -16, 0, 20], ["crate", 15, -14, 0, 15],
  ]],
  ["Glacier", [1110, 115], [
    ["crevasse", -12, -20, 0, 20, 1.3], ["crevasse", 8, -4, 0, -15, 1.4], ["crevasse", -30, 6, 0, 50, 1.3], ["crevasse", 30, 6, 0, 10, 1.3], ["crevasse", -8, 14, 0, 100], ["crevasse", 38, -28, 0, 70, 1.2], ["crevasse", -46, -20, 0, 100], ["crevasse", 16, -34, 0, 0, 1.2],
    ["timeRing", 40, 17], ["iceCave", 57, 15, 1, 165, 1.3], ["frozenMammoth", 0, -9, 0, 14, 1.5], ["crystals", -22, -8, 4, 0, 1.3], ["crystals", 24, -14, 4, 60, 1.2], ["crystals", 45, 6, 4, 100, 1.4], ["crystals", -38, 18, 4, 160, 1.2], ["crystals", 10, 26, 4, 30], ["crystals", -20, 30, 4, 80, 1.3], ["crystals", 34, 22, 4, 0, 0.9],
    ["tent", -52, 24, 3, 30], ["tent", -46, 30, 1, 0], ["campfire", -51.5, 31], ["crate", -56, 30, 0, 20], ["cart", -43, 24, 1, 20], ["banner", -57, 22, 0], ["body", 20, 9, 0, 30],
  ]],
  ["Fortress", [1520, 163], [
    ["rosette", 0, 14, 1, 0, 0.6], ["brazier", -5.5, 7, 1], ["brazier", 5.5, 7, 1], ["statue", -10, 9, 0, 180, 1.1], ["statue", 10, 9, 0, 180, 1.1], ["rug", 0, -9, 1, 90], ["table", 0, -11, 2], ["chest", 11, -12, 0], ["bench", -11, -8, 1, 90],
    ["banner", -8, 27, 1, 0, 1.3], ["banner", 8, 27, 1, 0, 1.3], ["banner", -8, -28, 1, 0, 1.3], ["banner", 8, -28, 1, 0, 1.3], ["cannon", -36, -2, 0, 180], ["cannon", 36, -2], ["cannon", -36, 12, 0, 180], ["cannon", 36, 12],
    ["target", -30, -17, 0, 180], ["target", -30, -11, 0, 180], ["weaponRack", -23, -22], ["well", -25, 15], ["tent", 27, 4, 1, 180], ["tent", 27, 13, 3, 180], ["campfire", 20, 9], ["barrels", 28, -20], ["crate", 24, -21, 1, 10], ["cart", -27, 3, 1, 90],
  ]],
  ["Crystal cave", [1225, 45], [
    ["crystals", -9, -6, 1, 0, 1.15], ["crystals", 8, -8, 0, 60, 1.1], ["crystals", -5, 6, 2, 120, 1.15], ["crystals", 8, 6, 4, 200, 0.9], ["crystals", -17, 2, 0, 30, 0.7], ["crystals", 16, -1, 2, 80, 0.75], ["crystals", 0, -13, 4, 0, 0.7], ["crystals", 2, 14, 1, 250, 0.7],
    ["crystalShards", 0, 0, 1], ["crystalShards", -11, 0, 0, 90], ["crystalShards", 3, 11, 2], ["crystalShards", 11, -5, 4], ["crystalShards", -16, -3, 2, 40], ["minecart", 11, 12, 3, 50], ["ladder", -15, 10, 0, 60], ["lantern", 9, 13, 1], ["weaponRack", 15, 10, 0, 80, 0.8],
  ]],
  ["Mammoth graveyard", [1690, 55], [
    ["mammoth", -18, -5, 0, 8, 1.25], ["mammoth", 17, -9, 0, 190, 1.2], ["mammoth", 9, 13, 0, -12, 1.15], ["mammoth", -14, 10, 0, 170, 0.85], ["tusk", -4, -10, 0, 30, 1.2], ["tusk", 0, -14, 0, 160, 1.2], ["tusk", 26, 2, 0, 80], ["tusk", -3, 13, 0, 220], ["tusk", -28, 4, 0, 10], ["bones", 3, -4], ["bones", 23, 4, 1], ["bones", -26, -11], ["bones", 28, -7, 1, 70], ["cairn", -31, -3, 0, 0, 1.2], ["feathers", -9, 3, 2],
  ]],
  ["Giant's throne", [1895, 220], [
    ["throne", 0, -13, 1, 0, 1.8], ["crystals", -14, -6, 4, 0, 1.4], ["crystals", 14, -6, 4, 90, 1.4], ["crystals", -15, 5, 4, 180, 1.1], ["crystals", 15, 6, 4, 270, 1.1], ["bigSkull", -8, 9, 1, 20, 0.9], ["bones", 8, 10], ["bones", 3, 13, 1], ["bones", -12, 12, 1, 60], ["skullPole", -6, 15], ["skullPole", 6, 15], ["brazier", -9, 2, 1], ["brazier", 9.5, 0.5, 1], ["body", 12, 3, 0, 120], ["crystalShards", -5, 5, 4], ["crystalShards", 6, 4, 4, 60],
  ]],
  ["Hot spring", [1290, 232], [
    ["spring", 0, 0, 0, 0, 1.1], ["bench", -3, 14.5, 1, 180], ["bench", 15, 4, 1, 90], ["bench", 3, -14.5, 1], ["lantern", -13, 9], ["lantern", 13, -8], ["lantern", 8, 13], ["rug", 16, 9.5, 1, 40], ["barrels", 18, -3], ["clothesline", -17, -3, 0, 80], ["boulder", -15, -9, 0], ["boulder", 3, 18, 0, 90, 0.7], ["boulder", 7, -13, 2, 0, 0.7], ["tree", 22, 5, 4], ["tree", -20, 8, 4], ["bush", -18, 3], ["flowers", 19, 0, 1], ["flowers", -11, 14, 2], ["signpost", -21, 12, 0, 20],
  ]],
  ["Archers' lookout", [1545, 515], [
    ["rug", 0, 3, 2, 10], ["campfire", 0, 1], ["log", 2, 5.5, 0, 10], ["tent", 6, -11, 6, 90, 1.15], ["tent", -10, -8, 7, 40, 1.15], ["tent", -8, 9, 6, -40, 1.15], ["watchPlatform", 13, 9, 1, 0, 1.15], ["target", 16, -5, 0, 0, 1.2], ["target", 16, -1, 0, 0, 1.2], ["target", 15, 3, 0, 0, 1.2], ["weaponRack", 1, -8, 0, 0], ["weaponRack", -17, 1.5, 0, 90], ["barrels", -13, 4], ["crate", -3, -11, 1, 20], ["banner", 3, 13, 1, 0, 1.2], ["banner", -2, 14, 1, 0, 1.2], ["hideRack", 5, 10, 1, 0],
    ["spikes", -3, 17], ["spikes", 4, 18, 0, 5], ["spikes", 11.5, 15.5, 0, -45], ["logPile", -14, -3, 0, 90, 0.8],
  ]],
];

const FIRE_LANDS: Place[] = [
  ["Dragon's nest", [360, 486], [
    ["scorch", -8, -12, 0, 0, 1.4], ["scorch", 10, 14, 0, 90, 1.3], ["gold", 0, -13, 1, 0, 1.2], ["gold", -13, 3, 1, 100, 0.9], ["eggs", -9, -4, 1, 0, 1.4], ["eggs", -6, 8, 1, 90, 1.25], ["chest", 8, -11, 1, 30], ["chest", -16.5, -2, 0, 200], ["bones", 4, 11], ["bones", 16, -6, 1], ["bones", -14, 11, 1, 90], ["body", 12, 9, 0, 60], ["body", -4, -20, 0, 200], ["bigSkull", 17, 2, 0, 120, 0.9], ["ribs", -20, 8, 0, 40, 0.9], ["weaponRack", -13, -17, 0, -30], ["lavaCracks", 3, -4, 0, 70, 1.1], ["lavaCracks", 14, 19, 0, 20],
  ]],
  ["Obsidian spires", [165, 300], [
    ["lavaCracks", -4, -8, 0, 20, 1.2], ["lavaCracks", 10, 10, 0, 90, 1.2], ["lavaCracks", -17, 5, 0, 150],
    ...([[-13, -11, 1.7], [-3, -12, 1.4], [10, -11, 1.5], [18, -9, 1.9], [-19, -5, 1.8], [4, 5, 2.1], [23, 2, 1.6], [-21, 8, 1.3], [-12, 7, 1.3], [-17, 14, 1.8], [-5, 15, 1.7], [8, 14, 1.4], [16, 15, 1.2]] as const).map(([x, y, size], i): Spot => ["crystals", x, y, 3, i * 67, size * 0.62]),
    ["crystalShards", 0, 0, 3], ["crystalShards", 13, -4, 3, 60], ["crystalShards", -9, 1, 3, 130], ["crystalShards", 14, 8, 3, 200], ["bones", -8, -5, 1], ["darkCrystal", -1, 9, 0, 0, 0.8],
  ]],
  ["Geyser field", [245, 425], [
    ["geyser", -8, -8, 0, 0, 1.3], ["geyser", 9, -4, 0, 60, 1.2], ["geyser", 20, -13, 0, 120, 1.1], ["geyser", 6, 13, 0, 200, 1.2], ["geyser", -21, -11, 0, 90, 1.1], ["geyser", 27, -3, 0, 30],
    ["bones", 12, -17, 1], ["bones", -4, 16], ["skullPole", 1, 19], ["pebbles", -14, -2, 3], ["pebbles", 13, -9, 3], ["pebbles", 0, 4, 3],
  ]],
  ["Old forge", [599, 355], [
    ["giantAnvil", -9.5, -1, 0, 0, 1.3], ["chain", -14, -14.5, 0, 0], ["chain", -4, -14.5, 0, 0], ["orePile", -21, 1, 3], ["orePile", -23, 9.5, 1, 90, 0.8], ["weaponRack", 4, -13, 0, 90], ["weaponRack", 4, -3, 0, 90], ["weaponRack", -20, -14], ["barrels", -21, -3], ["crate", 3, 2, 0, 12], ["brazier", -14, 10], ["brazier", 4, 8.5], ["statue", -18, 12, 4, 0, 1.2], ["statue", 1, 12, 4, 0, 1.2], ["minecart", 0.5, -1.5, 3, 20], ["cutBlocks", 14, 2], ["cart", 9, 14, 2, 30], ["rubble", 13, -9, 1], ["banner", -11, 9, 0], ["banner", -6, 9, 0], ["smoke", -16, -9], ["smoke", -3, -9],
  ]],
  ["Dragon bones", [60, 255], [
    ["dragon", 0, 0, 0, -8, 1.12], ["bigSkull", -20, 9, 1, 60, 0.8], ["body", 6, 12, 0, 20], ["body", -8, -13, 0, 160], ["bones", 18, 9, 1], ["bones", -24, -4], ["weaponRack", 12, 13, 0, 20, 0.8], ["banner", -14, 13, 0, 30], ["feathers", 14, -12, 2], ["scorch", 24, 6, 0], ["scorch", -4, 16, 0], ["deadTree", -28, 6, 1, 0, 1.1], ["deadTree", 26, 12, 1, 90, 1.1],
  ]],
  ["Phoenix' nest", [715, 235], [
    ["scorch", -13, 8, 1, 0, 1.2], ["scorch", 15, -6, 1, 100, 1.2], ["lavaCracks", -13, -7, 0, 30], ["lavaCracks", 13, 9, 0, 80], ["nest", 0, 0, 1, 0, 1.15], ["feathers", -15, 1, 1], ["feathers", 14, 2, 1, 80], ["feathers", 2, 15, 1, 150], ["feathers", -3, -16, 1, 30],
    ...ring("crystals", 7, 21, { from: -72, look: 3, scale: 0.65 }), ["brazier", -9, 14], ["brazier", 10, 14], ["runestone", -15, -13, 3], ["runestone", 15, -14, 3], ["runestone", -18, 9, 3], ["runestone", 16, 14, 3], ["bones", 6, 18, 1],
  ]],
  ["Burnt village", [690, 600], [
    ["scorch", 0, 0, 0, 0, 1.6], ["scorch", -10, 7, 1, 60], ["scorch", 10, -5, 1, 120, 1.2], ["brokenPlanks", -23, -10, 1, 30, 1.2], ["brokenPlanks", 0, -17, 1, 90, 1.2], ["brokenPlanks", 19, -12, 1, 10, 1.2], ["brokenPlanks", -21, 11, 1, 60, 1.2], ["brokenPlanks", 22, 9, 1, 120, 1.2], ["brokenPlanks", 4, 16, 1, 200, 1.1],
    ["well", 0, 1], ["cart", -9, -4, 3, 30], ["cart", 9, 7, 3, 200], ["deadTree", -14, -16, 1], ["deadTree", 9, -22, 1, 90], ["deadTree", -10, 13, 1, 40, 1.1], ["deadTree", 26, 0, 1, 200], ["barrel", -5, -8], ["bones", 5, -4, 1], ["bones", -5, 8], ["body", 11, 1, 0, 60], ["stump", 14, 4, 2], ["rubble", -13, 1, 1], ["rubble", 7, -11, 1, 90], ["rubble", 12, 14, 1, 40, 0.9], ["rubble", -12, 18, 1, 40], ["log", 3, 9, 1, 20], ["gravestone", -28, 1, 2, 8], ["gravestone", -25, 0, 0, -6], ["gravestone", -31, 2, 1, 4],
    ["smoke", -20, -8], ["smoke", 21, 11], ["smoke", 1, -15], ["fence", -15.5, 4, 1, 80], ["fence", 15, -1, 1, 100],
  ]],
  ["Titans' arena", [525, 232], [
    ["sigil", 0.5, 0.5, 0, 0, 1.1], ...([[-14, -18], [-5, -20], [5, -20], [14, -19], [24, -16], [-22, -9], [-26, 3], [31, 0], [27, 10], [-21, 13], [-11, 20], [18, 18]] as const).map(([x, y]): Spot => ["column", x, y, 3, 0, 1.5]),
    ["fallenColumn", -14, 9, 3, 40, 1.1], ["fallenColumn", 22, -3, 3, 100, 0.9], ["chain", -12, 3, 0, 160, 1.2], ["chain", 12, -2, 0, -10, 1.2], ["chain", 2, -12, 0, 90, 1.2], ["chain", 1, 13, 0, 90, 1.1], ["brazier", -14, -13], ["brazier", 14, -14], ["brazier", -18.5, 9], ["brazier", 18, 6], ["statue", -8, 16, 4, 0, 1.3], ["statue", 10, 17, 4, 0, 1.3], ["bones", -7, -13], ["bones", 8, 9, 1], ["bigSkull", -21, 0, 0, 40, 0.9], ["body", 9, -9, 0, 30], ["weaponRack", 25, 5, 0, 90],
  ]],
  ["Sleeping colossus", [365, 190], [
    ["lavaCracks", -13, -9, 0, 40, 1.3], ["lavaCracks", 14, -8, 0, 140, 1.3], ["lavaCracks", -14, 11, 0, -40, 1.3], ["lavaCracks", 14, 11, 0, 40, 1.3], ["lavaFace", 0, -12, 0, 0, 1.3], ["stoneHand", -17, 2, 1, -14, 1.45], ["stoneHand", 18, 2, 1, 14, 1.45], ["rubble", -8, 4, 1], ["rubble", 10, 7, 1, 60], ["rubble", -11, -15, 1], ["brazier", -9, 14], ["brazier", 10, 14], ["runestone", -21, -11, 3, 0, 1.7], ["runestone", 22, -10, 3, 0, 1.7], ["runestone", -20, 14, 3, 0, 1.7], ["runestone", 21, 14, 3, 0, 1.7], ["bones", 3, 14, 1], ["skullPole", -4, 18], ["skullPole", 5, 18],
  ]],
  ["Obsidian altar", [425, 18], [
    ["dais", 0, 0, 1, 0, 1.15], ["slab", 0, 0, 1, 0, 0.95], ...ring("column", 4, 11, { from: 45, look: 3, turn: 45, scale: 1.1 }), ["darkCrystal", -14, 0], ["darkCrystal", 15, -4, 0, 60, 1.1], ["runestone", 0, -10, 2], ["runestone", 0, 10, 2], ["brazier", -4, 7.5], ["brazier", 5, 7.5], ["chain", -11, 3, 0, 30], ["bones", 11, 2, 1], ["skullPole", -10, -10], ["skullPole", 11, -10],
  ]],
];

const DRIFTMOOR: Place[] = [
  ["The square", [1449, 620], [
    ["rosette", 0, -7], ["lantern", -8, -22], ["lantern", 8, -22], ["lantern", -8, 7], ["lantern", 8, 7], ["lantern", -16, -7], ["lantern", 16.5, -7],
    ["barrels", 27, -20], ["crate", -27, -10, 1, 20], ["crate", 25, 9, 0, 40], ["cart", -29, 5, 5, 30],
  ]],
  ["Fishing pier", [1325, 612], [
    ["rowboat", -10, 7, 0, 8], ["rowboat", -27, -4, 1, 85], ["rowboat", 5, -8, 2, 175], ["bollard", -22, -10], ["bollard", -22, 11], ["bollard", -15, -10], ["bollard", -15, 11], ["bollard", 1, -4.5], ["bollard", 1, 3.5], ["net", -18, -4, 1, 88], ["fishRack", 25, -9, 0, 6], ["net", 15, 9, 0, -6], ["barrels", 31, 12, 0, 40], ["crate", 29, 8, 0, 20], ["lantern", 32, -4.5], ["lantern", -14, 4.5], ["bench", 20, 8, 0, 180], ["reeds", 14, -13], ["reeds", 15, -18, 1], ["reeds", -5, 11, 2], ["lilies", 10, -11], ["barrel", -20.5, 9], ["crate", -21, -8, 0, 8],
  ]],
  ["Woodcutter", [1635, 712], [
    ["logPile", -16, -10], ["logPile", -16, -5.5, 1], ["logPile", 7.5, -13.5, 0, 90, 0.9], ["sawhorse", -4, 3, 0, 12], ["stump", -13, 0, 3], ["cart", 5, 3, 4, 40], ["table", -18, 6, 1, 90], ["lantern", 1, -1.5], ["barrels", -14, -14], ["hayBale", 9, -4, 1], ["stump", 4, 14], ["stump", -31, 7, 1], ["stump", 14, 2], ["stump", -1, 24, 1], ["stump", 22, 9], ["stump", -31, 17], ["log", -4, 15, 0, 20], ["log", 12, 9, 0, 100], ["log", -23, -8, 0, 60], ["mushrooms", -29, 2, 1],
  ]],
  ["Quarry", [1432, 440], [
    ["rails", 10, 10], ["rails", 2, 10], ["rails", -6, 10], ["minecart", 1, 10, 1], ["crane", 26, 9, 0, 160], ["cutBlocks", 30, 2], ["cutBlocks", 36, 6, 0, 30], ["cutBlocks", 20, -4, 0, 80], ["orePile", 12, 3, 1], ["orePile", -20, 3, 2, 0, 0.9], ["orePile", 6, -8, 0, 40, 1.1], ["ladder", -38, -3, 0, 100, 1.1], ["lantern", 14, 6], ["lantern", -9, 13], ["lantern", 24, -10], ["bonePit", -28, 3], ["tent", -28, -8, 1, 70], ["barrels", -18, 7.5], ["weaponRack", 13, 13, 0, 20], ["wagon", 28, 17, 2, 40], ["signpost", 23, 21, 0, 230], ["rubble", 40, -8], ["rubble", -30, -25.5, 0, 90], ["pebbles", -12, -8], ["pebbles", 28, -30], ["cutBlocks", -8, -34, 0, 10], ["ladder", 41, 0, 0, 90],
  ]],
  ["Frozen lake", [1562, 432], [
    ["cutBlocks", -8, 17, 1], ["cutBlocks", 7, 20, 1, 20], ["cutBlocks", 15, -7, 1, 40, 0.85], ["pool", 26, -3, 3, 0, 0.9], ["pool", -16, 1, 3, 90, 0.8], ["hut", -16, 25, 2, 0], ["campfire", -5, 27], ["log", -1, 29, 0, 160], ["bench", -9, 29, 0, 170], ["barrels", -22, 20], ["logPile", -25, 26], ["fishRack", 10, 26, 0, 10], ["tree", -33, 25, 6], ["tree", 24, 30, 6], ["tree", -38, -20, 6], ["tree", 45, 8, 6], ["boulder", 40, 17, 2], ["boulder", -43, -8, 2], ["boulder", 12, -32, 2], ["lantern", -10, 23, 1], ["lantern", 14, 21, 1], ["signpost", -44, 1, 0, 180], ["crystals", 31, 13, 4, 0, 0.9], ["crystals", -29, -12, 4, 0, 0.9],
  ]],
  ["Starting zone", [1560, 880], [
    ["signpost", 2, -34, 0, 90], ["signpost", 15, 14, 0, 80], ["garden", 11, -45, 0, 90], ["flowerBed", -6, -34, 0], ["bench", 8, -38, 0, 90], ["lantern", -4, -31], ["well", 14, -36], ["campfire", 11, -20], ["log", 14.5, -21, 0, 80], ["log", 10, -16, 0, 10], ["dummy", 19, -27], ["dummy", 24, -24], ["target", 27, -19, 0, 20], ["weaponRack", 18, -31, 0, 0],
    ["fence", 13, -49, 0, 0], ["fence", 7, -51, 0, 0], ["fence", -16, -44, 0, 90], ["bench", -24, -7, 0, 90], ["rowboat", -39, -5, 0, 40], ["reeds", -41, -11], ["reeds", -32, -20, 1], ["lilies", -35, -13], ["lilies", -29, -9, 1], ["tree", -18, 10, 0], ["tree", 22, 14, 3], ["tree", 33, -8, 1], ["tree", -9, -52, 2], ["bush", 11, 4], ["bush", -13, -5, 1], ["flowers", -4, 6], ["flowers", 14, -2, 1], ["flowers", -16, -22, 2], ["flowers", 26, 6], ["cart", -11, -33, 1, 20], ["hayBale", -15.5, -29.5, 1], ["stump", 32, 20, 0],
  ]],
  // The sand of the arena stays empty: only its walls and what is around it.
  ["Arena", [1392, 528], [
    ["banner", -11, -15.5, 0, 0, 1.2], ["banner", 0, -15.5, 2, 0, 1.2], ["banner", 11, -15.5, 1, 0, 1.2], ["banner", -20, 1, 1, 0, 1.2], ["banner", 20, 1, 0, 0, 1.2], ["banner", -14, 15, 2, 0, 1.2], ["banner", 14, 15, 2, 0, 1.2],
    ["weaponRack", -24, -9, 0, 110], ["weaponRack", 25, -9, 0, 70], ["dummy", 24, -14], ["dummy", 28, -13], ["target", 28, 6, 0, 0], ["bench", -24, 5, 0, 60], ["bench", -23, 10, 0, 60], ["bench", 23, 8, 0, 120], ["barrels", -21, 15], ["crate", 21, 13, 0, 20], ["brazier", -17, -15], ["brazier", 17, -15],
  ]],
  ["Brewery", [1400, 680], [
    ["barrels", -8, 6.5], ["barrels", -17, 8, 0, 60], ["barrels", 21, 13, 0, 100], ["barrel", 9, 6], ["barrel", 11, 5], ["crate", 9, 18, 0, 10], ["cart", -12, 16, 4, 30], ["table", 2, 18, 0, 5], ["logPile", -17.5, 12, 0, 45, 0.8], ["hayBale", -7, 15, 1, 0, 0.8], ["flowerBed", 6, -4, 1], ["lantern", 5, 1], ["lantern", -5, 17], ["bush", 4, -13], ["bench", 9, -3, 0, 90],
  ]],
];

/** Around the altars of Frelyord nothing blocks: that is where people fight. */
const FRELYORD: Place[] = [
  ["Water altar", [400, 65], [["altarFloor", 0, 0, 0], ["seaLife", -19, 5], ["seaLife", 19, -5, 2, 40], ["shells", -7, -7], ["shells", 8, 7, 0, 60], ["shells", 0, 10, 0, 140], ["shells", 1, -10, 0, 200], ["lilies", -20, -6], ["lilies", 21, 5, 1]]],
  ["Ice altar", [138, 191], [["altarFloor", 0, 0, 1], ["crystalShards", 7, -6, 4], ["crystalShards", -7, 6, 4, 80], ["crystalShards", 9, 4, 4, 160], ["crystalShards", -8, -5, 4, 240], ["crystalShards", 1, 9, 4], ["crystalShards", 0, -9, 4, 120], ["crevasse", 15, 9, 0, 30, 0.7]]],
  ["Air altar", [662, 191], [["altarFloor", 0, 0, 2], ["pebbles", 13, 0], ["pebbles", -13, 1]]],
  ["Earth altar", [73, 475], [["altarFloor", 0, 0, 3], ["rubble", 8, -6, 0, 0, 0.8], ["rubble", -8, 6, 0, 90, 0.8], ["rubble", -8, -6, 0, 200, 0.7], ["rubble", 8, 6, 0, 280, 0.7], ["pebbles", 0, 9], ["pebbles", 0, -9], ["bones", 13, 0, 1]]],
  ["Nature altar", [727, 475], [["altarFloor", 0, 0, 4], ["flowers", 0, -7, 0, 0, 0.8], ["flowers", -7, 6, 1, 0, 0.8], ["flowers", -7, -6, 2, 0, 0.8], ["flowers", 1, 8, 0, 90, 0.8], ["mushrooms", -8, 0, 1, 0, 0.8], ["mushrooms", 5, 8, 3, 0, 0.7]]],
  ["Lava altar", [255, 702], [["altarFloor", 0, 0, 5], ["lavaCracks", -8, -4, 0, 40, 0.6], ["lavaCracks", 8, 5, 0, 40, 0.6], ["lavaCracks", 6, -8, 0, 120, 0.6], ["lavaCracks", -6, 8, 0, 120, 0.6]]],
  ["Fire altar", [545, 702], [["altarFloor", 0, 0, 6], ["scorch", 8, -6, 1, 0, 0.7], ["scorch", -8, 6, 1, 90, 0.7], ["scorch", -8, -6, 0, 0, 0.7], ["scorch", 8, 6, 0, 60, 0.7], ["feathers", 0, 9, 1, 0, 0.8], ["bones", 13, 0, 1]]],
  ["The spawn", [400, 402], [["rosette", 0, 0, 0, 0, 1.5], ...ring("flowers", 6, 23, { looks: 3, turn: 0 }), ...ring("pebbles", 6, 19, { from: 30, turn: 0 })]],
];

export const TOWN_SCENERY: readonly Place[] = [...COAST, ...ELDERGROVE, ...ELDERGROVE_DEEP, ...ROCKY_SHORE, ...DELTA_MARSH, ...GREAT_PLAIN, ...STONECROWN, ...FROSTPEAK, ...FIRE_LANDS, ...DRIFTMOOR];
export const FRELYORD_SCENERY: readonly Place[] = FRELYORD;

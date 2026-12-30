import { crewLabels } from "./crew/places";
import { soloLabels } from "./solo/places";
import { tileCenter, type GameMap, type Marker } from "./map";
import type { Circle } from "./movement";
import { mapAltars } from "./spells";
import type { JobId } from "./jobs";
import { mapStations } from "./jobStations";
import { questObstacles } from "./fortyPaces";
import { gearObstacles } from "./fishingGear";
import { sceneryObstacles } from "./scenery";
import { boardObstacles, mapBoards } from "./board";
import { landmarkObstacles, mapLandmarks } from "./landmarks";
import { INTERIOR_IDS, INTERIORS, TOWN_MAP } from "./maps";
import { DOOR_RADIUS } from "./interiors";
import { ARENA_BOARD_LABEL, ARENA_BOARD_PLACE } from "./arenaMatches";

/**
 * The objects of the jobs on a map (see Jobs in docs/DESIGN.md): each stands on its marker tile,
 * in the center of it. Most are round and nothing can move through them, like altars.
 */

export const WORK_OBJECT_TYPES = ["choppableTree", "oreRock", "iceSpot", "furnace", "fireplace", "brewingKettle"] as const;
export type WorkObjectType = (typeof WORK_OBJECT_TYPES)[number];

export const WORK_OBJECTS: Record<WorkObjectType, { job: JobId; radius: number; blocking: boolean; label: string | null }> = {
  choppableTree: { job: "woodcutting", radius: 14, blocking: true, label: null },
  oreRock: { job: "mining", radius: 16, blocking: true, label: null },
  iceSpot: { job: "iceSawing", radius: 8, blocking: false, label: null },
  furnace: { job: "smelting", radius: 12, blocking: true, label: null },
  fireplace: { job: "cooking", radius: 12, blocking: true, label: null },
  brewingKettle: { job: "brewing", radius: 40, blocking: true, label: "Brewery" },
};

export interface WorkObject {
  type: WorkObjectType;
  job: JobId;
  x: number;
  y: number;
  radius: number;
  blocking: boolean;
}

export function isWorkObjectType(marker: Marker): marker is WorkObjectType {
  return (WORK_OBJECT_TYPES as readonly string[]).includes(marker);
}

/** The work objects of a map, in the order of the map (row by row). */
export function mapWorkObjects(map: GameMap): WorkObject[] {
  return map.markers.flatMap((m) =>
    isWorkObjectType(m.type) ? [{ type: m.type, ...WORK_OBJECTS[m.type], x: tileCenter(m.tileX), y: tileCenter(m.tileY) }] : [],
  );
}

/** Everything round on a map that balls cannot move through: the altars, the blocking work objects, the supply and deposit objects, the objects of the quests, the gear of the fishing village, the dev board, the landmarks and the scenery. */
export function mapObstacles(map: GameMap): readonly Circle[] {
  let all = obstacles.get(map);
  if (!all) obstacles.set(map, (all = allObstacles(map)));
  return all;
}
const obstacles = new WeakMap<GameMap, readonly Circle[]>();

function allObstacles(map: GameMap): Circle[] {
  const work = mapWorkObjects(map).filter((o) => o.blocking);
  return [
    ...mapAltars(map).map(({ x, y, radius }) => ({ x, y, radius })),
    ...work.map(({ x, y, radius }) => ({ x, y, radius })),
    ...mapStations(map).map(({ x, y, radius }) => ({ x, y, radius })),
    ...questObstacles(map).map(({ x, y, radius }) => ({ x, y, radius })),
    ...gearObstacles(map),
    ...boardObstacles(map),
    ...landmarkObstacles(map),
    ...sceneryObstacles(map),
  ];
}

/** A name on the map. `size`: the height of its letters (units), when it is not the usual one: inside a house there is less room. */
export interface PlaceLabel {
  text: string;
  x: number;
  y: number;
  size?: number;
}

/** Names of places shown on the map: above the doors of the houses with an inside and the work spot of the brewery, and in the middle of the areas of the jobs. */
export function mapPlaceLabels(map: GameMap): PlaceLabel[] {
  const objects = mapWorkObjects(map);
  const labels = objects.flatMap((o): PlaceLabel[] => {
    const label = WORK_OBJECTS[o.type].label;
    return label ? [{ text: label, x: o.x, y: o.y - o.radius - 14 }] : [];
  });
  const areas: [JobId, string][] = [
    ["woodcutting", "Woodcutter"],
    ["mining", "Quarry"],
    ["iceSawing", "Frozen lake"],
  ];
  for (const [job, text] of areas) {
    const group = objects.filter((o) => o.job === job);
    if (group.length === 0) continue;
    labels.push({
      text,
      x: group.reduce((s, o) => s + o.x, 0) / group.length,
      y: group.reduce((s, o) => s + o.y, 0) / group.length,
    });
  }
  for (const b of mapBoards(map)) labels.push({ text: b.label, x: b.x, y: b.y - b.radius - 14 });
  if (map === INTERIORS.barracks.map) labels.push({ text: ARENA_BOARD_LABEL, x: ARENA_BOARD_PLACE.x, y: ARENA_BOARD_PLACE.y - ARENA_BOARD_PLACE.radius, size: 5.5 });
  // The houses with an inside: above their door.
  for (const id of INTERIOR_IDS) {
    const { label, outside } = INTERIORS[id];
    if (map === TOWN_MAP && label) labels.push({ text: label, x: outside.x, y: outside.y - DOOR_RADIUS - 14 });
  }
  labels.push(...soloLabels(map), ...crewLabels(map));
  for (const l of mapLandmarks(map)) if (l.label) labels.push({ text: l.label, x: l.x, y: l.y - l.radius - 14 });
  return labels;
}

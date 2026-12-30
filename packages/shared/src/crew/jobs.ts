import { TILE_SIZE } from "../constants";
import type { Element } from "../elements";
import type { GameMap, Terrain } from "../map";

/**
 * The crew jobs (see Crew jobs in docs/DESIGN.md): jobs for two to four players, one for every element, each on a field of its
 * own that is no part of a map of the world. The client paints the ground of the field itself.
 */

export const CREW_JOBS = ["net", "tusker", "waves", "hammers", "backburn", "whip", "lanterns"] as const;
export type CrewJobId = (typeof CREW_JOBS)[number];

export function isCrewJob(value: unknown): value is CrewJobId {
  return (CREW_JOBS as readonly unknown[]).includes(value);
}

export const MIN_CREW = 2;
export const MAX_CREW = 4;
/** The crew has so long to read the rules before the work begins (ms). */
export const CREW_RULES_MS = 7000;
/** The tempo of a crew: from 1 to 10. It multiplies the XP and makes the job harder. */
export const MIN_TEMPO = 1;
export const MAX_TEMPO = 10;

export interface CrewJobInfo {
  name: string;
  element: Element;
  /** Size of the field (units). */
  width: number;
  height: number;
  /** The server moves the players itself (or not at all): the client does not predict its own ball. */
  driven?: true;
  /** What to do and with which keys, in short lines: shown when the job begins. */
  rules: readonly string[];
}

export const CREW_INFO: Record<CrewJobId, CrewJobInfo> = {
  net: {
    name: "The Long Net",
    element: "water",
    width: 1200,
    height: 760,
    rules: ["Each of you holds an end of the net. Walk around the fish and bring the ends together to close it.", "Look at the order: a kind that is not on it spoils the catch.", "Gold jumps over a tight net. Eels slip through a slack one."],
  },
  tusker: {
    name: "Tusker",
    element: "nature",
    width: 1100,
    height: 700,
    rules: ["{action}: shout. The boar charges at who shouted last. Nobody can shout again before the others did.", "Lead it through dead trees. The later the shout, the more a tree is worth.", "Lead it into the mud to get paid. A living tree or a hit ends the charge: all is lost."],
  },
  waves: {
    name: "Two Waves",
    element: "earth",
    width: 900,
    height: 600,
    rules: ["{action} at a drill hole: load it. Walk away to lay the fuse, {action} again to cut it.", "All fuses are lit together. Rock splits where two waves meet at the same moment.", "A longer fuse bends the split around its own hole. Make it follow the ore."],
  },
  hammers: {
    name: "Two Hammers",
    element: "lava",
    width: 780,
    height: 520,
    driven: true,
    rules: ["Your four movement keys are the four lanes. Strike when a note is on the line.", "What the first smith hits, the next one has to play a bar later. Only what everybody hits counts.", "The roles change every eight bars."],
  },
  backburn: {
    name: "The Backburn",
    element: "fire",
    width: 1400,
    height: 860,
    rules: ["Burn all the grass, save the huts, and be quick: after a minute the pay halves every 30 seconds.", "With the torch: hold {action} to light the grass. {action} next to who has the torch: take it over.", "With the fan: hold the mouse button to blow. It drives fire on, cools huts and puts out small flames."],
  },
  whip: {
    name: "The Whip",
    element: "ice",
    width: 1400,
    height: 860,
    driven: true,
    rules: ["You skate on a rope. Hold {action} for spikes: you stand still, and your partner swings around you.", "Hold the mouse button to shorten the rope: the swing gets faster.", "Skate along the marked lines, faster than a skater alone can go: then the blade cuts."],
  },
  lanterns: {
    name: "Lantern Keepers",
    element: "air",
    width: 900,
    height: 580,
    rules: ["Hold {action} and let go below a lantern: it flies away from you, higher when you held longer.", "The wind takes it along, and keeps turning. Aim where it is wrong, so that it ends up right.", "Far flights pay, times the lanterns in the air. The ground and each other burn them."],
  },
};

/** The field of a crew job as a map: flat and open, with its edge as a wall. */
function fieldMap({ width, height }: CrewJobInfo): GameMap {
  const [w, h] = [width / TILE_SIZE, height / TILE_SIZE];
  return { width: w, height: h, terrain: new Array<Terrain>(w * h).fill("ground"), markers: [{ type: "playerSpawn", tileX: Math.floor(w / 2), tileY: Math.floor(h / 2) }] };
}

export const CREW_MAPS = Object.fromEntries(CREW_JOBS.map((job) => [job, fieldMap(CREW_INFO[job])])) as Record<CrewJobId, GameMap>;

/** The camera of a crew job stands still and shows the whole field. `above`, `below` and `beside`: pixels that are taken. */
export function crewCamera(job: CrewJobId, screen: { width: number; height: number }, above = 0, below = 0, beside = 0): { x: number; y: number; zoom: number } {
  const { width, height } = CREW_INFO[job];
  const zoom = Math.max(0.05, Math.min((screen.width - beside) / width, (screen.height - above - below) / height));
  return { x: width / 2 + beside / 2 / zoom, y: height / 2 + (below - above) / 2 / zoom, zoom };
}

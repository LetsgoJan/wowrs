import { JOBS, JOB_IDS, JOB_ITEMS, type JobId } from "./jobs";
import { ITEMS } from "./inventory";
import { tileCenter, type GameMap, type Marker } from "./map";

/**
 * What stands around the work spots of the jobs (see Jobs in docs/DESIGN.md): supply objects
 * (where processing jobs get their raw items), deposit objects (where job items are handed in
 * for coins) and the job NPCs that explain the jobs. All stand in the center of their marker tile.
 */

export const STATION_TYPES = [
  "fishBasket",
  "woodpile",
  "oreCart",
  "oreCrate",
  "barRack",
  "meatBarrel",
  "servingTable",
  "iceSled",
  "maltSacks",
  "aleCart",
] as const;
export type StationType = (typeof STATION_TYPES)[number];

/** Supply and deposit objects are round, this big, and nothing can move through them. */
export const STATION_RADIUS = 12;

export const STATIONS: Record<StationType, { job: JobId; kind: "supply" | "deposit"; noun: string }> = {
  fishBasket: { job: "fishing", kind: "deposit", noun: "basket" },
  woodpile: { job: "woodcutting", kind: "deposit", noun: "woodpile" },
  oreCart: { job: "mining", kind: "deposit", noun: "cart" },
  oreCrate: { job: "smelting", kind: "supply", noun: "crate" },
  barRack: { job: "smelting", kind: "deposit", noun: "rack" },
  meatBarrel: { job: "cooking", kind: "supply", noun: "barrel" },
  servingTable: { job: "cooking", kind: "deposit", noun: "table" },
  iceSled: { job: "iceSawing", kind: "deposit", noun: "sled" },
  maltSacks: { job: "brewing", kind: "supply", noun: "sacks" },
  aleCart: { job: "brewing", kind: "deposit", noun: "cart" },
};

export interface Station {
  type: StationType;
  job: JobId;
  kind: "supply" | "deposit";
  x: number;
  y: number;
  radius: number;
}

export function isStationType(marker: Marker): marker is StationType {
  return (STATION_TYPES as readonly string[]).includes(marker);
}

/** The supply and deposit objects of a map, in the order of the map (row by row). */
export function mapStations(map: GameMap): Station[] {
  return map.markers.flatMap((m) =>
    isStationType(m.type)
      ? [{ type: m.type, job: STATIONS[m.type].job, kind: STATIONS[m.type].kind, x: tileCenter(m.tileX), y: tileCenter(m.tileY), radius: STATION_RADIUS }]
      : [],
  );
}

/** The supply object of a processing job, or null for gathering jobs. */
export function supplyOf(job: JobId): StationType | null {
  return STATION_TYPES.find((t) => STATIONS[t].job === job && STATIONS[t].kind === "supply") ?? null;
}

/** Why a processing job cannot start without its raw item: "You need iron ore. Take some from the crate." */
export function rawItemMissing(job: JobId): string | null {
  const raw = JOB_ITEMS[job].raw;
  const supply = supplyOf(job);
  if (!raw || !supply) return null;
  return `You need ${ITEMS[raw].plural}. Take some from the ${STATIONS[supply].noun}.`;
}

/** What a deposit object says when the player has none of its items: "You have no logs." */
export function nothingToHandIn(job: JobId): string {
  return `You have no ${ITEMS[JOB_ITEMS[job].item].plural}.`;
}

/** The hints above the own name: what the action key does here (see Interface in docs/DESIGN.md). The client fills in the {keys}. */
export const TALK_HINT = "Press {action} to talk";
export const SHOP_HINT = "Press {action} to shop";
/** Near a Wizard: what T does. */
export const TELEPORT_HINT = "Press {teleport} to teleport";

/** The hint at the work spot of a job: "Press E to fish". */
export function jobHint(job: JobId): string {
  return `Press {action} to ${JOBS[job].verb}`;
}

/** The hint at a supply object ("Press E to take malt") or deposit object ("Press E to hand in logs"). */
export function stationHint(station: Pick<Station, "job" | "kind">): string {
  const { item, raw } = JOB_ITEMS[station.job];
  return station.kind === "supply" && raw ? `Press {action} to take ${ITEMS[raw].plural}` : `Press {action} to hand in ${ITEMS[item].plural}`;
}

/** The job NPCs: their names, the marker of the tile they stand on and what they say (see Jobs in docs/DESIGN.md). */
export const JOB_NPCS: Record<JobId, { name: string; marker: Marker; speech: string }> = {
  fishing: {
    name: "Fisher",
    marker: "fisherSpawn",
    speech:
      "Stand on the pier near bubbles in the water and press {action} to cast. When the bobber dips under, press {action} to catch the fish. Bring your fish to my basket for coins. They have bad luck with ships, down in the village on the coast. Good people, though. There is always soup.",
  },
  woodcutting: {
    name: "Woodcutter",
    marker: "woodcutterSpawn",
    speech:
      "Touch a tree and press {action} to start chopping. Press {action} when the shrinking ring reaches the trunk: three good chops in a row fell it, and a miss means starting over. Stack your logs on my woodpile for coins.",
  },
  mining: {
    name: "Miner",
    marker: "minerSpawn",
    speech: "Run into an ore rock on the side of its glowing crack. Three hits and the ore is yours. Tip your copper ore into my cart for coins.",
  },
  smelting: {
    name: "Smith",
    marker: "smithSpawn",
    speech:
      "Take iron ore from the crate. At the furnace, hold {action} to heat it and keep the needle in the green until the bar is done. Put your iron bars on my rack for coins.",
  },
  cooking: {
    name: "Cook",
    marker: "cookSpawn",
    speech: "Take raw meat from the barrel. Press {action} at the fire, then {action} again when the meat is golden brown. Put the cooked meat on my table for coins.",
  },
  iceSawing: {
    name: "Ice Sawyer",
    marker: "iceSawyerSpawn",
    speech: "Press {action} at a saw mark on the ice and follow the dotted line to its end within 12 seconds. Load your ice blocks on my sled for coins.",
  },
  brewing: {
    name: "Brewer",
    marker: "brewerSpawn",
    speech:
      "Take malt from the sacks. Press {action} at the kettle, then release each whistling valve with {action} before the gauge is full. Load your barrels of ale on my cart for coins.",
  },
};

export const JOB_NPC_NAMES: readonly string[] = JOB_IDS.map((job) => JOB_NPCS[job].name);

/** How long the speech bubble of a job NPC shows (ms). */
export const SPEECH_MS = 6000;

/** Where the job NPCs of a map stand: in the center of the tiles with their marker (fisher spawn, ...). */
export function mapJobNpcs(map: GameMap): { job: JobId; x: number; y: number }[] {
  return map.markers.flatMap((m) => {
    const job = JOB_IDS.find((j) => JOB_NPCS[j].marker === m.type);
    return job ? [{ job, x: tileCenter(m.tileX), y: tileCenter(m.tileY) }] : [];
  });
}

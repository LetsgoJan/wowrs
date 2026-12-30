import { TILE_SIZE } from "../constants";
import type { GameMap } from "../map";
import { TOWN_MAP } from "../maps";
import { CREW_INFO, CREW_JOBS, type CrewJobId } from "./jobs";

/** Where a crew job begins (see Crew jobs in docs/DESIGN.md): E at this thing waits for others, or starts with who waits. */
export interface CrewPlace {
  x: number;
  y: number;
  radius: number;
  /** What E does there: "Press E to <this>". */
  verb: string;
  /** The place it stands on (see sceneryPlaces.ts). */
  at: string;
}

const place = (tileX: number, tileY: number, radius: number, verb: string, at: string): CrewPlace => ({ x: (tileX + 0.5) * TILE_SIZE, y: (tileY + 0.5) * TILE_SIZE, radius, verb, at });

export const CREW_PLACES: Record<CrewJobId, CrewPlace> = {
  net: place(106, 1003, 24, "take an end of the long net", "Net mender"),
  tusker: place(548, 898, 24, "lure the old boar", "Lumber camp"),
  waves: place(1031, 309.5, 38, "go blasting in the mine", "Abandoned mine"),
  hammers: place(589.5, 354, 58, "strike the great anvil", "Old forge"),
  backburn: place(89, 494, 13, "light a torch and burn the steppe", "Firebreak"),
  whip: place(1528, 108, 9, "tie yourself to the rope", "Black pond"),
  lanterns: place(1526, 989, 11, "keep the lanterns up", "Old watchtower"),
};

/** The hint at a place, for a player that waits there or not, with so many that wait. */
export function crewHint(job: CrewJobId, waiting: number, iWait: boolean): string {
  const others = waiting - (iWait ? 1 : 0);
  if (!iWait) return `Press {action} to ${CREW_PLACES[job].verb}${others > 0 ? ` (${others} waiting)` : " (2 to 4 players)"}`;
  return others > 0 ? `Press {action} to begin with the ${waiting} of you` : "You wait for somebody to join. Walk away to stop";
}

/** The names above the places. */
export function crewLabels(map: GameMap): { text: string; x: number; y: number }[] {
  if (map !== TOWN_MAP) return [];
  return CREW_JOBS.map((job) => ({ text: CREW_INFO[job].name, x: CREW_PLACES[job].x, y: CREW_PLACES[job].y - CREW_PLACES[job].radius - 24 }));
}

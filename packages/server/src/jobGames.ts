import type { GameMap, JobId } from "@wowrs/shared";
import type { JobFactory, WorkSpot } from "./jobs";

/**
 * The minigame of every job and where its work spots are on a map. Filled in job by job (see
 * Jobs in docs/DESIGN.md); a job without a factory cannot be started yet.
 */
export const JOB_FACTORIES: Partial<Record<JobId, JobFactory>> = {};

/** The work spots of a map. */
export function workSpots(_map: GameMap): WorkSpot[] {
  return [];
}

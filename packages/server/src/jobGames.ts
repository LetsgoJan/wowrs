import { mapWorkObjects, type GameMap, type JobId } from "@wowrs/shared";
import type { JobFactory, WorkSpot } from "./jobs";

/**
 * The minigame of every job and where its work spots are on a map. Filled in job by job (see
 * Jobs in docs/DESIGN.md); a job without a factory cannot be started yet.
 */
export const JOB_FACTORIES: Partial<Record<JobId, JobFactory>> = {};

/** The work spots of a map: its work objects (choppable trees, ore rocks, ...). */
export function workSpots(map: GameMap): WorkSpot[] {
  return mapWorkObjects(map).map(({ job, x, y, radius }) => ({ job, x, y, radius }));
}

import { tileCenter } from "./map";

/** The barracks in the starter town (see Barracks in docs/DESIGN.md), with the Captain. */

export const CAPTAIN = "Captain";
/** Where the Captain stands, on the map of the inside of the barracks: behind the desk. */
export const CAPTAIN_PLACE = { x: tileCenter(5), y: tileCenter(2), radius: 10 };

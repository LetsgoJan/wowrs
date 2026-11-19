import { decodeRle, parseMap, type GameMap } from "./map";
import { MAP_HEIGHT, MAP_RLE, MAP_WIDTH } from "./mapData";

/** The game world, generated from docs/map.png. */
export const WORLD_MAP: GameMap = parseMap(MAP_WIDTH, MAP_HEIGHT, decodeRle(MAP_RLE));

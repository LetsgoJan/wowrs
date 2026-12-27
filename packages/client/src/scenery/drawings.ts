import type { SceneryType } from "@prymoris/shared";
import { BUILT, YARD, type Drawing } from "./built";
import { SEA } from "./sea";
import { STONES } from "./stone";
import { BONES, WILD } from "./wild";

/** How every type of scenery is drawn. `smoke` is only what moves. */
export const DRAWINGS = { ...BUILT, ...YARD, ...SEA, ...STONES, ...WILD, ...BONES, smoke: { reach: 4, draw: () => {} } } as unknown as Record<SceneryType, Drawing>;

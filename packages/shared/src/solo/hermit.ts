import type { CombatStyle } from "../combatStyles";
import type { Element } from "../elements";
import type { Mover } from "../movement";
import { ARENA_MIDDLE, insideArena } from "./arenas";

/** The Tide Hermit (see Solo bosses in docs/DESIGN.md): its houses, and the sea that comes up over the beach. */

export const HERMIT_HOUSES = {
  hull: { name: "The boat", element: "nature", style: "ranged", radius: 48 },
  cannon: { name: "The cannon", element: "fire", style: "magic", radius: 44 },
  conch: { name: "The conch", element: "water", style: "magic", radius: 46 },
  whale: { name: "The whale skull", element: "water", style: "melee", radius: 58 },
} as const satisfies Record<string, { name: string; element: Element; style: CombatStyle; radius: number }>;
export type HermitHouse = keyof typeof HERMIT_HOUSES;
export const HERMIT_HOUSE_IDS = Object.keys(HERMIT_HOUSES) as HermitHouse[];

/** The sea takes this long to come up or to go down (ms). */
export const TIDE_MOVES_MS = 2500;

export interface Tide {
  high: boolean;
  from: number;
}

/** How high the sea is: 0 is low, 1 is high. */
export function tideLevel(tide: Tide, timeMs: number): number {
  const part = Math.min(1, Math.max(0, (timeMs - tide.from) / TIDE_MOVES_MS));
  const smooth = part * part * (3 - 2 * part);
  return tide.high ? smooth : 1 - smooth;
}

/** Where the water begins (y) at this x. */
export function waterline(x: number, level: number): number {
  return ARENA_MIDDLE.y + 215 - level * 210 + Math.sin((x - ARENA_MIDDLE.x + 360) * 0.013 + 1) * 24;
}

/** No player gets into the water: it stops at the edge, and the sea that comes up pushes it ahead. The server and the prediction of the client both do this. */
export function keepAshore(player: Mover, tide: Tide, timeMs: number): void {
  const most = () => waterline(player.x, tideLevel(tide, timeMs)) - player.radius;
  if (player.y <= most()) return;
  Object.assign(player, insideArena("hermit", player.x, most(), player.radius));
  player.y = Math.min(player.y, most()); // the edge of the arena can move it aside, to where the water is higher
  player.vy = Math.min(0, player.vy);
}

/** A wave runs up the beach this fast (units per second), with a low part to pass through. */
export const BREAKER_SPEED = 230;
export const BREAKER_LOW = 52;

import { TILE_SIZE } from "../constants";
import type { GameMap } from "../map";
import { TOWN_MAP } from "../maps";
import { SOLO_BOSS_NAMES, SOLO_BOSSES, type SoloBoss } from "./arenas";

/** The things in the world where the solo bosses begin (see Solo bosses in docs/DESIGN.md). E there brings the player to the arena. */
export interface SoloPlace {
  x: number;
  y: number;
  radius: number;
  hint: string;
  /** How long E has to be held (ms; nothing: a press is enough). */
  holdMs?: number;
  /** Shown above it. */
  label: string;
  /** The label only shows to who stands in front of it. */
  secret?: true;
}

const place = (tileX: number, tileY: number, radius: number, more: Omit<SoloPlace, "x" | "y" | "radius">): SoloPlace => ({ x: (tileX + 0.5) * TILE_SIZE, y: (tileY + 0.5) * TILE_SIZE, radius, ...more });

export const HOLD_MS = 3000;

export const SOLO_PLACES: Record<SoloBoss, SoloPlace> = {
  hermit: place(1868, 669, 26, { hint: "Hold {action} to turn the boat over", holdMs: 1000, label: `${SOLO_BOSS_NAMES.hermit} (50)` }),
  wire: place(814, 120, 18, { hint: "Hold {action} to touch the iron rod", holdMs: HOLD_MS, label: `${SOLO_BOSS_NAMES.wire} (90)` }),
  bones: place(1404, 443, 34, { hint: "Press {action} to look at your bones", label: "The Bone Pit" }),
  hour: place(1158, 131, 16, { hint: "Hold {action} to reach into the dark", holdMs: HOLD_MS, label: `${SOLO_BOSS_NAMES.hour} (100)`, secret: true }),
};

/** The names above the places that everybody sees. */
export function soloLabels(map: GameMap): { text: string; x: number; y: number }[] {
  if (map !== TOWN_MAP) return [];
  return SOLO_BOSSES.map((boss) => SOLO_PLACES[boss]).filter((p) => !p.secret).map((p) => ({ text: p.label, x: p.x, y: p.y - p.radius - 24 }));
}
/** The name of a secret place for who stands this close to it, or null. */
export function secretLabelNear(map: GameMap, x: number, y: number, range = 60): string | null {
  if (map !== TOWN_MAP) return null;
  return SOLO_BOSSES.map((boss) => SOLO_PLACES[boss]).find((p) => p.secret && Math.hypot(p.x - x, p.y - y) <= p.radius + range)?.label ?? null;
}

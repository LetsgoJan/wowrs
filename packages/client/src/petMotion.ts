import { PET_FOLLOW_DISTANCE } from "@prymoris/shared";

/**
 * How pets follow their player (see Pets in docs/DESIGN.md), only for drawing: a pet floats PET_FOLLOW_DISTANCE
 * behind its player and catches up smoothly; standing still, it bobs up and down a little.
 */

/** How fast a pet catches up: after this time (ms) it has made about 63% of the way to its place. */
const CATCH_UP_MS = 160;
/** A pet further than this from its player (a teleport, a respawn) is put behind it at once. */
const SNAP_DISTANCE = 200;
/** Bobbing while standing still: how far up and down (units) and how long one bob takes (ms). */
const BOB_HEIGHT = 2;
const BOB_PERIOD_MS = 1400;
/** From this speed (units per second) a pet does not bob any more. */
const BOB_UNTIL_SPEED = 40;

export interface PetPose {
  x: number;
  /** Where it is, without the bobbing. */
  y: number;
  /** How far it bobs up now (units, added to y when drawing: negative is up). */
  bob: number;
  /** The way it faces: the way it last moved (radians, 0 is east). */
  angle: number;
}

interface Pet {
  x: number;
  y: number;
  angle: number;
  /** Its speed, smoothed (units per second). */
  speed: number;
  timeMs: number;
}

/** The place behind a player, the way it came from: PET_FOLLOW_DISTANCE from it, on the line to `from`. */
function placeBehind(ownerX: number, ownerY: number, fromX: number, fromY: number): { x: number; y: number } {
  const dx = fromX - ownerX;
  const dy = fromY - ownerY;
  const d = Math.hypot(dx, dy);
  // Right on the player: below and to the left of it.
  if (d < 0.001) return { x: ownerX - PET_FOLLOW_DISTANCE * Math.SQRT1_2, y: ownerY + PET_FOLLOW_DISTANCE * Math.SQRT1_2 };
  return { x: ownerX + (dx / d) * PET_FOLLOW_DISTANCE, y: ownerY + (dy / d) * PET_FOLLOW_DISTANCE };
}

export class PetFollower {
  private pets = new Map<string, Pet>();

  /** Where the pet of player `id`, at (ownerX, ownerY), is at timeMs. */
  update(id: string, ownerX: number, ownerY: number, timeMs: number): PetPose {
    let pet = this.pets.get(id);
    if (!pet || Math.hypot(pet.x - ownerX, pet.y - ownerY) > SNAP_DISTANCE) {
      const start = placeBehind(ownerX, ownerY, ownerX, ownerY);
      pet = { ...start, angle: Math.atan2(ownerY - start.y, ownerX - start.x), speed: 0, timeMs };
      this.pets.set(id, pet);
    }
    const dt = Math.max(0, timeMs - pet.timeMs);
    pet.timeMs = timeMs;
    const target = placeBehind(ownerX, ownerY, pet.x, pet.y);
    const share = 1 - Math.exp(-dt / CATCH_UP_MS);
    const mx = (target.x - pet.x) * share;
    const my = (target.y - pet.y) * share;
    pet.x += mx;
    pet.y += my;
    const moved = Math.hypot(mx, my);
    if (moved > 0.05) pet.angle = Math.atan2(my, mx);
    if (dt > 0) pet.speed += ((moved / dt) * 1000 - pet.speed) * share;
    const still = Math.max(0, 1 - pet.speed / BOB_UNTIL_SPEED);
    const bob = -BOB_HEIGHT * still * (0.5 + 0.5 * Math.sin((timeMs / BOB_PERIOD_MS) * Math.PI * 2));
    return { x: pet.x, y: pet.y, bob, angle: pet.angle };
  }

  /** Forgets the pets of players that are no longer there or put their pet away. */
  keepOnly(ids: Iterable<string>): void {
    const keep = new Set(ids);
    for (const id of this.pets.keys()) if (!keep.has(id)) this.pets.delete(id);
  }
}

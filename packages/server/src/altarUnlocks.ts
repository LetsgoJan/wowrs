import { type GameMap, type Element, ALTAR_UNLOCK_MS, COMBAT_CONTACT_TOLERANCE, mapAltars, touchesAltar } from "@prymoris/shared";
import type { Ball } from "./ball";
import type { World } from "./world";

/** A player is walking while holding any movement key, even when it does not move (e.g. against a wall). */
export function isWalking(ball: Ball): boolean {
  const { up, down, left, right } = ball.input;
  return up || down || left || right;
}

/** Players unlock elemental spells by standing still at their altars (see Elemental spells in docs/DESIGN.md). */
export class AltarUnlocks {
  private altars: { x: number; y: number; radius: number; element: Element }[];

  constructor(
    map: GameMap,
    private world: Pick<World, "hasBall" | "unlockSpell" | "tell">,
  ) {
    this.altars = mapAltars(map);
  }

  /**
   * Players that stand still against the altar of a spell they have not unlocked start unlocking it; it stops when
   * they no longer touch it (walking or damage stop it elsewhere). See finish.
   */
  start(players: readonly Ball[]): void {
    for (const p of players) {
      const altar = this.altars.find((a) => !p.unlockedSpells.has(a.element) && touchesAltar(p.x, p.y, p.radius, a.x, a.y, COMBAT_CONTACT_TOLERANCE));
      if (p.unlocking && p.unlocking.element !== altar?.element) this.stop(p);
      if (altar && !p.unlocking && !isWalking(p)) p.unlocking = { element: altar.element, ms: 0, fromSeq: p.steps?.at(-1)?.seq ?? p.inputSeq };
    }
  }

  /** After the damage of a tick: the unlocks that were not stopped go on, and those that took long enough unlock their spell. */
  finish(players: readonly Ball[], dtMs: number): void {
    for (const p of players) {
      if (!p.unlocking || !this.world.hasBall(p.id)) continue;
      p.unlocking.ms += dtMs;
      if (p.unlocking.ms < ALTAR_UNLOCK_MS) continue;
      this.world.unlockSpell(p.id, p.unlocking.element);
      delete p.unlocking;
    }
  }

  /** Stops an unlock that was going on, and tells the player why it failed. */
  stop(p: Ball): void {
    if (!p.unlocking) return;
    delete p.unlocking;
    this.world.tell(p.id, "Stand still at the altar, without taking damage, to unlock its spell.");
  }
}

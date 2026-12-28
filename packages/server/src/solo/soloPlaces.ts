import { JOB_START_RANGE, SOLO_BOSSES, SOLO_PLACES, type SoloBoss } from "@prymoris/shared";
import type { Ball } from "../ball";
import { distanceToSpot } from "../jobs";
import type { Quest, QuestAction, QuestWorld } from "../quests";

/** The bosses that can be fought already. */
const BUILT: ReadonlySet<SoloBoss> = new Set(["hermit", "bones", "wire"]);

/**
 * The things in the world where the solo bosses begin (see Solo bosses in docs/DESIGN.md). E there, held for some of
 * them, brings the player to the arena; at the Bone Pit it opens the window of the bones.
 */
export class SoloPlaces implements Quest {
  /** Who holds the action key, at which place, and for how long already (ms). */
  private holding = new Map<string, { boss: SoloBoss; ms: number }>();

  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}
  defeated(): void {}

  actions(player: Ball): QuestAction[] {
    if (player.crossing) return [];
    return SOLO_BOSSES.filter((boss) => BUILT.has(boss)).map((boss) => ({ place: SOLO_PLACES[boss], hint: SOLO_PLACES[boss].hint, act: () => this.act(player, boss) }));
  }

  private act(player: Ball, boss: SoloBoss): void {
    if (boss === "bones") this.world.tell(player.id, { type: "bonePit", bones: structuredClone(player.bones ?? {}), open: true });
    else this.holding.set(player.id, { boss, ms: 0 });
  }

  released(player: Ball): void {
    this.stop(player.id);
  }

  private stop(id: string): void {
    this.holding.delete(id);
    delete this.world.ball(id)?.holding;
  }

  tick(dtMs: number): void {
    for (const [id, hold] of this.holding) {
      const player = this.world.ball(id);
      const place = SOLO_PLACES[hold.boss];
      if (!player || player.crossing || player.watching || distanceToSpot(player, place) > JOB_START_RANGE) {
        this.stop(id);
        continue;
      }
      hold.ms += dtMs;
      player.holding = Math.min(1, hold.ms / place.holdMs!);
      if (hold.ms < place.holdMs!) continue;
      this.stop(id);
      if (hold.boss !== "bones") this.world.enterBattle(id, { boss: hold.boss });
    }
  }
}

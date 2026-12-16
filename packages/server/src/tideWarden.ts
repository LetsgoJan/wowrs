import { DROWNED_SAILOR, TIDE_WARDEN, WARDEN_PLACE, perElement, xpForLevel, type CalledNpcType, type Stats } from "@wowrs/shared";
import type { Ball } from "./ball";
import type { QuestWorld } from "./quests";

/**
 * The fight at the end of "The Drowned Bell" (see Quests in docs/DESIGN.md). Ringing the bell on
 * the cape calls the Tide Warden out of the sea. He has three phases; between them he hides behind
 * a shield of water that only breaks when somebody rings the bell again.
 */

function waterStats(maxHealth: number, attack: number, level: number): Stats {
  return { maxHealth, regenPercent: 5, armour: 0, attack, elementXp: { ...perElement(0), water: xpForLevel(level) } };
}

/** His attack (per second) and how much slower the player he chases walks, per phase. */
export const WARDEN_PHASES = [
  { attack: 14, aggroSlowPercent: 0 },
  { attack: 17, aggroSlowPercent: 0 },
  { attack: 20, aggroSlowPercent: 25 },
] as const;

export const WARDEN_TYPE: CalledNpcType = {
  name: TIDE_WARDEN,
  radius: WARDEN_PLACE.radius,
  element: "water",
  stats: waterStats(1400, WARDEN_PHASES[0].attack, 35),
  speed: 150,
  aggroRange: 400,
  leashRange: 700,
  race: "seaMonster",
};

/** The sailors that come out of the sea each time he puts up his shield, and where (units from him). */
export const SAILOR_TYPE: CalledNpcType = {
  name: DROWNED_SAILOR,
  radius: 9,
  element: "water",
  stats: waterStats(90, 5, 15),
  speed: 130,
  aggroRange: 400,
  leashRange: 700,
  race: "seaMonster",
};
const SAILOR_PLACES = [-45, 45];

/** Players this near to him are told what happens, and share in the victory. */
export const WARDEN_RANGE = 700;
/** He goes back into the sea when there was no player within WARDEN_RANGE for this long (ms). */
export const WARDEN_WAITS_MS = 15_000;

export class TideWarden {
  private world: QuestWorld;
  private id: string | null = null;
  private sailors: string[] = [];
  /** The phase he is in: an index in WARDEN_PHASES. */
  private phase = 0;
  private aloneMs = 0;

  constructor(world: QuestWorld) {
    this.world = world;
  }

  private ball(): Ball | undefined {
    return this.id === null ? undefined : this.world.ball(this.id);
  }

  isHere(): boolean {
    return this.ball() !== undefined;
  }

  isShielded(): boolean {
    return this.ball()?.shielded === true;
  }

  is(npc: Ball): boolean {
    return npc.id === this.id;
  }

  /** The bell rings: he comes, or his shield breaks and his next phase begins. */
  ring(): void {
    const warden = this.ball();
    if (!warden) {
      this.id = this.world.callNpc(WARDEN_TYPE, WARDEN_PLACE.x, WARDEN_PLACE.y);
      this.phase = 0;
      this.aloneMs = 0;
      this.tellAll("The sea stands up. The Tide Warden has heard the bell!");
    } else if (warden.shielded) {
      delete warden.shielded;
      this.phase++;
      warden.attack = WARDEN_PHASES[this.phase].attack;
      if (warden.brain) warden.brain.aggroSlowPercent = WARDEN_PHASES[this.phase].aggroSlowPercent;
      this.tellAll("The shield of water breaks!");
    }
  }

  /** The players that share in the victory when he is defeated. */
  playersNear(): Ball[] {
    return this.world.playersNear(this.ball() ?? WARDEN_PLACE, WARDEN_RANGE);
  }

  /** He is gone (defeated, or back in the sea), and the sailors with him. */
  leave(): void {
    for (const id of [...this.sailors, ...(this.id === null ? [] : [this.id])]) this.world.remove(id);
    this.sailors = [];
    this.id = null;
  }

  tick(dtMs: number): void {
    const warden = this.ball();
    if (!warden) return;
    this.aloneMs = this.playersNear().length === 0 ? this.aloneMs + dtMs : 0;
    if (this.aloneMs >= WARDEN_WAITS_MS) {
      this.leave();
      return;
    }
    // After each part of his health but the last he puts up his shield.
    const phasesLeft = WARDEN_PHASES.length - 1 - this.phase;
    if (!warden.shielded && phasesLeft > 0 && warden.health <= (warden.maxHealth * phasesLeft) / WARDEN_PHASES.length) {
      warden.shielded = true;
      for (const dx of SAILOR_PLACES) this.sailors.push(this.world.callNpc(SAILOR_TYPE, warden.x + dx, warden.y));
      this.tellAll("Water closes around the Tide Warden. Only the bell can reach him there.");
    }
    // Behind his shield he does not get health back.
    if (warden.shielded) warden.msSinceDamage = 0;
  }

  private tellAll(text: string): void {
    for (const player of this.playersNear()) this.world.tell(player.id, { type: "questNews", text });
  }
}

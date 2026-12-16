import {
  DEEP_CRAWLER,
  DROWNED_SAILOR,
  LANDING_PLACES,
  TIDE_BRUTE,
  TIDE_WARDEN,
  VILLAGE_PLACE,
  WARDEN_PLACE,
  perElement,
  xpForLevel,
  type CalledNpcType,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import type { QuestWorld } from "./quests";

/**
 * The attack on the fishing village in "Forty Paces" (see Quests in docs/DESIGN.md). First the sea
 * monsters come out of the water, then the Tide Warden. He has three phases; between them he hides
 * behind a shield of water, that holds as long as the Drowned Sailors he called are there.
 */

/** They come for whoever is in the village, and do not let go easily. */
const AGGRO_RANGE = 650;
const LEASH_RANGE = 1100;

function seaMonster(name: string, radius: number, maxHealth: number, attack: number, level: number, speed: number): CalledNpcType {
  return {
    name,
    radius,
    element: "water",
    stats: { maxHealth, regenPercent: 5, armour: 0, attack, elementXp: { ...perElement(0), water: xpForLevel(level) } },
    speed,
    aggroRange: AGGRO_RANGE,
    leashRange: LEASH_RANGE,
    race: "seaMonster",
  };
}

/** His attack (per second) and how much slower the player he chases walks, per phase. */
export const WARDEN_PHASES = [
  { attack: 14, aggroSlowPercent: 0 },
  { attack: 17, aggroSlowPercent: 0 },
  { attack: 20, aggroSlowPercent: 25 },
] as const;

export const WARDEN_TYPE = seaMonster(TIDE_WARDEN, WARDEN_PLACE.radius, 1200, WARDEN_PHASES[0].attack, 35, 150);
export const SAILOR_TYPE = seaMonster(DROWNED_SAILOR, 9, 90, 5, 15, 130);
export const CRAWLER_TYPE = seaMonster(DEEP_CRAWLER, 9, 170, 8, 21, 140);
export const BRUTE_TYPE = seaMonster(TIDE_BRUTE, 14, 330, 12, 25, 110);
export const SEA_MONSTER_TYPES: readonly CalledNpcType[] = [WARDEN_TYPE, SAILOR_TYPE, CRAWLER_TYPE, BRUTE_TYPE];

/** The first wave, one at each of LANDING_PLACES. */
export const FIRST_WAVE = [CRAWLER_TYPE, SAILOR_TYPE, BRUTE_TYPE, SAILOR_TYPE] as const;
/** The quiet between the first wave and the Tide Warden (ms). */
export const QUIET_MS = 12_000;

/** Where the sailors come when he puts up his shield (units from him). */
const SAILOR_PLACES = [-45, 45];

/** Players this near to the village (or to the Tide Warden) are told what happens, and share in the victory. */
export const ATTACK_RANGE = 900;
/** The sea takes everything back when there was no player within ATTACK_RANGE for this long (ms). */
export const SEA_WAITS_MS = 15_000;

export class VillageAttack {
  private stage: "none" | "wave" | "quiet" | "warden" = "none";
  /** The monsters that are there now, without the Tide Warden. */
  private monsters: string[] = [];
  private wardenId: string | null = null;
  /** The phase he is in: an index in WARDEN_PHASES. */
  private phase = 0;
  private quietMs = 0;
  private aloneMs = 0;
  private world: QuestWorld;
  private onEnd: (victors: Ball[]) => void;

  /** `onEnd`: the attack is over; `victors` share in the victory (nobody when the sea went back by itself). */
  constructor(world: QuestWorld, onEnd: (victors: Ball[]) => void) {
    this.world = world;
    this.onEnd = onEnd;
  }

  isOn(): boolean {
    return this.stage !== "none";
  }

  start(): void {
    if (this.isOn()) return;
    this.stage = "wave";
    this.aloneMs = 0;
    this.monsters = FIRST_WAVE.map((type, i) => this.world.callNpc(type, LANDING_PLACES[i].x, LANDING_PLACES[i].y));
    this.tellAll("The sea stands higher than it should. Something walks out of it.");
  }

  tick(dtMs: number): void {
    if (!this.isOn()) return;
    this.aloneMs = this.playersNear().length === 0 ? this.aloneMs + dtMs : 0;
    if (this.aloneMs >= SEA_WAITS_MS) {
      this.end([]);
      return;
    }
    this.monsters = this.monsters.filter((id) => this.world.ball(id) !== undefined);
    if (this.stage === "wave" && this.monsters.length === 0) {
      this.stage = "quiet";
      this.quietMs = 0;
      this.tellAll("It is quiet. The water draws back from the pier, a long way.");
    } else if (this.stage === "quiet") {
      this.quietMs += dtMs;
      if (this.quietMs >= QUIET_MS) this.callWarden();
    } else if (this.stage === "warden") {
      this.tickWarden();
    }
  }

  private callWarden(): void {
    this.stage = "warden";
    this.phase = 0;
    this.wardenId = this.world.callNpc(WARDEN_TYPE, WARDEN_PLACE.x, WARDEN_PLACE.y);
    this.tellAll("Then all of it comes back at once. The Tide Warden has come for the village.");
  }

  private warden(): Ball | undefined {
    return this.wardenId === null ? undefined : this.world.ball(this.wardenId);
  }

  private tickWarden(): void {
    const warden = this.warden();
    if (!warden) return;
    const phasesLeft = WARDEN_PHASES.length - 1 - this.phase;
    if (!warden.shielded && phasesLeft > 0 && warden.health <= (warden.maxHealth * phasesLeft) / WARDEN_PHASES.length) {
      warden.shielded = true;
      for (const dx of SAILOR_PLACES) this.monsters.push(this.world.callNpc(SAILOR_TYPE, warden.x + dx, warden.y));
      this.tellAll("Water closes around the Tide Warden. The drowned stand up for him.");
    } else if (warden.shielded && this.monsters.length === 0) {
      delete warden.shielded;
      this.phase++;
      warden.attack = WARDEN_PHASES[this.phase].attack;
      if (warden.brain) warden.brain.aggroSlowPercent = WARDEN_PHASES[this.phase].aggroSlowPercent;
      this.tellAll("The water around the Tide Warden falls down.");
    }
    // Behind his shield he does not get health back.
    if (warden.shielded) warden.msSinceDamage = 0;
  }

  /** An NPC was defeated; when it is the Tide Warden the attack is over. */
  defeated(npc: Ball): void {
    if (npc.id !== this.wardenId) return;
    const victors = [...new Set([npc, VILLAGE_PLACE].flatMap((at) => this.world.playersNear(at, ATTACK_RANGE)))];
    for (const { id } of victors) this.world.tell(id, { type: "questNews", text: "The Tide Warden falls apart into salt water. Nobody in the village makes a sound." });
    this.end(victors);
  }

  private end(victors: Ball[]): void {
    for (const id of [...this.monsters, ...(this.wardenId === null ? [] : [this.wardenId])]) this.world.remove(id);
    this.monsters = [];
    this.wardenId = null;
    this.stage = "none";
    this.onEnd(victors);
  }

  private playersNear(): Ball[] {
    const warden = this.warden();
    return [...new Set([VILLAGE_PLACE, ...(warden ? [warden] : [])].flatMap((at) => this.world.playersNear(at, ATTACK_RANGE)))];
  }

  private tellAll(text: string): void {
    for (const player of this.playersNear()) this.world.tell(player.id, { type: "questNews", text });
  }
}

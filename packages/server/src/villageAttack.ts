import {
  DEEP_CRAWLER,
  DROWNED_SAILOR,
  LANDING_PLACES,
  MOVE_SPEED,
  TIDE_BRUTE,
  TIDE_WARDEN,
  VILLAGE_PLACE,
  WARDEN_PLACE,
  addItem,
  emptyInventory,
  perElement,
  xpForLevel,
  type CalledNpcType,
  type Element,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import { STEP } from "./fortyPacesState";
import type { Quest, QuestWorld } from "./quests";

/**
 * The attack on the fishing village in "Forty Paces" (see Quests in docs/DESIGN.md). First the sea
 * monsters come out of the water, then the Tide Warden. He has three phases; between them he hides
 * behind a shield of water, that holds as long as the Drowned Sailors he called are there. It is a
 * private battle: one player fights it, in a copy of the map where nobody else is (see Game).
 */

/** They come for whoever is in the village, and do not let go easily. */
const AGGRO_RANGE = 650;
const LEASH_RANGE = 1100;

function seaMonster(name: string, radius: number, maxHealth: number, attack: number, level: number, speed: number, element: Element = "water"): CalledNpcType {
  return {
    name,
    radius,
    element,
    stats: { maxHealth, regenPercent: 5, armour: 0, attack, elementXp: { ...perElement(0), [element]: xpForLevel(level) } },
    speed,
    aggroRange: AGGRO_RANGE,
    leashRange: LEASH_RANGE,
    race: "seaMonster",
  };
}

/** His attack (per second) and how much slower the player he chases walks, per phase. */
export const WARDEN_PHASES = [
  { attack: 65, aggroSlowPercent: 0 },
  { attack: 95, aggroSlowPercent: 0 },
  { attack: 130, aggroSlowPercent: 25 },
] as const;

export const WARDEN_TYPE = seaMonster(TIDE_WARDEN, WARDEN_PLACE.radius, 4200, WARDEN_PHASES[0].attack, 75, 150);
export const SAILOR_TYPE = seaMonster(DROWNED_SAILOR, 9, 400, 27, 48, 130);
/**
 * The sailors that the Tide Warden calls. They are lava: nature is the best element against him, but the worst
 * against them. They are faster than a player, so nobody outruns them.
 */
export const WARDEN_SAILOR_TYPE = seaMonster(DROWNED_SAILOR, 9, 400, 27, 48, MOVE_SPEED * 1.15, "lava");
export const CRAWLER_TYPE = seaMonster(DEEP_CRAWLER, 9, 900, 50, 54, 140);
export const BRUTE_TYPE = seaMonster(TIDE_BRUTE, 14, 1700, 65, 60, 110);
export const SEA_MONSTER_TYPES: readonly CalledNpcType[] = [WARDEN_TYPE, SAILOR_TYPE, WARDEN_SAILOR_TYPE, CRAWLER_TYPE, BRUTE_TYPE];

/** The chance that the Tide Warden leaves a Water Talisman, every time he is beaten. */
export const TALISMAN_CHANCE = 1 / 1000;

/** The first wave, one at each of LANDING_PLACES. */
export const FIRST_WAVE = [CRAWLER_TYPE, SAILOR_TYPE, BRUTE_TYPE, SAILOR_TYPE] as const;
/** The quiet between the first wave and the Tide Warden (ms). */
export const QUIET_MS = 12_000;

/** Where the sailors come when he puts up his shield (units from him). */
const SAILOR_PLACES = [-45, 45];

/** The player has to stay this near to the village, or to the Tide Warden (units). */
export const ATTACK_RANGE = 900;
/** The sea takes everything back when the player is not within ATTACK_RANGE for this long (ms). */
export const SEA_WAITS_MS = 5000;

export class VillageAttack implements Quest {
  private stage: "none" | "wave" | "quiet" | "warden" = "none";
  /** The monsters that are there now, without the Tide Warden. */
  private monsters: string[] = [];
  private wardenId: string | null = null;
  /** The phase he is in: an index in WARDEN_PHASES. */
  private phase = 0;
  private quietMs = 0;
  private awayMs = 0;
  private world: QuestWorld;
  private playerId: string;

  constructor(world: QuestWorld, playerId: string) {
    this.world = world;
    this.playerId = playerId;
  }

  /** There are no people in the village during the attack, and nothing to do but fight. */
  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }

  isOn(): boolean {
    return this.stage !== "none";
  }

  start(): void {
    if (this.isOn()) return;
    this.stage = "wave";
    this.monsters = FIRST_WAVE.map((type, i) => this.world.callNpc(type, LANDING_PLACES[i].x, LANDING_PLACES[i].y));
    const s = this.player()?.quests?.fortyPaces;
    const first = s?.step === STEP.haul && !s.attacked;
    this.tell(`${first ? "There are voices behind the shutters. " : ""}The sea stands higher than it should. Something walks out of it.`);
    if (first) s.attacked = true;
  }

  tick(dtMs: number): void {
    if (!this.isOn()) return;
    this.awayMs = this.playerIsNear() ? 0 : this.awayMs + dtMs;
    if (this.awayMs >= SEA_WAITS_MS) {
      this.tell("Behind you the sea goes back to where it belongs.");
      this.end();
      return;
    }
    this.monsters = this.monsters.filter((id) => this.world.ball(id) !== undefined);
    if (this.stage === "wave" && this.monsters.length === 0) {
      this.stage = "quiet";
      this.quietMs = 0;
      this.tell("It is quiet. The water draws back from the pier, a long way.");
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
    this.tell("Then all of it comes back at once. The Tide Warden has come for the village.");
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
      for (const dx of SAILOR_PLACES) this.monsters.push(this.world.callNpc(WARDEN_SAILOR_TYPE, warden.x + dx, warden.y));
      this.tell("Water closes around the Tide Warden. The drowned stand up for him.");
    } else if (warden.shielded && this.monsters.length === 0) {
      delete warden.shielded;
      this.phase++;
      warden.attack = WARDEN_PHASES[this.phase].attack;
      if (warden.brain) warden.brain.aggroSlowPercent = WARDEN_PHASES[this.phase].aggroSlowPercent;
      this.tell("The water around the Tide Warden falls down.");
    }
    // Behind his shield he does not get health back.
    if (warden.shielded) warden.msSinceDamage = 0;
  }

  /** An NPC was defeated; when it is the Tide Warden the player won. */
  defeated(npc: Ball): void {
    if (npc.id !== this.wardenId) return;
    this.tell("The Tide Warden falls apart into salt water. Nobody in the village makes a sound.");
    const s = this.player()?.quests?.fortyPaces;
    if (s?.step === STEP.haul) s.step = STEP.confession;
    if (this.world.random() < TALISMAN_CHANCE) this.dropTalisman();
    this.end();
  }

  /** It goes into the inventory, or into the bank when that is full. */
  private dropTalisman(): void {
    const player = this.player();
    if (!player) return;
    if (addItem((player.inventory ??= emptyInventory()), "waterTalisman")) {
      this.tell("Something blue stays behind in the wet sand. You found a Water Talisman!");
    } else if (player.bank && addItem(player.bank, "waterTalisman")) {
      this.tell("You found a Water Talisman! Your inventory is full: it is in your bank.");
    } else {
      this.tell("The Tide Warden left a Water Talisman, but you have no room for it, and the sea takes it back.");
    }
  }

  private end(): void {
    for (const id of [...this.monsters, ...(this.wardenId === null ? [] : [this.wardenId])]) this.world.remove(id);
    this.monsters = [];
    this.wardenId = null;
    this.stage = "none";
  }

  private player(): Ball | undefined {
    return this.world.ball(this.playerId);
  }

  private playerIsNear(): boolean {
    const player = this.player();
    const warden = this.warden();
    return player !== undefined && [VILLAGE_PLACE, ...(warden ? [warden] : [])].some((at) => Math.hypot(player.x - at.x, player.y - at.y) <= ATTACK_RANGE);
  }

  private tell(text: string): void {
    this.world.tell(this.playerId, { type: "questNews", text });
  }
}

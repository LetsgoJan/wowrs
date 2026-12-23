import {
  DEEP_CRAWLER,
  DROWNED_SAILOR,
  HOMECOMING_SPOTS,
  LANDING_PLACES,
  MAUD,
  MAUD_DOOR,
  MELEE_INTERVAL_MS,
  MOVE_SPEED,
  TIDE_BRUTE,
  TIDE_WARDEN,
  WARDEN_PLACE,
  addItem,
  addToBank,
  emptyInventory,
  perElement,
  xpForLevel,
  type CalledNpcType,
  type Element,
} from "@wowrs/shared";
import type { Ball } from "./ball";
import { touching } from "./combat";
import { STEP } from "./fortyPacesState";
import type { Battle } from "./battle";
import type { QuestWorld } from "./quests";

/**
 * The attack on the fishing village in "Forty Paces" (see Quests in docs/DESIGN.md). First the sea
 * monsters come out of the water, then the Tide Warden. He has three phases; between them he hides
 * behind a shield of water, that holds as long as the Drowned Sailors he called are there. It is a
 * private battle: one player fights it, in a copy of the village that nothing can leave (see Game and BATTLE_MAP).
 * The first time the people of the village are there too: they fight along and soon die, and Maud runs into her house.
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

/** His attack (per swing) and how much slower the player he chases walks, per phase. */
export const WARDEN_PHASES = [
  { attack: 65, aggroSlowPercent: 0 },
  { attack: 95, aggroSlowPercent: 0 },
  { attack: 130, aggroSlowPercent: 25 },
] as const;

/** His health is that of one phase: every phase is a full health bar, and he never gets back health of a phase that is over. */
export const WARDEN_TYPE = seaMonster(TIDE_WARDEN, WARDEN_PLACE.radius, 1400, WARDEN_PHASES[0].attack, 75, 150);
/** The Drowned Sailors shoot (ranged) and the Deep Crawler casts (magic); the Tide Brute and the Tide Warden fight in melee. */
export const SAILOR_TYPE: CalledNpcType = { ...seaMonster(DROWNED_SAILOR, 9, 400, 27, 48, 130), style: "ranged" };
/**
 * The sailors that the Tide Warden calls. They are lava: nature is the best element against him, but the worst
 * against them. They are faster than a player, so nobody outruns them.
 */
export const WARDEN_SAILOR_TYPE: CalledNpcType = { ...seaMonster(DROWNED_SAILOR, 9, 400, 27, 48, MOVE_SPEED * 1.15, "lava"), style: "ranged" };
export const CRAWLER_TYPE: CalledNpcType = { ...seaMonster(DEEP_CRAWLER, 9, 900, 50, 54, 140), style: "magic" };
export const BRUTE_TYPE = seaMonster(TIDE_BRUTE, 14, 1700, 65, 60, 110);
export const SEA_MONSTER_TYPES: readonly CalledNpcType[] = [WARDEN_TYPE, SAILOR_TYPE, WARDEN_SAILOR_TYPE, CRAWLER_TYPE, BRUTE_TYPE];

/** The chance that the Tide Warden leaves a Water Talisman, every time he is beaten. */
export const TALISMAN_CHANCE = 1 / 80;

/** The first wave, one at each of LANDING_PLACES. */
export const FIRST_WAVE = [CRAWLER_TYPE, SAILOR_TYPE, BRUTE_TYPE, SAILOR_TYPE] as const;
/** The quiet between the first wave and the Tide Warden (ms). */
export const QUIET_MS = 12_000;

/** The people of the village are no fighters: their health, attack (per swing) and speed. */
export const VILLAGER = { health: 70, attack: 6, speed: 190 } as const;

/** Where the sailors come out of the sea when he puts up his shield: one on each side of the pier. */
const SAILOR_PLACES = LANDING_PLACES.slice(0, 2);

export class VillageAttack implements Battle {
  private stage: "none" | "wave" | "quiet" | "warden" = "none";
  /** The monsters that are there now, without the Tide Warden. */
  private monsters: string[] = [];
  private wardenId: string | null = null;
  /** The people of the village that still fight. */
  private villagers: string[] = [];
  /** The time until each of them swings again (ms); the monster it fights strikes back at the same moment. */
  private untilSwing = new Map<string, number>();
  /** Maud, until she is in her house. */
  private maudId: string | null = null;
  /** The phase he fights in: an index in WARDEN_PHASES. Behind his shield his ball is in the next one already. */
  private phase = 0;
  private quietMs = 0;
  private world: QuestWorld;
  private playerId: string;

  constructor(world: QuestWorld, playerId: string) {
    this.world = world;
    this.playerId = playerId;
  }

  /** There is nothing to do but fight. */
  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }

  isOn(): boolean {
    return this.stage !== "none";
  }

  /** The player is in the copy of the village. The first time the people that came home with it are there too. */
  prepare(): void {
    if (!this.isFirst()) return;
    for (const [name, { x, y }] of Object.entries(HOMECOMING_SPOTS)) {
      const id = this.world.spawnFriendly(name, x, y);
      if (name === MAUD) {
        this.maudId = id;
        continue;
      }
      const ball = this.world.ball(id)!;
      ball.maxHealth = ball.health = VILLAGER.health;
      this.villagers.push(id);
    }
  }

  /** Is this the first time that the sea comes for this player? */
  private isFirst(): boolean {
    const s = this.player()?.quests?.fortyPaces;
    return s?.step === STEP.haul && !s.attacked;
  }

  start(): void {
    if (this.isOn()) return;
    this.stage = "wave";
    this.monsters = FIRST_WAVE.map((type, i) => this.world.callNpc(type, LANDING_PLACES[i].x, LANDING_PLACES[i].y));
    this.tell(`The sea stands higher than it should. Something walks out of it${this.isFirst() ? ", and the village runs at it" : ""}.`);
    const s = this.player()?.quests?.fortyPaces;
    if (s?.step === STEP.haul) s.attacked = true;
  }

  tick(dtMs: number): void {
    if (!this.isOn()) return;
    this.tickMaud(dtMs);
    this.tickVillagers(dtMs);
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

  /** Maud runs into her house. */
  private tickMaud(dtMs: number): void {
    const maud = this.maudId === null ? undefined : this.world.ball(this.maudId);
    if (!maud) return;
    this.world.walk(maud.id, MAUD_DOOR, (MOVE_SPEED * dtMs) / 1000);
    if (Math.hypot(maud.x - MAUD_DOOR.x, maud.y - MAUD_DOOR.y) > maud.radius) return;
    this.world.remove(maud.id);
    this.maudId = null;
    this.tell("Maud runs into her house. You hear the bolt.");
  }

  /** Everybody of the village runs at the nearest monster. Who is against it swings every second, and every monster strikes back at all of them. */
  private tickVillagers(dtMs: number): void {
    if (this.villagers.length === 0) return;
    const monsters = this.monsters.flatMap((id) => this.world.ball(id) ?? []);
    for (const id of this.villagers) {
      const villager = this.world.ball(id);
      if (!villager || monsters.length === 0) continue;
      const distance = (m: Ball) => Math.hypot(m.x - villager.x, m.y - villager.y) - m.radius;
      const nearest = monsters.reduce((a, b) => (distance(b) < distance(a) ? b : a));
      if (!touching(villager, nearest)) {
        this.world.walk(id, nearest, (VILLAGER.speed * dtMs) / 1000);
        continue;
      }
      const left = (this.untilSwing.get(id) ?? MELEE_INTERVAL_MS) - dtMs;
      this.untilSwing.set(id, left > 0 ? left : MELEE_INTERVAL_MS);
      if (left > 0) continue;
      this.world.showSwing(id, nearest);
      if (nearest.style === "melee") this.world.showSwing(nearest.id, villager);
      this.world.damage(nearest.id, VILLAGER.attack);
      this.world.damage(id, nearest.attack);
    }
    this.villagers = this.villagers.filter((id) => this.world.ball(id) !== undefined);
    if (this.villagers.length === 0) this.tell("Nobody of the village is standing any more.");
  }

  private callWarden(): void {
    // Who is still alive drowns in the wave he comes with.
    for (const id of this.villagers) this.world.damage(id, Infinity);
    this.villagers = [];
    this.stage = "warden";
    this.phase = 0;
    this.wardenId = this.world.callNpc(WARDEN_TYPE, WARDEN_PLACE.x, WARDEN_PLACE.y);
    const warden = this.warden();
    if (warden) Object.assign(warden, { phase: 0, lastPhase: WARDEN_PHASES.length - 1 });
    this.tell("Then all of it comes back at once. The Tide Warden has come for the village.");
  }

  private warden(): Ball | undefined {
    return this.wardenId === null ? undefined : this.world.ball(this.wardenId);
  }

  private tickWarden(): void {
    const warden = this.warden();
    if (!warden) return;
    if (warden.phase !== undefined && warden.phase > this.phase) {
      // His health bar was empty (see World.damage).
      this.phase = warden.phase;
      for (const { x, y } of SAILOR_PLACES) {
        const id = this.world.callNpc(WARDEN_SAILOR_TYPE, x, y);
        this.monsters.push(id);
        // They go right at the player, also when it is too far from the sea for them to see it.
        const brain = this.world.ball(id)?.brain;
        if (brain) Object.assign(brain, { mode: "chasing", targetId: this.playerId });
      }
      this.tell("Water closes around the Tide Warden. The drowned walk out of the sea for him.");
    } else if (warden.shielded && this.monsters.length === 0) {
      delete warden.shielded;
      warden.attack = WARDEN_PHASES[this.phase].attack;
      if (warden.brain) warden.brain.aggroSlowPercent = WARDEN_PHASES[this.phase].aggroSlowPercent;
      this.tell("The water around the Tide Warden falls down.");
    }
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
    } else if (player.bank && addToBank(player.bank, "waterTalisman")) {
      this.tell("You found a Water Talisman! Your inventory is full: it is in your bank.");
    } else {
      this.tell("The Tide Warden left a Water Talisman, but you have no room for it, and the sea takes it back.");
    }
  }

  private end(): void {
    for (const id of [...this.villagers, ...this.monsters, this.maudId, this.wardenId]) if (id !== null) this.world.remove(id);
    this.villagers = [];
    this.maudId = null;
    this.monsters = [];
    this.wardenId = null;
    this.stage = "none";
  }

  private player(): Ball | undefined {
    return this.world.ball(this.playerId);
  }

  private tell(text: string): void {
    this.world.tell(this.playerId, { type: "questNews", text });
  }
}

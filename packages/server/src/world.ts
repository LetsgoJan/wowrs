import { obstaclesNear, type Circle, DEATHS, type TutorialState, emptyExplored, explore, exploredToText, count, type CombatStyle, type ProjectileShot } from "@prymoris/shared";
import { type PlacedEnd } from "./shooting";
import {
  newcomerRegenPercent,
  WIZARD_RANGE,
  NPC_TYPES,
  FRELYORD_MAP,
  JOB_LEAVE_RANGE,
  SOLO_PLACES,
  STARTER_MAP,
  TOWN_MAP,
  hasBones,
  takeBones,
  type Bone,
  blockedForPlayers,
  moveBy,
  mapObstacles,
  inArena,
  type Door,
  playerSpawnPoint,
  tileCenter,
  validateName,
  type PlayerPossessions,
  type JobView,
  type WorkState,
  type BallState,
  type Bounty,
  type BulletHit,
  type DamageDone,
  type BulletShot,
  type Element,
  type GameMap,
  type MapId,
  type MeleeSwing,
  type MoveInput,
  type NameResult,
  type NpcType,
  type DialogView,
  type QuestView,
} from "@prymoris/shared";
import { updatePlayerStats, type Ball } from "./ball";
import { crownKill, blocksHit, savesLife, shellCloses, takenFactor, tickBossItems, unstoppable } from "./bossItems";
import { coolDownPotions } from "./shop";
import { AltarUnlocks } from "./altarUnlocks";
import { ballState } from "./ballState";
import { playerBall, canStandAt, possessionsOf, progressOf, type AddPlayerOptions } from "./playerProgress";
import { PlayerMovement } from "./playerMovement";
import { PlayerChoices } from "./playerChoices";
import { DebugActions } from "./debugActions";
import { Travels } from "./travels";
import { moveNpcs } from "./npcMovement";
import { NpcSpawns } from "./npcSpawns";
import { PlayerItems } from "./playerItems";
import { burnDamage, lustsFor, poisonDamage, thaw } from "./combat";
import { Attacks } from "./attacks";
import { FightCredit } from "./fightCredit";
import { FireSpitters } from "./fireSpitters";
import { arriveInArena, tickArena } from "./arena";
import { FEATS_INTERVAL_MS, noteFeats, noteFreeForAll } from "./progression";
import { callHerd } from "./herd";
import { DamageLog } from "./damageLog";
import { skeletonOf } from "./solo/skeletons";
import { addDamage, floorDamage } from "./hazards";
import { playerSpeedFactor, switchElement, tickDrain, updateNpcTarget, watchCheese } from "./npcBehaviour";
import { regenerate } from "./regeneration";
import type { Crews } from "./crew/crews";
import { RepeatXp } from "./repeatXp";
import type { SavedProgress } from "./progress";
import { distanceToSpot, type JobEvent, type Jobs } from "./jobs";
import { JobSystems } from "./jobGames";
import { Quests, questViews, type Quest, type QuestWorld, type Viewer } from "./quests";

/** A player that died, where, with the progress to save and to respawn with. */
export interface PlayerDeath {
  id: string;
  mapId: MapId;
  x: number;
  y: number;
  name: string;
  progress: SavedProgress;
}

/** What only the player itself is told. */
export interface OwnState {
  possessions: PlayerPossessions;
  job: JobView | null;
  bounty?: Bounty;
  hint: string | null;
  quests: QuestView[];
  tutorial: TutorialState;
  dialog: DialogView | null;
  events: JobEvent[];
}

/** Returns a number in [0, 1). Injectable so tests are deterministic. */
export type Random = () => number;


/**
 * All balls of one map. Owns adding and removing them, and the order in which everything happens in a tick. The parts
 * are in attacks.ts, fightCredit.ts, npcSpawns.ts, playerItems.ts, npcBehaviour.ts, regeneration.ts, jobGames.ts,
 * quests.ts, altarUnlocks.ts, playerProgress.ts, ballState.ts, playerMovement.ts, travels.ts, playerChoices.ts, debugActions.ts and
 * npcMovement.ts.
 */
export class World {
  private balls = new Map<string, Ball>();
  private deaths: string[] = [];
  private playerDeaths: PlayerDeath[] = [];
  readonly map: GameMap;
  private fireSpitters: FireSpitters;
  private attacks: Attacks;
  private damageLog = new DamageLog();
  private altarUnlocks: AltarUnlocks;
  /** Everything round nothing can move through: the altars and the blocking work objects of the jobs. */
  private obstacles: readonly Circle[];
  /** Server time: the sum of all ticks (ms). */
  private timeMs = 0;
  private npcs: NpcSpawns;

  /** Which map of the game this world is. */
  readonly mapId: MapId;
  /** Spawns a player killed or that reset after a fight with it: less XP there for a while. Game shares one over all maps. */
  repeatXp = new RepeatXp();
  /** The crew jobs, on the map where they begin (Game sets them). */
  crews?: Pick<Crews, "join" | "waitingFor">;
  /** The jobs on this map: work spots, minigames and what they change in the world. */
  private work: JobSystems;
  /** The quests with places on this map. */
  private quests: Quests;
  /** What players do with their items. */
  readonly items = new PlayerItems(this);
  private choices = new PlayerChoices(this.balls, this);
  readonly debug = new DebugActions(this.balls, this);
  private movement: PlayerMovement;
  private credit = new FightCredit(this.balls, { spawnKey: (id) => this.npcs.spawnKey(id), repeatXp: () => this.repeatXp, tell: (id, text) => this.tell(id, text) });
  private travels = new Travels(this.balls, this);

  /** Only for the arena of a solo boss, that is no part of the map: where its player comes back. */
  outside: { x: number; y: number } | null = null;

  /** Only for a crew job, that is no part of a map: where each of its players comes back. */
  readonly homes = new Map<string, { mapId: MapId; x: number; y: number }>();

  /** What a door says to a player; Game changes it for the door to the arena. */
  doorHint: (door: Door) => string = (door) => door.hint;

  /** See stateOf. */
  private npcStates = new WeakMap<Ball, { version: string; state: BallState }>();

  /** `makeQuests`: other quests than those of the map (for a private battle). */
  /** Since the last look at what the players have for the progression board. */
  private msSinceFeats = 0;

  constructor(random: Random = Math.random, map: GameMap = FRELYORD_MAP, mapId: MapId = "frelyord", makeQuests?: (world: QuestWorld) => Quest[]) {
    this.map = map;
    this.mapId = mapId;
    const spitters = map.markers
      .filter((m) => m.type === "fireSpitter")
      .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY) }));
    this.fireSpitters = new FireSpitters(spitters, random);
    this.altarUnlocks = new AltarUnlocks(map, this);
    this.obstacles = mapObstacles(map);
    this.attacks = new Attacks(this.balls, this, this.credit);
    this.work = new JobSystems(map, random);
    this.movement = new PlayerMovement(this.balls, { map, hiddenFrom: (id) => this.hiddenFrom(id), stopUnlocking: (p) => this.stopUnlocking(p), isShooting: (p) => this.attacks.isShooting(p) }, this.work, this.obstacles);
    this.npcs = new NpcSpawns(this.balls, map, mapId, this.work);
    const questWorld: QuestWorld = {
      crews: () => this.crews,
      random,
      tell: (id, event) => this.jobs.tell(id, event),
      spawnFriendly: (name, x, y) => this.npcs.spawnFriendly(name, x, y),
      callNpc: (type, x, y) => this.npcs.callNpc(type, x, y),
      enterBattle: (id, solo) => {
        const player = this.player(id);
        if (!player || player.crossing) return;
        if (solo) player.soloFight = solo;
        this.startCrossing(id);
      },
      strike: (playerId, targetId, hit, base) => this.attacks.strike(playerId, targetId, hit, base),
      catchShots: (catcher) => void (this.attacks.catcher = catcher),
      openDialog: (id, dialog, place) => {
        const player = this.player(id);
        if (player) this.quests.open(player, dialog, place);
      },
      talking: (id) => this.quests.dialogOf(id) !== null,
      ball: (id) => this.balls.get(id),
      damage: (id, amount) => this.damage(id, amount),
      hit: (id, amount) => this.hit(id, amount),
      walk: (id, to, distance) => this.walk(id, to, distance),
      time: () => this.timeMs,
      showSwing: (id, at) => {
        const ball = this.balls.get(id);
        if (ball) this.attacks.showSwing(ball, at);
      },
      showShot: (shot) => this.attacks.projectiles.show(shot),
      endShot: (end) => this.attacks.projectiles.showEnd(end),
      spawnOf: (id) => this.npcs.spawnKey(id),
      clearRepeatXp: (player) => this.credit.clearRepeatXp(player),
      remove: (id) => void this.balls.delete(id),
      playersNear: (at, range) => [...this.balls.values()].filter((b) => !b.isNpc && !b.watching && Math.hypot(b.x - at.x, b.y - at.y) <= range),
    };
    this.quests = new Quests(map, questWorld, makeQuests?.(questWorld));
    this.work.extraActions = (player) => [...this.quests.actions(player), ...this.travels.doorActions(player)];
  }

  /** See Travels. */
  takeDoorPass(id: string): Door | undefined {
    return this.travels.takeDoorPass(id);
  }

  /** Checks a player name against the rules and the names of the players in the world now. `existing`: see validateName. */
  validatePlayerName(rawName: string, existing = false): NameResult {
    return validateName(rawName, this.playerNames(), existing);
  }

  /** The name and active element of a player, or undefined (e.g. for chat messages). */
  playerInfo(id: string): { name: string; element: Element } | undefined {
    const ball = this.balls.get(id);
    return ball && !ball.isNpc ? { name: ball.name, element: ball.element } : undefined;
  }

  /** Gives a player another name; the caller checks the name. */
  renamePlayer(id: string, name: string): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.name = name;
  }

  /** Names of the players in this world. */
  playerNames(): string[] {
    return [...this.balls.values()].filter((p) => !p.isNpc).map((p) => p.name);
  }

  /** Is this player within WIZARD_RANGE of a Wizard (where it can switch spells and teleport)? Not in its first steps: then he only talks. */
  isNearWizard(id: string): boolean {
    const ball = this.balls.get(id);
    return !!ball && !ball.isNpc && !ball.tutorial?.newcomer && this.npcs.wizards.some((w) => Math.hypot(ball.x - w.x, ball.y - w.y) <= WIZARD_RANGE);
  }

  /** The ball of a player in this world. */
  player(id: string): Ball | undefined {
    const ball = this.balls.get(id);
    return ball?.isNpc ? undefined : ball;
  }

  /** The players in this world. */
  players(): Ball[] {
    return [...this.balls.values()].filter((b) => !b.isNpc);
  }

  /** The players in the arena, when this is the map it is on. */
  playersInArena(): Ball[] {
    return this.players().filter((b) => inArena(this.mapId, b.x, b.y));
  }

  /** The death of a player that was not taken yet (see takePlayerDeaths): what is saved of it can still change. */
  deathOf(id: string): PlayerDeath | undefined {
    return this.playerDeaths.filter((d) => d.id === id).at(-1);
  }

  /** Takes a player out of this world as it is (to teleport it), or undefined. */
  takePlayer(id: string): Ball | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    this.balls.delete(id);
    return ball;
  }

  /** Puts a player taken out of another world into this one: at `place` if it can stand there, otherwise on the player spawn of this map. */
  putPlayerOnSpawn(ball: Ball, place?: { x: number; y: number }): void {
    const spawn = place && this.isValidPlayerPosition(place.x, place.y) ? place : playerSpawnPoint(this.map);
    ball.x = spawn.x;
    ball.y = spawn.y;
    ball.vx = 0; // stands still after a teleport
    ball.vy = 0;
    delete ball.recalling;
    arriveInArena(ball, this.mapId);
    this.balls.set(ball.id, ball);
  }

  /** Puts a player taken out of another copy of this map into this one, where it is. A player that was crossing arrives: its screen gets normal again. */
  putPlayer(ball: Ball): void {
    if (ball.crossing) ball.crossing = { phase: "in", ms: 0 };
    this.balls.set(ball.id, ball);
  }

  /** See Travels. */
  startCrossing(id: string): void {
    this.travels.startCrossing(id);
  }

  /** See Travels. */
  isCrossing(id: string): boolean {
    return this.travels.isCrossing(id);
  }

  /** See Travels. */
  crossed(): string[] {
    return this.travels.crossed();
  }

  /** See Travels. */
  startRecall(id: string, to?: { x: number; y: number }): void {
    this.travels.startRecall(id, to);
  }

  /** See Travels. */
  takeRecalled(): Ball[] {
    return this.travels.takeRecalled();
  }

  /** Can a player be placed here: inside the map and not on blocking terrain? */
  isValidPlayerPosition(x: number, y: number): boolean {
    return canStandAt(this.map, x, y);
  }

  /** Adds a player: a new character, or one with its saved progress (see playerBall). */
  addPlayer(id: string, rawName: string, options: AddPlayerOptions = {}): NameResult {
    const result = this.validatePlayerName(rawName, options.progress !== undefined);
    if (!result.ok) return result;

    this.balls.set(id, playerBall(id, result.name, this.map, options));
    return result;
  }

  /** See PlayerMovement. */
  continueSteps(id: string, before: Ball): void {
    this.movement.continueSteps(id, before);
  }

  /** What to save of a player in the world now; undefined if there is no such player. */
  progress(id: string): SavedProgress | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    const progress = progressOf(ball, this.mapId);
    // From a crew job or the arena of a solo boss a player comes back to where it began, also when it leaves the game.
    const home = this.homes.get(id);
    if (home) return { ...progress, mapId: home.mapId, position: { x: home.x, y: home.y } };
    return this.outside ? { ...progress, position: { ...this.outside } } : progress;
  }

  /** The coins and inventory of a player (only for that player itself); undefined if there is no such player. */
  possessions(id: string): PlayerPossessions | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    return possessionsOf(ball);
  }

  /** The action key of jobs (E) pressed or released by a player. */
  jobKey(id: string, pressed: boolean): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.crossing) return;
    // In a dialog E does not act in the world (it would start the dialog again).
    if (pressed && this.quests.dialogOf(id)) return;
    if (!pressed) this.quests.released(ball);
    this.work.key(ball, pressed);
  }

  /** A player puts a skeleton together out of its bones, at the Bone Pit: the bones are gone, and the fight begins. */
  buildSkeleton(id: string, bones: readonly Bone[]): void {
    const player = this.player(id);
    if (!player || player.crossing || this.map !== TOWN_MAP || distanceToSpot(player, SOLO_PLACES.bones) > JOB_LEAVE_RANGE) return;
    const bank = (player.bones ??= {});
    if (!hasBones(bank, bones)) return;
    const built = skeletonOf(bones);
    if (built) takeBones(bank, bones);
    this.jobs.tell(id, { type: "bonePit", bones: structuredClone(bank), open: false, fits: built !== null });
    if (!built) return;
    player.soloFight = { boss: "bones", ...built };
    this.startCrossing(id);
  }

  /** A player chooses an answer in its dialog, or closes it (null). */
  answer(id: string, option: number | null): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) this.quests.answer(ball, option);
  }

  /** Can this player teleport at a Wizard (it unlocked teleporting)? */
  teleportUnlocked(id: string): boolean {
    return this.balls.get(id)?.teleportUnlocked === true;
  }

  /** Shows a message to a player (like a job message). */
  tell(id: string, text: string): void {
    this.jobs.tell(id, { type: "notice", text });
  }

  /**
   * What only this player is told: its coins and inventory, the job it is doing, what E does here
   * (or null), its quests and the dialog it is in, and job events since the last call.
   */
  ownState(id: string): OwnState | undefined {
    const ball = this.balls.get(id);
    const possessions = this.possessions(id);
    if (!ball || !possessions) return undefined;
    const dialog = this.quests.dialogOf(id);
    return {
      possessions,
      job: this.jobs.view(id),
      ...(ball.bounty ? { bounty: structuredClone(ball.bounty) } : {}),
      hint: dialog || ball.crossing ? null : this.work.hint(ball),
      quests: questViews(ball),
      tutorial: structuredClone(ball.tutorial ?? {}),
      dialog,
      events: this.jobs.takeEvents(id),
    };
  }

  /** Name of a player in the world, or undefined. */
  playerName(id: string): string | undefined {
    const ball = this.balls.get(id);
    return ball && !ball.isNpc ? ball.name : undefined;
  }

  /** Spawns one NPC of every type on each of its spawn tiles, in the center of the tile. */
  spawnNpcs(types: readonly NpcType[] = NPC_TYPES): void {
    this.npcs.spawnNpcs(types);
  }

  /**
   * Spawns a Wizard on every wizard spawn tile of the map, in the center of the tile, and returns
   * their ids. A Wizard is a friendly NPC: it does nothing and cannot be fought; near it every
   * elemental spell is unlocked.
   */
  spawnWizards(): string[] {
    return this.npcs.spawnWizards();
  }

  /**
   * Spawns a job NPC on every job NPC tile of the map (see Jobs in docs/DESIGN.md), in the center of
   * the tile, and returns their ids. Like the Wizard it is friendly: it does nothing and cannot be
   * fought; E near it makes it explain its job.
   */
  spawnJobNpcs(): string[] {
    return this.npcs.spawnJobNpcs();
  }

  /** The ids of the NPCs that are not there for a player: its quest is at another point of the story. */
  hiddenFrom(id: string): ReadonlySet<string> {
    const ball = this.balls.get(id);
    return ball && !ball.isNpc ? this.hiddenFor(ball) : new Set();
  }

  /** The same for who looks at this map without being there: a dead player. */
  hiddenFor(viewer: Viewer): ReadonlySet<string> {
    return new Set(this.quests.hidden(viewer));
  }

  /** Spawns the people of the quests on this map. Like the job NPCs they are friendly. */
  spawnQuestNpcs(): void {
    this.quests.spawnNpcs();
  }

  /** Moves a ball at most this far towards a point, until it is there. Other balls and blocking terrain are in its way. */
  private walk(id: string, to: { x: number; y: number }, distance: number): void {
    const ball = this.balls.get(id);
    if (!ball) return;
    const away = Math.hypot(to.x - ball.x, to.y - ball.y);
    const step = Math.min(distance, away);
    if (step <= 0) return;
    const obstacles = obstaclesNear(ball, step, this.obstacles, [...this.balls.values()]);
    moveBy(ball, ((to.x - ball.x) / away) * step, ((to.y - ball.y) / away) * step, { map: this.map, obstacles, blocks: blockedForPlayers });
  }

  /** Stops an unlock at an altar that was going on (see AltarUnlocks). */
  stopUnlocking(p: Ball): void {
    this.altarUnlocks.stop(p);
  }

  /** Unlocks an elemental spell of a player for good. */
  unlockSpell(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.unlockedSpells.add(element);
  }

  /** Spawns one NPC at the given position and returns its id. */
  spawnNpcAt(type: NpcType, x: number, y: number): string {
    return this.npcs.spawnNpcAt(type, x, y);
  }

  removePlayer(id: string): void {
    this.balls.delete(id);
    this.work.forget(id);
  }

  /** The id of the player with this name, or undefined. */
  playerId(name: string): string | undefined {
    for (const ball of this.balls.values()) if (!ball.isNpc && ball.name === name) return ball.id;
    return undefined;
  }

  hasBall(id: string): boolean {
    return this.balls.has(id);
  }

  /** A movement step arrived for a player (see PlayerMovement). */
  setInput(id: string, input: MoveInput, seq: number): void {
    this.movement.setInput(id, input, seq);
  }

  /** See PlayerChoices. */
  setStyle(id: string, style: CombatStyle): void {
    this.choices.setStyle(id, style);
  }

  /** See PlayerChoices. */
  aim(id: string, at: { x: number; y: number } | null): void {
    this.choices.aim(id, at);
  }

  /** See PlayerChoices. */
  setElement(id: string, element: Element): void {
    this.choices.setElement(id, element);
  }

  /** See PlayerChoices. */
  choosePet(id: string, pet: Element | null): void {
    this.choices.choosePet(id, pet);
  }

  /** A developer's free camera (see Free camera in docs/DESIGN.md): its ball stands still, cannot be hurt and is left alone. */
  setWatching(id: string, on: boolean): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (!on) {
      delete ball.watching;
      return;
    }
    ball.watching = true;
    delete ball.burn;
    delete ball.embers;
    delete ball.poison;
    delete ball.recalling;
    this.stopUnlocking(ball);
  }

  /** A hit of a quest (not damage over time) on a ball: a player can block it. Returns whether it landed. */
  private hit(id: string, amount: number): boolean {
    const ball = this.balls.get(id);
    if (!ball || ball.savedMs !== undefined) return false;
    if (blocksHit(ball)) {
      this.showBlocked(ball);
      return false;
    }
    this.damage(id, amount);
    return true;
  }

  /** Shows that a shield stopped a hit. */
  showBlocked(ball: Ball): void {
    this.damageLog.block(ball, this.timeMs);
  }

  /**
   * Deals damage. At 0 health the ball dies and is removed from the world;
   * a dead NPC respawns after a time that follows from its level (npcRespawnMs). An NPC with phases left goes on to the next one
   * instead, with full health and behind its shield. Nothing hurts who is behind a shield.
   * `overTime`: all of it is damage over time (burning, ...), not a hit.
   */
  damage(id: string, amount: number, overTime = false): void {
    const ball = this.balls.get(id);
    if (!ball || amount <= 0 || ball.crossing || ball.shielded || ball.savedMs !== undefined || ball.evading || ball.ward?.untouchable || ball.watching) return;
    let lost = Math.min(ball.health, amount * takenFactor(ball));
    if (lost === ball.health && savesLife(ball)) {
      lost = Math.max(0, ball.health - 1);
      this.jobs.tell(id, { type: "questNews", text: "The Time Stopper holds your last moment." });
    }
    ball.health -= lost;
    if (lost > 0) this.damageLog.add(ball, lost, overTime, this.timeMs);
    if (shellCloses(ball)) this.jobs.tell(id, { type: "questNews", text: "The Borrowed Shell closes around you." });
    if (ball.brain) ball.brain.hurt = true;
    ball.msSinceDamage = 0;
    delete ball.recalling;
    this.stopUnlocking(ball);
    if (ball.health === 0 && ball.phase !== undefined && ball.phase < (ball.lastPhase ?? 0)) {
      ball.phase++;
      ball.health = ball.maxHealth;
      // The Eldergrove Ancient has no shield: its quest begins the next phase.
      if (ball.ward) ball.ward.untouchable = true;
      else ball.shielded = true;
      return;
    }
    if (ball.health === 0) {
      if (ball.isNpc) this.credit.countKill(ball);
      // A death in the arena costs nothing, and gives who did it nothing but the news.
      const arena = !ball.isNpc && inArena(this.mapId, ball.x, ball.y);
      if (arena && !ball.fighting) noteFreeForAll(ball, ball.rival && this.player(ball.rival.id));
      if (arena && ball.rival) this.jobs.tell(ball.rival.id, { type: "questNews", text: `You defeated ${ball.name}!` });
      if (!ball.isNpc && !arena) count((ball.counts ??= {}), DEATHS);
      // A dead character keeps its progress, but starts on the player spawn (from the arena: in the barracks) with full health.
      const progress = this.progress(id);
      if (progress) this.playerDeaths.push({ id, mapId: this.mapId, x: ball.x, y: ball.y, name: ball.name, progress: { ...progress, mapId: arena ? "barracks" : STARTER_MAP, position: null, health: null } });
      this.balls.delete(id);
      this.deaths.push(id);
      if (ball.isNpc) {
        const fighters = [...(ball.foughtBy ?? [])].flatMap((p) => this.balls.get(p) ?? []);
        this.quests.defeated(ball, fighters);
        for (const fighter of fighters) crownKill(fighter);
      }
      this.npcs.died(id, this.timeMs);
    }
  }

  /** Server time: the sum of all ticks so far (ms). */
  get time(): number {
    return this.timeMs;
  }

  /** Fire bullets fired and bullets that hit since the previous call. */
  takeBulletEvents(): { shots: BulletShot[]; hits: BulletHit[] } {
    return this.fireSpitters.takeEvents();
  }

  /** Projectiles of ranged and magic shot, and those that hit a ball, since the previous call. */
  takeProjectileEvents(): { projectiles: ProjectileShot[]; projectileEnds: PlacedEnd[] } {
    return this.attacks.projectiles.takeEvents();
  }

  /** Returns the players that died since the previous call, with their progress to save. */
  takePlayerDeaths(): PlayerDeath[] {
    const deaths = this.playerDeaths;
    this.playerDeaths = [];
    return deaths;
  }

  /** Swings of melee since the previous call. */
  takeSwings(): MeleeSwing[] {
    return this.attacks.takeSwings();
  }

  /** The damage to show to the players, since the previous call. */
  takeDamage(): DamageDone[] {
    return this.damageLog.take();
  }

  /** Players in Frelyord explore what is around them (see World map in docs/DESIGN.md); not in a copy of it. */
  private explore(players: readonly Ball[]): void {
    if (this.map !== FRELYORD_MAP) return;
    for (const p of players) {
      if (p.watching) continue; // a free camera explores nothing
      explore((p.explored ??= emptyExplored(this.map.width, this.map.height)), p.x, p.y);
    }
  }

  /** What a player explored of Frelyord, as text (null: no such player). */
  exploredOf(id: string): string | null {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return null;
    return exploredToText(ball.explored ?? emptyExplored(FRELYORD_MAP.width, FRELYORD_MAP.height));
  }

  /** Returns the ids of balls that died since the previous call. */
  takeDeaths(): string[] {
    const deaths = this.deaths;
    this.deaths = [];
    return deaths;
  }

  /** Advances the world by `dtMs` milliseconds: movement, combat, hazards and regeneration. */
  tick(dtMs: number): void {
    const all = [...this.balls.values()];
    for (const b of all) b.tickStart = { x: b.x, y: b.y };
    const npcs = all.filter((b) => b.isNpc);
    const players = all.filter((b) => !b.isNpc);
    // A developer with its free camera on is not there for NPCs, fights and hazards.
    const targets = players.filter((p) => !p.watching);
    // Frozen balls (hit by a Yeti) cannot move or attack this tick.
    const frozen = thaw(all, dtMs);
    this.explore(players);
    this.msSinceFeats += dtMs;
    if (this.msSinceFeats >= FEATS_INTERVAL_MS) {
      this.msSinceFeats = 0;
      for (const player of players) noteFeats(player, this.mapId);
    }
    // Players cannot move through NPCs, altars or blocking terrain.
    // NPCs with a slow (e.g. Ents) slow down the player they have aggro on; snow slows too.
    // Frozen players run their steps with speed 0: they stand still.
    this.movement.runSteps(players, npcs, dtMs, frozen);
    // Jobs: minigames go on; a player who walked away, switched element or is gone stops.
    this.work.tick(this.balls, dtMs);
    this.quests.tick(this.balls, dtMs);
    coolDownPotions(players, dtMs);
    tickBossItems(all, dtMs);
    for (const npc of npcs) {
      if (!npc.brain) continue;
      switchElement(npc, npc.brain, dtMs);
      tickDrain(npc.brain, dtMs);
    }
    // NPCs chase players in range and return home when they get too far away.
    // A Mammoth that gets aggro by itself calls the Mammoths around it.
    const started = npcs.filter((npc) => npc.brain && updateNpcTarget(npc, npc.brain, targets));
    callHerd(started, npcs);
    const stuck = moveNpcs(npcs, all, targets, dtMs, {
      map: this.map,
      obstacles: this.obstacles,
      clearShot: (npc, target) => this.attacks.npcClearShot(npc, target),
      resetFight: (npc) => this.credit.resetFight(npc),
      respawns: (id) => this.npcs.respawns(id),
    });
    // Players touching an altar unlock its elemental spell.
    this.altarUnlocks.start(players);
    // Ranged and magic shoot, melee swings.
    this.attacks.attackPlayers(players, dtMs, frozen);
    tickArena(players, dtMs);
    this.attacks.attackNpcs(npcs, targets, dtMs, frozen);
    // All damage of this tick (swings, projectiles, the floor, burning, poison and fire bullets) is applied at the same time.
    const damage = this.attacks.resolve(all, dtMs);
    const bullets = this.fireSpitters.tick(this.timeMs, this.timeMs + dtMs, targets);
    for (const id of [...bullets.keys()]) {
      const player = this.balls.get(id);
      if (!player || !blocksHit(player)) continue;
      bullets.delete(id);
      this.showBlocked(player);
    }
    addDamage(damage, bullets);
    const overTime = floorDamage(targets, this.map, dtMs);
    addDamage(overTime, burnDamage(all, dtMs));
    addDamage(overTime, poisonDamage(all, dtMs));
    addDamage(overTime, this.attacks.emberDamage(all, dtMs, damage));
    addDamage(damage, overTime);
    this.timeMs += dtMs;
    for (const [id, amount] of damage) this.damage(id, amount, overTime.get(id) === amount);
    this.damageLog.tick(this.timeMs, dtMs, (id) => this.balls.has(id));
    // An NPC that is cheesed (it takes damage, but deals none and hardly moves) goes home and cannot be hurt.
    for (const npc of npcs) {
      if (!npc.brain || !this.balls.has(npc.id) || !watchCheese(npc, npc.brain, dtMs)) continue;
      this.credit.resetFight(npc);
      delete npc.burn;
      delete npc.embers;
      delete npc.poison;
    }
    this.travels.tick(players, dtMs);
    this.altarUnlocks.finish(players, dtMs);
    // An NPC that is stuck on its way home is gone, and back at home right away (when it did not die this tick).
    for (const npc of stuck) {
      if (!this.balls.has(npc.id)) continue;
      this.credit.resetFight(npc);
      this.npcs.despawnNpc(npc.id, this.timeMs);
    }
    // Dead NPCs whose time has come are back from the end of this tick.
    this.npcs.respawnNpcs(this.timeMs);
    // XP from combat can raise levels, and so max health and attack.
    for (const b of this.balls.values()) updatePlayerStats(b);
    for (const p of players) if (p.tutorial?.newcomer) p.regenPercent = newcomerRegenPercent(this.map, p.tutorial.newcomer);
    for (const b of this.balls.values()) regenerate(b, dtMs, b.isNpc || !inArena(this.mapId, b.x, b.y));
  }

  /** Who is doing which job on this map, and their work spots. */
  get jobs(): Jobs {
    return this.work.jobs;
  }

  /** What everybody on this map sees of the jobs (bubble spots, ...). */
  workState(): WorkState {
    return this.work.state();
  }

  /** All balls as clients see them. Slow: the state messages describe only the balls that a player sees. */
  snapshot(): BallState[] {
    return [...this.balls.values()].map((b) => this.describe(b));
  }

  /** Where all balls are. */
  places(): readonly { id: string; x: number; y: number }[] {
    return [...this.balls.values()];
  }

  /**
   * The ball with this id as clients see it. Most NPCs stand still and do not change: they get the same
   * object again until something that can change on an NPC did.
   */
  stateOf(id: string): BallState {
    const ball = this.balls.get(id)!;
    if (!ball.isNpc) return this.describe(ball);
    const version = `${ball.x} ${ball.y} ${ball.health} ${ball.frozenMs !== undefined} ${ball.shielded} ${ball.evading} ${ball.phase} ${ball.element} ${ball.style} ${ball.maxHealth} ${ball.weakSpot} ${ball.shakes} ${this.enraged(ball)} ${ball.brain?.drain?.from} ${ball.burn !== undefined || ball.embers !== undefined} ${ball.chilledMs !== undefined} ${ball.poison?.length}`;
    let made = this.npcStates.get(ball);
    if (made?.version !== version) this.npcStates.set(ball, (made = { version, state: this.describe(ball) }));
    return made.state;
  }

  private describe(full: Ball): BallState {
    if (full.isNpc) return ballState(full, this.choices.availableSpells(full), 1, { enraged: this.enraged(full) });
    const all = [...this.balls.values()];
    return ballState(full, this.choices.availableSpells(full), this.movement.speedFactor(full, all), { slowed: !unstoppable(full) && playerSpeedFactor(full.id, all) < 1 });
  }

  /** Is this an NPC with bloodlust that chases a player who is weak enough for it? */
  private enraged(npc: Ball): boolean {
    if (!npc.brain?.bloodlust || npc.brain.mode !== "chasing") return false;
    const target = this.balls.get(npc.brain.targetId ?? "");
    return target !== undefined && lustsFor(npc, target);
  }
}

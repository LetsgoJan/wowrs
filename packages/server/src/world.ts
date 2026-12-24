import { DEATHS, blocksWay, SPELL_LOCKED_NOTICE, type TutorialState, emptyExplored, explore, exploredToText, SHOOTING_SLOW_PERCENT, cloneStyleXp, count, emptyStyleXp, styleLevels, type CombatStyle, type ProjectileShot } from "@wowrs/shared";
import { type PlacedEnd } from "./shooting";
import {
  SCREEN_FADE_MS,
  NEWCOMER_RECALL_NOTICE,
  mapForNewcomer,
  newcomerRegenPercent,
  type EquipmentSlot,
  type ItemType,
  WIZARD_RANGE,
  DEBUG_FAST_FACTOR,
  DEBUG_STRONG_FACTOR,
  RECALL_MS,
  MAX_LATE_STEPS,
  MOVE_SPEED,
  MOVE_STEP_MS,
  TICK_MS,
  ELEMENTS,
  NPC_TYPES,
  MAX_LEVEL,
  FRELYORD_MAP,
  STARTER_MAP,
  blockedForPlayers,
  moveBy,
  mapObstacles,
  stepPlayer,
  petUnlocked,
  ARENA_STAY_NOTICE,
  DOORS,
  inArena,
  ARENA_NOTICES,
  DOOR_RADIUS,
  type Door,
  levelForXp,
  playerSpawnPoint,
  tileCenter,
  validateName,
  xpForLevel,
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
} from "@wowrs/shared";
import { setStyleXp, updatePlayerStats, type Ball } from "./ball";
import { coolDownPotions } from "./shop";
import { AltarUnlocks, isWalking } from "./altarUnlocks";
import { ballState } from "./ballState";
import { playerBall, canStandAt, possessionsOf, progressOf, type AddPlayerOptions } from "./playerProgress";
import { NpcSpawns } from "./npcSpawns";
import { PlayerItems, type BankAction, type SellAction } from "./playerItems";
import { burnDamage, poisonDamage, thaw } from "./combat";
import { Attacks } from "./attacks";
import { obstaclesNear } from "./obstacles";
import { FightCredit } from "./fightCredit";
import { FireSpitters } from "./fireSpitters";
import { arriveInArena, mustStay, tickArena } from "./arena";
import { callHerd } from "./herd";
import { DamageLog } from "./damageLog";
import { addDamage, floorDamage, floorSpeedFactor } from "./hazards";
import { gaveUp, moveNpc, playerSpeedFactor, spares, switchElement, teleportHome, updateNpcTarget, watchCheese, type NpcBrain } from "./npcBehaviour";
import { regenerate } from "./regeneration";
import { RepeatXp } from "./repeatXp";
import type { SavedProgress } from "./progress";
import { distanceToSpot, type JobEvent, type Jobs } from "./jobs";
import { JobSystems, type KeyAction } from "./jobGames";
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
 * quests.ts, altarUnlocks.ts, playerProgress.ts and ballState.ts.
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
  private obstacles: { x: number; y: number; radius: number }[];
  /** Server time: the sum of all ticks (ms). */
  private timeMs = 0;
  private npcs: NpcSpawns;

  /** Which map of the game this world is. */
  readonly mapId: MapId;
  /** Spawns a player killed or that reset after a fight with it: less XP there for a while. Game shares one over all maps. */
  repeatXp = new RepeatXp();
  /** The jobs on this map: work spots, minigames and what they change in the world. */
  private work: JobSystems;
  /** The quests with places on this map. */
  private quests: Quests;
  private items = new PlayerItems(this);
  private credit = new FightCredit(this.balls, { spawnKey: (id) => this.npcs.spawnKey(id), repeatXp: () => this.repeatXp, tell: (id, text) => this.tell(id, text) });
  /** Players that went through a door with E, until Game takes them through (see takeDoorPass). */
  private doorPasses = new Map<string, Door>();

  /** What a door says to a player; Game changes it for the door to the arena. */
  doorHint: (door: Door) => string = (door) => door.hint;

  /** See stateOf. */
  private npcStates = new WeakMap<Ball, { version: string; state: BallState }>();

  /** `makeQuests`: other quests than those of the map (for a private battle). */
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
    this.npcs = new NpcSpawns(this.balls, map, mapId, this.work);
    const questWorld: QuestWorld = {
      random,
      tell: (id, event) => this.jobs.tell(id, event),
      spawnFriendly: (name, x, y) => this.npcs.spawnFriendly(name, x, y),
      callNpc: (type, x, y) => this.npcs.callNpc(type, x, y),
      enterBattle: (id) => this.startCrossing(id),
      openDialog: (id, dialog, place) => {
        const player = this.player(id);
        if (player) this.quests.open(player, dialog, place);
      },
      talking: (id) => this.quests.dialogOf(id) !== null,
      ball: (id) => this.balls.get(id),
      damage: (id, amount) => this.damage(id, amount),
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
    this.work.extraActions = (player) => [...this.quests.actions(player), ...this.doorActions(player)];
  }

  /** E at a door of this map (see Insides of houses in docs/DESIGN.md): Game takes the player through it (see takeDoorPass). */
  private doorActions(player: Ball): KeyAction[] {
    return DOORS.filter((door) => door.from === this.mapId).map((door) => ({
      distance: distanceToSpot(player, { x: door.x, y: door.y, radius: DOOR_RADIUS }),
      hint: this.doorHint(door),
      act: () => {
        if (this.mayLeave(player)) this.doorPasses.set(player.id, door);
      },
    }));
  }

  /** Can this player leave where it is? Not during a match or right after a hit in the arena: then it is told so. */
  private mayLeave(player: Ball): boolean {
    if (player.fighting) {
      this.tell(player.id, ARENA_NOTICES.fighting);
      return false;
    }
    if (!mustStay(player, this.mapId)) return true;
    this.jobs.tell(player.id, { type: "notice", text: ARENA_STAY_NOTICE });
    return false;
  }

  /** The door a player just went through with E, if it did; it is forgotten here. */
  takeDoorPass(id: string): Door | undefined {
    const door = this.doorPasses.get(id);
    this.doorPasses.delete(id);
    return door;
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

  /** A player leaves for another copy of this map (into or out of a private battle): its screen gets black. */
  startCrossing(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.crossing) return;
    ball.crossing = { phase: "out", ms: 0 };
    ball.vx = 0;
    ball.vy = 0;
    delete ball.recalling;
    this.jobs.tell(id, { type: "fade" });
  }

  isCrossing(id: string): boolean {
    return this.balls.get(id)?.crossing !== undefined;
  }

  /** The players whose screen is black now: Game moves them. */
  crossed(): string[] {
    return [...this.balls.values()].filter((b) => b.crossing?.phase === "out" && b.crossing.ms >= SCREEN_FADE_MS).map((b) => b.id);
  }

  /** A player starts a recall, to a place in the starter town (otherwise its player spawn). Walking (in a movement step after this) or damage stops it. */
  startRecall(id: string, to?: { x: number; y: number }): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.recalling || ball.crossing || !this.mayLeave(ball)) return;
    if (ball.tutorial?.newcomer) {
      this.tell(id, NEWCOMER_RECALL_NOTICE);
      return;
    }
    ball.recalling = { ms: 0, fromSeq: ball.steps?.at(-1)?.seq ?? ball.inputSeq, ...(to ? { to } : {}) };
  }

  /** Takes the players whose recall is done out of this world. */
  takeRecalled(): Ball[] {
    const done = [...this.balls.values()].filter((b) => b.recalling && b.recalling.ms >= RECALL_MS);
    for (const b of done) this.balls.delete(b.id);
    return done;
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

  /** A player that was just added goes on counting the movement steps of its ball from before. */
  continueSteps(id: string, before: Ball): void {
    const ball = this.balls.get(id);
    if (!ball) return;
    ball.inputSeq = before.inputSeq;
    ball.steps = before.steps;
    ball.stepBudget = before.stepBudget;
    ball.input = before.input;
  }

  /** What to save of a player in the world now; undefined if there is no such player. */
  progress(id: string): SavedProgress | undefined {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return undefined;
    return progressOf(ball, this.mapId);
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
    this.work.key(ball, pressed);
  }

  /** A player chooses an answer in its dialog, or closes it (null). */
  answer(id: string, option: number | null): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) this.quests.answer(ball, option);
  }

  /** See PlayerItems for what a player does with its items. */
  dropItem(id: string, slot: number): void {
    this.items.dropItem(id, slot);
  }

  /** See PlayerItems. */
  moveItem(id: string, from: number, to: number): void {
    this.items.moveItem(id, from, to);
  }

  /** See PlayerItems. */
  buy(id: string, item: ItemType): void {
    this.items.buy(id, item);
  }

  /** See PlayerItems. */
  bank(id: string, action: BankAction): void {
    this.items.bank(id, action);
  }

  /** See PlayerItems. */
  sell(id: string, action: SellAction): void {
    this.items.sell(id, action);
  }

  /** See PlayerItems. */
  useItem(id: string, slot: number): void {
    this.items.useItem(id, slot);
  }

  /** See PlayerItems. */
  drinkPotion(id: string): void {
    this.items.drinkPotion(id);
  }

  /** See PlayerItems. */
  unequip(id: string, slot: EquipmentSlot): void {
    this.items.unequip(id, slot);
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
    const obstacles = obstaclesNear(ball, step, [...this.balls.values(), ...this.obstacles]);
    moveBy(ball, ((to.x - ball.x) / away) * step, ((to.y - ball.y) / away) * step, { map: this.map, obstacles, blocks: blockedForPlayers });
  }

  /** The elemental spells a player can switch to now. Empty for NPCs. */
  private availableSpells(ball: Ball): Element[] {
    if (ball.isNpc) return [];
    if (ball.balanced) return [...ELEMENTS];
    if (this.isNearWizard(ball.id)) return [...ELEMENTS];
    return ELEMENTS.filter((e) => ball.unlockedSpells.has(e));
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

  /**
   * A movement step arrived for a player: the keys held in step `seq` at the client. Steps run in
   * order in tick (one per MOVE_STEP_MS that passes); a step with a number that already arrived is
   * ignored. At most MAX_LATE_STEPS + one tick of steps wait; older ones are dropped.
   */
  setInput(id: string, input: MoveInput, seq: number): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    const steps = (ball.steps ??= []);
    const last = steps.at(-1)?.seq ?? ball.inputSeq;
    if (seq <= last) return;
    const { up, down, left, right } = input;
    steps.push({ seq, input: { up, down, left, right } });
    const max = MAX_LATE_STEPS + TICK_MS / MOVE_STEP_MS;
    while (steps.length > max) ball.inputSeq = steps.shift()!.seq;
  }

  /**
   * Runs the movement steps that arrived for the players, but never more than the time that has
   * passed allows (plus MAX_LATE_STEPS that arrived late), so nobody can walk faster.
   */
  private runSteps(players: readonly Ball[], npcs: readonly Ball[], dtMs: number, frozen: ReadonlySet<string>): void {
    const perTick = dtMs / MOVE_STEP_MS;
    for (const p of players) {
      p.stepBudget = Math.min((p.stepBudget ?? 0) + perTick, MAX_LATE_STEPS + perTick);
      const steps = p.steps ?? [];
      // A tiny margin against rounding: 50 / (50 / 3) is not exactly 3.
      const count = Math.min(steps.length, Math.floor(p.stepBudget + 1e-6));
      if (count === 0) continue;
      p.stepBudget = Math.max(0, p.stepBudget - count);
      const factor = frozen.has(p.id) ? 0 : this.speedFactor(p, npcs);
      const hidden = this.hiddenFrom(p.id);
      const map = mapForNewcomer(this.map, p.tutorial?.newcomer);
      const reach = (count * MOVE_SPEED * Math.max(1, factor) * MOVE_STEP_MS) / 1000;
      const obstacles = obstaclesNear(p, reach, [...npcs.filter((npc) => blocksWay(npc) && !hidden.has(npc.id) && !spares(npc.brain, p)), ...this.obstacles]);
      for (const step of steps.splice(0, count)) {
        stepPlayer(p, step.input, obstacles, map, factor);
        this.work.moved(p, step.input);
        p.input = step.input;
        p.inputSeq = step.seq;
        if (p.recalling && step.seq > p.recalling.fromSeq && isWalking(p)) delete p.recalling;
        if (p.unlocking && step.seq > p.unlocking.fromSeq && isWalking(p)) this.stopUnlocking(p);
      }
    }
  }

  /** How fast a player moves now, as a factor of MOVE_SPEED: slows from NPCs, snow and shooting, debug fast; 0 while frozen. */
  private speedFactor(player: Ball, npcs: readonly Ball[]): number {
    if (player.frozenMs !== undefined || player.crossing || player.countdown) return 0;
    const shooting = this.attacks.isShooting(player) ? 1 - SHOOTING_SLOW_PERCENT / 100 : 1;
    return playerSpeedFactor(player.id, npcs) * floorSpeedFactor(player, this.map) * shooting * (player.debugFast && !player.fighting ? DEBUG_FAST_FACTOR : 1);
  }

  /** A player fights in another combat style. */
  setStyle(id: string, style: CombatStyle): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.style = style;
    updatePlayerStats(ball); // attack follows the active style
  }

  /** A player holds the mouse button down to shoot or swing at this point, or lets it go (null). */
  aim(id: string, at: { x: number; y: number } | null): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (!at) {
      delete ball.aim;
      return;
    }
    if (!ball.aim) ball.clicked = { x: at.x, y: at.y };
    ball.aim = { x: at.x, y: at.y };
  }

  /**
   * Switches the active element (elemental spell) of a player, but only to a spell that is
   * available: unlocked at its altar, or any while near the Wizard. Trying a locked one tells the
   * player SPELL_LOCKED_NOTICE. In its first steps a player has no elemental spells yet.
   */
  setElement(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.tutorial?.newcomer || element === ball.element) return;
    if (!this.availableSpells(ball).includes(element)) {
      this.tell(id, SPELL_LOCKED_NOTICE);
      return;
    }
    ball.element = element;
    updatePlayerStats(ball); // attack follows the active element
  }

  /** A player takes the pet of an element, if it is unlocked, or puts its pet away (null). */
  choosePet(id: string, pet: Element | null): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (pet === null) delete ball.pet;
    else if (petUnlocked(styleLevels(ball.styleXp ?? emptyStyleXp()), pet)) ball.pet = pet;
  }

  /**
   * Debug: moves the active element of a player in its active combat style one level up or down, by setting its XP
   * to the start of that level. Stays within level 1 to MAX_LEVEL.
   */
  changeLevel(id: string, change: 1 | -1): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || !ball.styleXp) return;
    const xp = cloneStyleXp(ball.styleXp);
    const level = levelForXp(xp[ball.style][ball.element]) + change;
    if (level < 1 || level > MAX_LEVEL) return;
    xp[ball.style][ball.element] = xpForLevel(level);
    setStyleXp(ball, xp);
    updatePlayerStats(ball);
  }

  /** Debug: heals a player to max health. */
  heal(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.fighting) return;
    ball.health = ball.maxHealth;
  }

  /** Debug: gives a player coins. */
  giveCoins(id: string, coins: number): void {
    const ball = this.balls.get(id);
    if (ball && !ball.isNpc) ball.coins = (ball.coins ?? 0) + coins;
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
    delete ball.poison;
    delete ball.recalling;
    this.stopUnlocking(ball);
  }

  /** Debug: switches walking DEBUG_FAST_FACTOR times faster on or off for a player. */
  toggleFast(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugFast = !ball.debugFast;
  }

  /** Debug: switches dealing DEBUG_STRONG_FACTOR times more damage on or off for a player, and tells it. */
  toggleStrong(id: string): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.debugStrong = !ball.debugStrong;
    this.jobs.tell(id, { type: "questNews", text: `${DEBUG_STRONG_FACTOR}x damage: ${ball.debugStrong ? "on" : "off"}` });
  }

  /**
   * Deals damage. At 0 health the ball dies and is removed from the world;
   * a dead NPC respawns after NPC_RESPAWN_MS. An NPC with phases left goes on to the next one
   * instead, with full health and behind its shield. Nothing hurts who is behind a shield.
   * `overTime`: all of it is damage over time (burning, ...), not a hit.
   */
  damage(id: string, amount: number, overTime = false): void {
    const ball = this.balls.get(id);
    if (!ball || amount <= 0 || ball.crossing || ball.shielded || ball.evading || ball.ward?.untouchable || ball.watching) return;
    const lost = Math.min(ball.health, amount);
    ball.health -= lost;
    this.damageLog.add(ball, lost, overTime, this.timeMs);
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
      if (arena && ball.rival) this.jobs.tell(ball.rival.id, { type: "questNews", text: `You defeated ${ball.name}!` });
      if (!ball.isNpc && !arena) count((ball.counts ??= {}), DEATHS);
      // A dead character keeps its progress, but starts on the player spawn (from the arena: in the barracks) with full health.
      const progress = this.progress(id);
      if (progress) this.playerDeaths.push({ id, mapId: this.mapId, x: ball.x, y: ball.y, name: ball.name, progress: { ...progress, mapId: arena ? "barracks" : STARTER_MAP, position: null, health: null } });
      this.balls.delete(id);
      this.deaths.push(id);
      if (ball.isNpc) this.quests.defeated(ball, [...(ball.foughtBy ?? [])].flatMap((p) => this.balls.get(p) ?? []));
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
    const npcs = all.filter((b) => b.isNpc);
    const players = all.filter((b) => !b.isNpc);
    // A developer with its free camera on is not there for NPCs, fights and hazards.
    const targets = players.filter((p) => !p.watching);
    // Frozen balls (hit by a Yeti) cannot move or attack this tick.
    const frozen = thaw(all, dtMs);
    this.explore(players);
    // Players cannot move through NPCs, altars or blocking terrain.
    // NPCs with a slow (e.g. Ents) slow down the player they have aggro on; snow slows too.
    // Frozen players run their steps with speed 0: they stand still.
    this.runSteps(players, npcs, dtMs, frozen);
    // Jobs: minigames go on; a player who walked away, switched element or is gone stops.
    this.work.tick(this.balls, dtMs);
    this.quests.tick(this.balls, dtMs);
    coolDownPotions(players, dtMs);
    for (const npc of npcs) if (npc.brain) switchElement(npc, npc.brain, dtMs);
    // NPCs chase players in range and return home when they get too far away.
    // A Mammoth that gets aggro by itself calls the Mammoths around it.
    const started = npcs.filter((npc) => npc.brain && updateNpcTarget(npc, npc.brain, targets));
    callHerd(started, npcs);
    const solid = all.filter(blocksWay);
    const obstacles = [...solid, ...this.obstacles];
    const stuck: Ball[] = [];
    for (const npc of npcs) {
      const brain = npc.brain;
      if (!brain || brain.mode === "home") continue; // most NPCs stand still
      // A friend of the Giant cannot hold him back either: they walk through each other.
      const inTheWay = brain.spares ? [...solid.filter((b) => b.isNpc || !spares(brain, b)), ...this.obstacles] : obstacles;
      const returning = brain.mode === "returning";
      moveNpc(npc, brain, dtMs, targets, obstaclesNear(npc, (brain.speed * dtMs) / 1000, inTheWay), this.map, (target) => this.attacks.npcClearShot(npc, target));
      // Home again after a fight: it reset (an evading NPC already did when it started to evade).
      if (returning && (brain.mode as NpcBrain["mode"]) === "home") this.credit.resetFight(npc); // moveNpc changed the mode
      // An evading NPC that is stuck is put at home; another one is gone and back at home as a new NPC.
      if (gaveUp(brain) && npc.evading) teleportHome(npc, brain);
      else if (gaveUp(brain) && this.npcs.respawns(npc.id)) stuck.push(npc);
    }
    // Players touching an altar unlock its elemental spell.
    this.altarUnlocks.start(players);
    // Ranged and magic shoot, melee swings.
    this.attacks.attackPlayers(players, dtMs, frozen);
    tickArena(players, dtMs);
    this.attacks.attackNpcs(npcs, targets, dtMs, frozen);
    // All damage of this tick (swings, projectiles, the floor, burning, poison and fire bullets) is applied at the same time.
    const damage = this.attacks.resolve(all, dtMs);
    addDamage(damage, this.fireSpitters.tick(this.timeMs, this.timeMs + dtMs, targets));
    const overTime = floorDamage(targets, this.map, dtMs);
    addDamage(overTime, burnDamage(all, dtMs));
    addDamage(overTime, poisonDamage(all, dtMs));
    addDamage(damage, overTime);
    this.timeMs += dtMs;
    for (const [id, amount] of damage) this.damage(id, amount, overTime.get(id) === amount);
    this.damageLog.tick(this.timeMs, dtMs, (id) => this.balls.has(id));
    // An NPC that is cheesed (it takes damage, but deals none and hardly moves) goes home and cannot be hurt.
    for (const npc of npcs) {
      if (!npc.brain || !this.balls.has(npc.id) || !watchCheese(npc, npc.brain, dtMs)) continue;
      this.credit.resetFight(npc);
      delete npc.burn;
      delete npc.poison;
    }
    for (const p of players) {
      if (p.recalling) p.recalling.ms += dtMs;
      if (!p.crossing) continue;
      p.crossing.ms += dtMs;
      if (p.crossing.phase === "in" && p.crossing.ms >= SCREEN_FADE_MS) delete p.crossing;
    }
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
    const version = `${ball.x} ${ball.y} ${ball.health} ${ball.frozenMs !== undefined} ${ball.shielded} ${ball.evading} ${ball.phase} ${ball.element} ${ball.style} ${ball.maxHealth} ${ball.weakSpot} ${ball.shakes}`;
    let made = this.npcStates.get(ball);
    if (made?.version !== version) this.npcStates.set(ball, (made = { version, state: this.describe(ball) }));
    return made.state;
  }

  private describe(full: Ball): BallState {
    return ballState(full, this.availableSpells(full), full.isNpc ? 1 : this.speedFactor(full, [...this.balls.values()]));
  }
}

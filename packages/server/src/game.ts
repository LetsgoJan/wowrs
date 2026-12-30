import {
  ANCIENT_ENT,
  BATTLE_MAP,
  STARTING_ZONE_MAP,
  type CameraView,
  type PrivateBattle,
  type WatchTarget,
  type WatchableBattle,
  ARENA_MAPS,
  MAPS,
  MAP_IDS,
  STARTER_MAP,
  ARENA_BOARD_PLACE,
  ARENA_BOARD_RANGE,
  isGuestName,
  newArenaRecord,
  type ArenaRecord,
  type ArenaSettings,
  inArena,
  otherMap,
  playerSpawnPoint,
  validateName,
  worldSize,
  type CombatStyle,
  type Element,
  type Feats,
  type ItemType,
  type EquipmentSlot,
  SHOP_NOTICES,
  type Door,
  type GameMap,
  type MapId,
  type MoveInput,
  type NameResult,
  type PlayerPossessions,
} from "@prymoris/shared";
import { ArenaHall } from "./arenaHall";
import type { SavedProgress } from "./progress";
import type { Viewer } from "./quests";
import type { MapState } from "./stateMessage";
import type { Battle } from "./battle";
import type { SoloChoice } from "./ball";
import type { Bone } from "@prymoris/shared";
import { createSoloFight } from "./solo/fights";
import { Crews } from "./crew/crews";
import { VillageAttack } from "./villageAttack";
import { WizardTrial } from "./wizardTrial";
import { RepeatXp } from "./repeatXp";
import { Trades } from "./trades";
import type { AddPlayerOptions } from "./playerProgress";
import type { BankAction, SellAction } from "./playerItems";
import { World, type OwnState, type PlayerDeath, type Random } from "./world";

/** What a developer reads when the battle it wants to watch is gone. */
export const BATTLE_OVER_NOTICE = "That battle is over.";

/** A free camera: the World its player stands in, the one it watches (`battle`: the private battle of this player), and where it is there. */
interface Camera {
  home: World;
  world: World;
  battle?: { id: string; kind: PrivateBattle };
  x: number;
  y: number;
}

/**
 * The whole game: one World per map (Frelyord and the starter town). Knows which map every
 * player is on, passes player actions to that World, and moves players between maps when they
 * teleport at a Wizard or recall. A player that fights the sea in the fishing village, or the Wizard of the
 * starting zone, does that in a private copy of the town map (see Forty Paces and Start of the game in docs/DESIGN.md).
 */
export class Game {
  /** The maps all players share. */
  readonly worlds: Record<MapId, World>;
  /** Repeat XP (see repeatXp.ts), the same on every map. */
  readonly repeatXp = new RepeatXp();
  /** The settings of the arena, and the duel or ranked match that is going on. */
  readonly arena: ArenaHall;
  /** The trades between players. */
  readonly trades: Trades;
  /** The private battles, by the id of the player in it. `started`: the player sees everything, and the fight has begun. */
  private battles = new Map<string, { world: World; kind: PrivateBattle; battle: Battle; started: boolean; outside?: { x: number; y: number } }>();
  /** Who died in a private battle that is gone already, until it is taken (see takeDeaths and takePlayerDeaths). */
  private battleDeaths: { ids: string[]; players: PlayerDeath[] } = { ids: [], players: [] };
  private random: Random;
  /** The crew jobs that are going on, and who waits for one (see Crew jobs in docs/DESIGN.md). */
  readonly crews: Crews;
  /** The free cameras of developers (see Free camera in docs/DESIGN.md). */
  private cameras = new Map<string, Camera>();

  /** `maps`: the maps to play on; a map that is left out (in tests) is the real one. */
  constructor(random: Random = Math.random, maps: Partial<Record<MapId, GameMap>> = MAPS) {
    this.random = random;
    this.worlds = Object.fromEntries(MAP_IDS.map((id) => [id, new World(random, maps[id] ?? MAPS[id], id)])) as Record<MapId, World>;
    for (const world of Object.values(this.worlds)) {
      world.repeatXp = this.repeatXp;
      world.spawnNpcs();
      world.spawnWizards();
      world.spawnJobNpcs();
      world.spawnQuestNpcs();
    }
    this.crews = new Crews(this.worlds, random, this.repeatXp);
    this.worlds.town.crews = this.crews;
    this.arena = new ArenaHall(this.worlds.town, this.worlds.barracks);
    this.trades = new Trades(Object.values(this.worlds), (id, text) => this.worldOf(id)?.tell(id, text));
    this.worlds.barracks.doorHint = (door) => (toArena(door) ? this.arena.doorHint() : door.hint);
  }

  /** The World a player is in, or undefined. */
  worldOf(id: string): World | undefined {
    return this.allWorlds().find((w) => w.hasBall(id));
  }

  private allWorlds(): World[] {
    return [...MAP_IDS.map((m) => this.worlds[m]), ...[...this.battles.values()].map((b) => b.world), ...this.crews.worlds()];
  }

  /** Where every player in the game is (not in a private battle, not dead), with its name. */
  playerPlaces(): { name: string; mapId: MapId; x: number; y: number }[] {
    return MAP_IDS.flatMap((mapId) =>
      this.worlds[mapId]
        .snapshot()
        .filter((b) => !b.isNpc)
        .map((b) => ({ name: b.name, mapId, x: b.x, y: b.y })),
    );
  }

  /** Where the living Ancient Ents are in Eldergrove (see The Eldergrove Ancient in docs/DESIGN.md). */
  ancientEnts(): { x: number; y: number }[] {
    return this.worlds.town.snapshot().filter((b) => b.isNpc && b.name === ANCIENT_ENT).map(({ x, y }) => ({ x, y }));
  }

  /** The private battles that are going on, for developers to watch. */
  watchableBattles(): WatchableBattle[] {
    return [...this.battles].flatMap(([id, { world, kind }]) => {
      const name = world.playerName(id);
      return name === undefined ? [] : [{ id, name, kind }];
    });
  }

  /**
   * A developer turns its free camera on or off, or lets it watch another map or a private battle (`watch`; nothing: the
   * map of its ball). It starts at its ball, at the player in the battle, or at the player spawn of another map. Not while
   * its own ball is in a private battle or a match. Whether it is on now.
   */
  setFreeCamera(id: string, on: boolean, watch?: WatchTarget): boolean {
    const mapId = MAP_IDS.find((m) => this.worlds[m].hasBall(id));
    if (!on || !mapId || this.arena.isFighting(id)) {
      this.stopFreeCamera(id);
      return false;
    }
    const home = this.worlds[mapId];
    const camera = this.cameraFor(id, home, watch ?? { mapId });
    if (camera) {
      this.cameras.set(id, camera);
      home.setWatching(id, true);
    } else {
      home.tell(id, BATTLE_OVER_NOTICE);
    }
    return this.cameras.has(id);
  }

  /** A camera of this player, where it starts; null when the battle is over. */
  private cameraFor(id: string, home: World, watch: WatchTarget): Camera | null {
    if ("battle" in watch) {
      const battle = this.battles.get(watch.battle);
      const player = battle?.world.player(watch.battle);
      return battle && player ? { home, world: battle.world, battle: { id: watch.battle, kind: battle.kind }, x: player.x, y: player.y } : null;
    }
    const world = this.worlds[watch.mapId];
    const { x, y } = world === home ? home.player(id)! : playerSpawnPoint(world.map);
    return { home, world, x, y };
  }

  /** Moves a free camera, but not off its map. */
  moveCamera(id: string, x: number, y: number): void {
    const camera = this.cameras.get(id);
    if (!camera) return;
    const size = worldSize(camera.world.map);
    camera.x = Math.max(0, Math.min(size.width, x));
    camera.y = Math.max(0, Math.min(size.height, y));
  }

  /** What the free camera of a player watches and where it is there, or null when it has none. */
  cameraOf(id: string): CameraView | null {
    const camera = this.cameras.get(id);
    if (!camera) return null;
    return { mapId: camera.world.mapId, ...(camera.battle ? { private: camera.battle.kind } : {}), x: camera.x, y: camera.y };
  }

  /** The id of the player whose private battle this player watches with its free camera, or undefined. */
  battleWatchedBy(id: string): string | undefined {
    return this.cameras.get(id)?.battle?.id;
  }

  /**
   * Turns off the free cameras of players that are no longer on their map (another map, dead, gone) or that fight a match,
   * and those that watch a battle that is over; their ids.
   */
  endLostCameras(): string[] {
    const lost = [...this.cameras].filter(([id, { home, world, battle }]) => !home.hasBall(id) || this.arena.isFighting(id) || (battle && !world.hasBall(battle.id))).map(([id]) => id);
    for (const id of lost) this.stopFreeCamera(id);
    return lost;
  }

  private stopFreeCamera(id: string): void {
    if (this.cameras.delete(id)) this.worldOf(id)?.setWatching(id, false);
  }

  /** The map a player is on, or undefined. */
  mapOf(id: string): MapId | undefined {
    return this.worldOf(id)?.mapId;
  }

  hasBall(id: string): boolean {
    return this.worldOf(id) !== undefined;
  }

  /** Checks a player name against the rules and the names of the players on every map. `existing`: see validateName. */
  validatePlayerName(rawName: string, existing = false): NameResult {
    return validateName(rawName, this.allWorlds().flatMap((w) => w.playerNames()), existing);
  }

  /** Adds a player on the map of its saved progress; a new character starts in the starter town. Who left in the arena comes back in the barracks. */
  addPlayer(id: string, rawName: string, options: AddPlayerOptions = {}): NameResult {
    const { progress } = options;
    const name = this.validatePlayerName(rawName, progress !== undefined);
    if (!name.ok) return name;
    if (progress?.position && inArena(progress.mapId, progress.position.x, progress.position.y)) {
      return this.worlds.barracks.addPlayer(id, name.name, { ...options, progress: { ...progress, mapId: "barracks", position: null } });
    }
    return this.worlds[progress?.mapId ?? STARTER_MAP].addPlayer(id, name.name, options);
  }

  renamePlayer(id: string, name: string): void {
    this.worldOf(id)?.renamePlayer(id, name);
  }

  /** A player is about to leave the game: a match it is in is lost, and its trade stops. To call before it is saved. */
  forfeit(id: string): void {
    this.arena.forfeit(id);
    this.trades.cancel(id);
  }

  removePlayer(id: string): void {
    this.forfeit(id);
    this.crews.stopWaiting(id);
    this.worldOf(id)?.removePlayer(id);
  }

  /** A player goes on with other progress and maybe another name, as if it just joined (what it was doing stops). */
  replacePlayer(id: string, name: string, progress: SavedProgress): void {
    this.arena.cancel(id);
    this.trades.cancel(id);
    const from = this.worldOf(id);
    const before = from?.takePlayer(id);
    if (!from || !before) return;
    from.removePlayer(id);
    this.addPlayer(id, name, { progress });
    this.worldOf(id)?.continueSteps(id, before);
  }

  /** The id of the player with this name on any map, or undefined. */
  playerId(name: string): string | undefined {
    for (const world of this.allWorlds()) {
      const id = world.playerId(name);
      if (id !== undefined) return id;
    }
    return undefined;
  }

  progress(id: string): SavedProgress | undefined {
    return this.worldOf(id)?.progress(id);
  }

  /** What is kept of every living player for the progression board; it can be changed. */
  playerFeats(): { name: string; feats: Feats }[] {
    return Object.values(this.worlds).flatMap((world) => world.players().map((p) => ({ name: p.name, feats: (p.feats ??= {}) })));
  }

  /** The action key of jobs (E) pressed or released by a player. E at a door takes it through (see Insides of houses in docs/DESIGN.md). */
  jobKey(id: string, pressed: boolean): void {
    const crew = this.crews.jobOf(id);
    if (crew) return crew.going ? crew.key(id, pressed) : undefined;
    const world = this.worldOf(id);
    if (!world) return;
    world.jobKey(id, pressed);
    const door = world.takeDoorPass(id);
    if (!door) return;
    const intoArena = toArena(door);
    const refused = intoArena ? this.arena.refuses(world.player(id)!) : null;
    if (refused) {
      world.tell(id, refused);
      return;
    }
    const ball = world.takePlayer(id)!;
    this.worlds[door.to].putPlayerOnSpawn(ball, door.arrive);
    if (intoArena) this.arena.entered(ball);
  }

  /** A player at the arena board chooses other settings for the arena. */
  setArena(id: string, settings: ArenaSettings): void {
    const { barracks } = this.worlds;
    const ball = barracks.player(id);
    if (!ball || Math.hypot(ball.x - ARENA_BOARD_PLACE.x, ball.y - ARENA_BOARD_PLACE.y) > ARENA_BOARD_RANGE) return;
    const refused = this.arena.change(settings);
    if (refused) barracks.tell(id, refused);
  }

  /** The ranked matches of a player; null for a guest, that cannot play them. */
  arenaRecord(id: string): ArenaRecord | null {
    const ball = this.worldOf(id)?.player(id);
    return ball && !isGuestName(ball.name) ? (ball.arena ?? newArenaRecord()) : null;
  }

  /** Drops the item in a slot of a player's inventory. */
  dropItem(id: string, slot: number): void {
    this.worldOf(id)?.items.dropItem(id, slot);
  }

  /** Moves an item of a player's inventory to another slot. */
  moveItem(id: string, from: number, to: number): void {
    this.worldOf(id)?.items.moveItem(id, from, to);
  }

  /** A player chooses an answer in its dialog, or closes it (null). */
  answer(id: string, option: number | null): void {
    this.worldOf(id)?.answer(id, option);
  }

  /** What a player explored of Frelyord, as text (null: no such player). */
  exploredOf(id: string): string | null {
    return this.worldOf(id)?.exploredOf(id) ?? null;
  }

  /** What only this player is told: its coins and inventory, the job it is doing, its quests and job events. */
  ownState(id: string): OwnState | undefined {
    return this.worldOf(id)?.ownState(id);
  }

  /** The coins and inventory of a player, for that player only. */
  possessions(id: string): PlayerPossessions | undefined {
    return this.worldOf(id)?.possessions(id);
  }

  playerName(id: string): string | undefined {
    return this.worldOf(id)?.playerName(id);
  }

  /** The name and active element of a player on any map, or undefined. */
  playerInfo(id: string): { name: string; element: Element } | undefined {
    return this.worldOf(id)?.playerInfo(id);
  }

  /** A player buys one of an article in the Wizard's shop. */
  buy(id: string, item: ItemType): void {
    this.worldOf(id)?.items.buy(id, item);
  }

  /** A player moves items between its inventory and its bank (near the Banker). */
  bank(id: string, action: BankAction): void {
    this.worldOf(id)?.items.bank(id, action);
  }

  /** A player sells armour to the Shopkeeper (near him). */
  sell(id: string, action: SellAction): void {
    this.worldOf(id)?.items.sell(id, action);
  }

  /** A player fuses armour at the forge. */
  fuse(id: string, slots: readonly number[], item: string): void {
    this.worldOf(id)?.items.fuse(id, slots, item);
  }

  /** A player uses (clicks) the item in a slot of its inventory. */
  useItem(id: string, slot: number): void {
    this.worldOf(id)?.items.useItem(id, slot);
  }

  drinkPotion(id: string): void {
    this.worldOf(id)?.items.drinkPotion(id);
  }

  /** A player takes off what it wears in a slot. */
  unequip(id: string, slot: EquipmentSlot): void {
    this.worldOf(id)?.items.unequip(id, slot);
  }

  /**
   * A player near a Wizard goes to the other map, on its player spawn, when it unlocked teleporting (with a teleport
   * scroll). Returns whether it did.
   */
  teleport(id: string): boolean {
    const from = this.worldOf(id);
    if (!from || !from.isNearWizard(id)) return false;
    if (!from.teleportUnlocked(id)) {
      const hasScroll = from.possessions(id)?.inventory.includes("teleportScroll");
      from.tell(id, hasScroll ? SHOP_NOTICES.scrollUnused : SHOP_NOTICES.teleportLocked);
      return false;
    }
    const ball = from.takePlayer(id)!;
    this.worlds[otherMap(from.mapId)].putPlayerOnSpawn(ball);
    return true;
  }

  /** A player at the Bone Pit puts a skeleton together. */
  buildSkeleton(id: string, bones: readonly Bone[]): void {
    this.worldOf(id)?.buildSkeleton(id, bones);
  }

  /** A player starts a recall: after RECALL_MS it is in the starter town (see tick). */
  startRecall(id: string): void {
    if (this.crews.jobOf(id)) return; // it leaves the job first
    this.worldOf(id)?.startRecall(id);
  }

  setInput(id: string, input: MoveInput, seq: number): void {
    this.worldOf(id)?.setInput(id, input, seq);
  }

  setElement(id: string, element: Element): void {
    if (this.crews.jobOf(id)) return; // it keeps the element of the job
    this.worldOf(id)?.setElement(id, element);
  }

  setStyle(id: string, style: CombatStyle): void {
    this.worldOf(id)?.setStyle(id, style);
  }

  aim(id: string, at: { x: number; y: number } | null): void {
    const crew = this.crews.jobOf(id);
    if (crew) return crew.going ? crew.aim(id, at) : undefined;
    this.worldOf(id)?.aim(id, at);
  }

  choosePet(id: string, pet: Element | null): void {
    this.worldOf(id)?.choosePet(id, pet);
  }

  damage(id: string, amount: number): void {
    this.worldOf(id)?.damage(id, amount);
  }

  heal(id: string): void {
    this.worldOf(id)?.debug.heal(id);
  }

  giveCoins(id: string, coins: number): void {
    this.worldOf(id)?.debug.giveCoins(id, coins);
  }

  debugElement(id: string, element: Element): void {
    if (!this.crews.jobOf(id)) this.worldOf(id)?.debug.setElement(id, element);
  }

  toggleFast(id: string): void {
    this.worldOf(id)?.debug.toggleFast(id);
  }

  toggleStrong(id: string): void {
    this.worldOf(id)?.debug.toggleStrong(id);
  }

  changeLevel(id: string, change: 1 | -1): void {
    this.worldOf(id)?.debug.changeLevel(id, change);
  }

  unlockSpell(id: string, element: Element): void {
    this.worldOf(id)?.unlockSpell(id, element);
  }

  tick(dtMs: number): void {
    this.updateBattles();
    this.crews.update();
    const worlds = this.allWorlds();
    for (const world of worlds) world.tick(dtMs);
    this.arena.tick(dtMs);
    for (const world of worlds) {
      for (const ball of world.takeRecalled()) {
        delete ball.footing;
        this.worlds[STARTER_MAP].putPlayerOnSpawn(ball, ball.recalling?.to);
      }
    }
    this.trades.tick(dtMs);
    for (const m of MAP_IDS) for (const id of this.worlds[m].crossed()) if (!this.crews.takes(id)) this.startBattle(id, this.worlds[m]);
  }

  /**
   * A player goes on, at the same place, in its own copy of the village, or of the starting zone when it did not defeat the
   * Wizard there yet. It cannot walk out of it: only it and who it fights are there.
   */
  private startBattle(id: string, from: World): void {
    const solo = from.player(id)?.soloFight;
    if (solo) return this.startSoloFight(id, from, solo);
    const kind: PrivateBattle = from.player(id)?.tutorial?.newcomer === "trial" ? "trial" : "village";
    let battle!: Battle;
    const world = new World(this.random, kind === "trial" ? STARTING_ZONE_MAP : BATTLE_MAP, from.mapId, (questWorld) => [
      (battle = kind === "trial" ? new WizardTrial(questWorld, id) : new VillageAttack(questWorld, id)),
    ]);
    world.repeatXp = this.repeatXp;
    movePlayer(id, from, world);
    battle.prepare();
    this.battles.set(id, { world, kind, battle, started: false });
  }

  /** A player goes to the arena of a solo boss (see Solo bosses in docs/DESIGN.md). The arena has places of its own: where the player was is remembered. */
  private startSoloFight(id: string, from: World, solo: SoloChoice): void {
    const player = from.player(id)!;
    delete player.soloFight;
    const outside = { x: player.x, y: player.y };
    let battle!: Battle;
    const world = new World(this.random, ARENA_MAPS[solo.boss], from.mapId, (questWorld) => [(battle = createSoloFight(questWorld, id, solo))]);
    world.repeatXp = this.repeatXp;
    world.outside = outside;
    movePlayer(id, from, world);
    Object.assign(player, playerSpawnPoint(world.map));
    battle.prepare();
    this.battles.set(id, { world, kind: solo.boss, battle, started: false, outside });
  }

  /**
   * The fight begins when its player sees everything. Players whose battle is over go back to the shared map, again with a
   * black screen in between. Battles that their player left (dead, recalled, disconnected) are gone.
   */
  private updateBattles(): void {
    for (const [id, going] of this.battles) {
      const { world, battle } = going;
      if (!world.hasBall(id)) {
        // It can have died since the last tick (the debug damage): its death must not be gone with the battle.
        this.battleDeaths.ids.push(...world.takeDeaths());
        this.battleDeaths.players.push(...world.takePlayerDeaths());
        this.battles.delete(id);
      } else if (!going.started) {
        if (world.isCrossing(id)) continue;
        going.started = true;
        battle.start();
      } else if (world.crossed().includes(id)) {
        const player = world.player(id)!;
        if (going.outside) Object.assign(player, going.outside);
        delete player.footing;
        movePlayer(id, world, this.worlds[world.mapId]);
        this.battles.delete(id);
      } else if (!battle.isOn()) {
        world.startCrossing(id);
      }
    }
  }

  takeDeaths(): string[] {
    return [...this.battleDeaths.ids.splice(0), ...this.allWorlds().flatMap((w) => w.takeDeaths())];
  }

  takePlayerDeaths(): PlayerDeath[] {
    return [...this.battleDeaths.players.splice(0), ...this.allWorlds().flatMap((w) => w.takePlayerDeaths())];
  }

  /** The ids of the NPCs that are not there for a player (see World.hiddenFrom). */
  hiddenFrom(id: string): ReadonlySet<string> {
    const camera = this.cameras.get(id);
    if (camera?.battle) return camera.world.hiddenFrom(camera.battle.id); // it sees what the player in the battle sees
    const viewer = camera && camera.home.player(id);
    if (camera && viewer) return camera.world.hiddenFor(viewer);
    return this.worldOf(id)?.hiddenFrom(id) ?? new Set();
  }

  /** The same for a dead player, that still looks at the place where it died. */
  hiddenFor(mapId: MapId, viewer: Viewer): ReadonlySet<string> {
    return this.worlds[mapId].hiddenFor(viewer);
  }

  /** What happened on every shared map this tick: server time, all balls and the fire bullets. */
  takeStates(): MapState[] {
    return MAP_IDS.map((m) => takeState(this.worlds[m]));
  }

  /** The same for the crew jobs, by the ids of the players in it. */
  takeCrewStates(): Map<string[], MapState> {
    return new Map(this.crews.runs.map((run) => [run.players(), { ...takeState(run.world), private: run.kind, crew: run.job.scene() }]));
  }

  /** The same for the private battles, by the id of the player in it. */
  takeBattleStates(): Map<string, MapState> {
    return new Map([...this.battles].filter(([id, { world }]) => world.hasBall(id)).map(([id, { world, kind, battle }]) => [id, { ...takeState(world), private: kind, ...(battle.scene ? { scene: battle.scene() } : {}) }]));
  }
}

/** Is this the door from the barracks to the arena? */
function toArena(door: Door): boolean {
  return inArena(door.to, door.arrive.x, door.arrive.y);
}

function takeState(world: World): MapState {
  return { mapId: world.mapId, time: world.time, balls: world.places(), stateOf: (id) => world.stateOf(id), ...world.takeBulletEvents(), ...world.takeProjectileEvents(), swings: world.takeSwings(), damage: world.takeDamage(), work: world.workState() };
}

/** Moves a player to another copy of its map, with what it still has to be told. */
function movePlayer(id: string, from: World, to: World): void {
  const ball = from.takePlayer(id);
  if (!ball) return;
  to.putPlayer(ball);
  for (const event of from.jobs.takeEvents(id)) to.jobs.tell(id, event);
}

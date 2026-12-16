import {
  MAPS,
  MAP_IDS,
  STARTER_MAP,
  otherMap,
  validateName,
  type BallState,
  type BulletHit,
  type BulletShot,
  type Element,
  type ItemType,
  SHOP_NOTICES,
  type GameMap,
  type MapId,
  type MoveInput,
  type NameResult,
  type PlayerPossessions,
  type WorkState,
} from "@wowrs/shared";
import type { SavedProgress } from "./progress";
import { World, type AddPlayerOptions, type OwnState, type PlayerDeath, type Random } from "./world";

/**
 * The whole game: one World per map (Frelyord and the starter town). Knows which map every
 * player is on, passes player actions to that World, and moves players between maps when they
 * teleport at a Wizard or recall.
 */
export class Game {
  readonly worlds: Record<MapId, World>;

  constructor(random: Random = Math.random, maps: Record<MapId, GameMap> = MAPS) {
    this.worlds = Object.fromEntries(MAP_IDS.map((id) => [id, new World(random, maps[id], id)])) as Record<MapId, World>;
    for (const world of Object.values(this.worlds)) {
      world.spawnNpcs();
      world.spawnWizards();
      world.spawnJobNpcs();
      world.spawnQuestNpcs();
    }
  }

  /** The World a player is in, or undefined. */
  worldOf(id: string): World | undefined {
    return MAP_IDS.map((m) => this.worlds[m]).find((w) => w.hasBall(id));
  }

  /** The map a player is on, or undefined. */
  mapOf(id: string): MapId | undefined {
    return this.worldOf(id)?.mapId;
  }

  hasBall(id: string): boolean {
    return this.worldOf(id) !== undefined;
  }

  /** Checks a player name against the rules and the names of the players on every map. */
  validatePlayerName(rawName: string): NameResult {
    return validateName(rawName, MAP_IDS.flatMap((m) => this.worlds[m].playerNames()));
  }

  randomElement(): Element {
    return this.worlds[STARTER_MAP].randomElement();
  }

  /** Adds a player on the map of its saved progress; a new character starts in the starter town. */
  addPlayer(id: string, rawName: string, options: AddPlayerOptions = {}): NameResult {
    const name = this.validatePlayerName(rawName);
    if (!name.ok) return name;
    return this.worlds[options.progress?.mapId ?? STARTER_MAP].addPlayer(id, name.name, options);
  }

  renamePlayer(id: string, name: string): void {
    this.worldOf(id)?.renamePlayer(id, name);
  }

  removePlayer(id: string): void {
    this.worldOf(id)?.removePlayer(id);
  }

  /** A player goes on with other progress and maybe another name, as if it just joined (what it was doing stops). */
  replacePlayer(id: string, name: string, progress: SavedProgress): void {
    const from = this.worldOf(id);
    const before = from?.takePlayer(id);
    if (!from || !before) return;
    from.removePlayer(id);
    this.addPlayer(id, name, { progress });
    this.worldOf(id)?.continueSteps(id, before);
  }

  /** The id of the player with this name on any map, or undefined. */
  playerId(name: string): string | undefined {
    for (const m of MAP_IDS) {
      const id = this.worlds[m].playerId(name);
      if (id !== undefined) return id;
    }
    return undefined;
  }

  progress(id: string): SavedProgress | undefined {
    return this.worldOf(id)?.progress(id);
  }

  /** The action key of jobs (E) pressed or released by a player. */
  jobKey(id: string, pressed: boolean): void {
    this.worldOf(id)?.jobKey(id, pressed);
  }

  /** Drops the item in a slot of a player's inventory. */
  dropItem(id: string, slot: number): void {
    this.worldOf(id)?.dropItem(id, slot);
  }

  /** A player chooses an answer in its dialog, or closes it (null). */
  answer(id: string, option: number | null): void {
    this.worldOf(id)?.answer(id, option);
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

  /** A player near a Wizard goes to the other map, on its player spawn. Returns whether it did. */
  /** The name and active element of a player on any map, or undefined. */
  playerInfo(id: string): { name: string; element: Element } | undefined {
    return this.worldOf(id)?.playerInfo(id);
  }

  /** A player buys one of an article in the Wizard's shop. */
  buy(id: string, item: ItemType): void {
    this.worldOf(id)?.buy(id, item);
  }

  /** A player moves items between its inventory and its bank (near the Banker). */
  bank(id: string, action: Parameters<World["bank"]>[1]): void {
    this.worldOf(id)?.bank(id, action);
  }

  /** A player uses (clicks) the item in a slot of its inventory. */
  useItem(id: string, slot: number): void {
    this.worldOf(id)?.useItem(id, slot);
  }

  /** Teleporting needs a Wizard nearby and teleporting unlocked (with a teleport scroll). */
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

  /** A player starts a recall: after RECALL_MS it is in the starter town (see tick). */
  startRecall(id: string): void {
    this.worldOf(id)?.startRecall(id);
  }

  setInput(id: string, input: MoveInput, seq: number): void {
    this.worldOf(id)?.setInput(id, input, seq);
  }

  setElement(id: string, element: Element): void {
    this.worldOf(id)?.setElement(id, element);
  }

  damage(id: string, amount: number): void {
    this.worldOf(id)?.damage(id, amount);
  }

  heal(id: string): void {
    this.worldOf(id)?.heal(id);
  }

  giveCoins(id: string, coins: number): void {
    this.worldOf(id)?.giveCoins(id, coins);
  }

  toggleFast(id: string): void {
    this.worldOf(id)?.toggleFast(id);
  }

  changeLevel(id: string, change: 1 | -1): void {
    this.worldOf(id)?.changeLevel(id, change);
  }

  unlockSpell(id: string, element: Element): void {
    this.worldOf(id)?.unlockSpell(id, element);
  }

  tick(dtMs: number): void {
    for (const m of MAP_IDS) this.worlds[m].tick(dtMs);
    for (const m of MAP_IDS) {
      for (const ball of this.worlds[m].takeRecalled()) this.worlds[STARTER_MAP].putPlayerOnSpawn(ball, ball.recalling?.to);
    }
  }

  takeDeaths(): string[] {
    return MAP_IDS.flatMap((m) => this.worlds[m].takeDeaths());
  }

  takePlayerDeaths(): PlayerDeath[] {
    return MAP_IDS.flatMap((m) => this.worlds[m].takePlayerDeaths());
  }

  /** The ids of the NPCs that are not there for a player (see World.hiddenFrom). */
  hiddenFrom(id: string): ReadonlySet<string> {
    return this.worldOf(id)?.hiddenFrom(id) ?? new Set();
  }

  /** What happened on every map this tick: server time, all balls and the fire bullets. */
  takeStates(): { mapId: MapId; time: number; balls: BallState[]; shots: BulletShot[]; hits: BulletHit[]; work: WorkState }[] {
    return MAP_IDS.map((m) => {
      const world = this.worlds[m];
      return { mapId: m, time: world.time, balls: world.snapshot(), ...world.takeBulletEvents(), work: world.workState() };
    });
  }
}

import {
  ARENA_MAPS,
  BATTLE_MAP,
  CREW_MAPS,
  MAPS,
  SOLO_PLACES,
  STARTING_ZONE_MAP,
  isCrewJob,
  isSoloBoss,
  mapForNewcomer,
  type BallState,
  type Bounty,
  type CrewJobId,
  type GameMap,
  type JobView,
  type MapId,
  type NewcomerStep,
  type PlayerPossessions,
  type PrivateBattle,
  type QuestView,
  type SoloBoss,
  type WorkState,
} from "@prymoris/shared";
import { crewView } from "./crew/crewView";
import { soloCamera } from "./solo/soloView";
import { Predictor } from "./prediction";
import { StepBatcher } from "./stepBatcher";
import type { Whereabouts } from "./worldMap";

function battleMap(battle: PrivateBattle): GameMap {
  if (isCrewJob(battle)) return CREW_MAPS[battle];
  if (isSoloBoss(battle)) return ARENA_MAPS[battle];
  return battle === "trial" ? STARTING_ZONE_MAP : BATTLE_MAP;
}

/** What the client knows of the game being played: all of it from the server, but the prediction of the own ball. */
export class Session {
  /** The id of the own ball; null outside the game (on the title screen). */
  myId: string | null = null;
  /** The map the player is on. */
  mapId: MapId | null = null;
  /** The private battle the own player is in, or null. */
  /** Where the player comes back from a crew job. */
  crewHome: Whereabouts | null = null;
  inPrivate: PrivateBattle | null = null;
  /** What the free camera watches when that is not the map of the own ball (another map, or a private battle), or null. */
  watching: { mapId: MapId; private: PrivateBattle | null } | null = null;
  /** The first steps a new character is in (see Start of the game in docs/DESIGN.md); undefined once they are done. */
  newcomer: NewcomerStep | undefined = undefined;
  /** Predicts the own ball, so moving responds right away (new for every ball on the server). */
  predictor = new Predictor();
  stepBatcher = new StepBatcher();
  /** The balls of the last state, or null. */
  lastBalls: BallState[] | null = null;
  /** The own ball as it was when the player died, until it respawns: the view stays there. */
  fallen: BallState | null = null;
  /** The own coins and inventory; null until the server told them. */
  possessions: PlayerPossessions | null = null;
  /** A dropped item since the last "you" message (so dropping a potion makes no gulp). */
  droppedItem = false;
  /** The job the own player is doing, and when (performance.now()) it started. */
  ownJob: JobView | null = null;
  ownJobStartedAt = 0;
  /** The server said the own job attempt succeeded (it says so just before the job ends). */
  jobRewarded = false;
  /** What everybody sees of the jobs on this map. */
  work: WorkState | null = null;
  ownBounty: Bounty | null = null;
  quests: QuestView[] = [];
  /** What the action key does here, e.g. "Press {action} to talk", or null. */
  actionHint: string | null = null;

  /** The name of the player that asks this one to trade, or null. */
  askedToTrade: string | null = null;

  /** Forgets everything: back on the title screen. */
  reset(): void {
    Object.assign(this, new Session());
  }

  /** The own ball is a new one on the server (joined or respawned): its steps start at 1, also on the same map. */
  newBall(): void {
    this.mapId = null;
    this.predictor = new Predictor();
    this.stepBatcher = new StepBatcher();
  }

  /** The own player died: its ball stays where it was, and it does nothing anymore. */
  die(now: number): void {
    const me = this.me();
    this.fallen = me ? { ...me, ...this.predictor.position(now), health: 0, recall: undefined } : null;
    this.ownJob = null;
    this.actionHint = null;
    this.askedToTrade = null;
  }

  /** The own ball in the last state. */
  me(): BallState | undefined {
    return this.lastBalls?.find((b) => b.id === this.myId);
  }

  /** The map the own player walks on, with a wall around what it cannot leave: a private battle, or the starting zone. */
  walkingMap(): GameMap | null {
    if (this.inPrivate) return battleMap(this.inPrivate);
    return this.mapId && mapForNewcomer(MAPS[this.mapId], this.newcomer);
  }

  /** The map on the screen: that of the own ball, or what the free camera watches. */
  get shownMapId(): MapId | null {
    return this.watching?.mapId ?? this.mapId;
  }

  /** The map on the screen with the wall around it (see walkingMap). */
  shownMap(): GameMap | null {
    if (!this.watching) return this.walkingMap();
    return this.watching.private ? battleMap(this.watching.private) : MAPS[this.watching.mapId];
  }

  /** The solo boss whose arena is on the screen, or null. */
  get shownArena(): SoloBoss | null {
    const battle = this.watching ? this.watching.private : this.inPrivate;
    return isSoloBoss(battle) ? battle : null;
  }

  /** The crew job the player is doing, or null. Its field is on no map. */
  get crewJob(): CrewJobId | null {
    return !this.watching && isCrewJob(this.inPrivate) ? this.inPrivate : null;
  }

  /** The camera that stands still, in an arena and on the field of a crew job; null: it follows the own ball. */
  stillCamera(screen: { width: number; height: number }): { x: number; y: number; zoom: number } | null {
    if (this.crewJob) return crewView(this.crewJob, screen);
    return this.shownArena && soloCamera(screen);
  }

  /** The map to draw. */
  get drawnMap(): GameMap | null {
    if (this.crewJob) return CREW_MAPS[this.crewJob];
    if (this.shownArena) return ARENA_MAPS[this.shownArena];
    return this.shownMapId && MAPS[this.shownMapId];
  }

  /** Where the player is (dead: where it died), or null outside the game. In the arena of a solo boss it is where that begins. */
  whereabouts(now: number): Whereabouts | null {
    if (this.myId && this.crewJob) return this.crewHome;
    if (this.myId && this.mapId && isSoloBoss(this.inPrivate)) {
      const { x, y } = SOLO_PLACES[this.inPrivate];
      return { mapId: this.mapId, x, y };
    }
    const at = this.fallen ?? this.predictor.position(now) ?? this.me();
    return this.myId && this.mapId && at ? { mapId: this.mapId, x: at.x, y: at.y } : null;
  }
}

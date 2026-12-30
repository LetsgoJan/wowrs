import { BULLET_RANGE, VIEW_MARGIN, ballChange, inView, workKey, type WorkKind, type BallState, type BossScene, type CrewScene, type BulletHit, type BulletShot, type DamageDone, type MapId, type MeleeSwing, type PrivateBattle, type ProjectileEnd, type ProjectileShot, type ServerMessage, type ViewSize, type WorkState } from "@prymoris/shared";
import type { PlacedEnd } from "./shooting";

/** Everything on one map after a tick. */
export interface MapState {
  mapId: MapId;
  time: number;
  /** Where every ball is. */
  balls: readonly { id: string; x: number; y: number }[];
  /** What clients see of the ball with this id. Only asked for balls that a player sees, before the next tick. */
  stateOf: (id: string) => BallState;
  shots: BulletShot[];
  hits: BulletHit[];
  /** Projectiles of ranged and magic shot this tick, and those that hit a ball (nothing: none). */
  projectiles?: ProjectileShot[];
  projectileEnds?: PlacedEnd[];
  /** Swings of melee this tick (nothing: none). */
  swings?: MeleeSwing[];
  /** The damage to show of this tick (nothing: none). */
  damage?: DamageDone[];
  work: WorkState;
  /** Only there in a private battle. */
  private?: PrivateBattle;
  /** Only there with a solo boss: what the player sees besides the balls. */
  scene?: BossScene;
  /** Only there in a crew job: what the players see besides the balls. */
  crew?: CrewScene;
}

/** Rounds to this many decimals. */
function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * A ball as it is sent: places and speeds to 1/100 of a unit, health to 1/10, progress to 1/1000.
 * More precision is not visible, costs traffic, and would make a change of a ball out of every tiny one.
 */
export function forSending(ball: BallState): BallState {
  const sent: BallState = { ...ball, x: round(ball.x, 2), y: round(ball.y, 2), vx: round(ball.vx, 2), vy: round(ball.vy, 2), health: round(ball.health, 1) };
  if (ball.recall !== undefined) sent.recall = round(ball.recall, 3);
  if (ball.unlocking) sent.unlocking = { ...ball.unlocking, progress: round(ball.unlocking.progress, 3) };
  return sent;
}

/** The rounded ball by the state it was made of: an NPC that did not change keeps the same state, and so the same rounded one. */
const rounded = new WeakMap<BallState, BallState>();

function sendable(state: BallState): BallState {
  let sent = rounded.get(state);
  if (!sent) rounded.set(state, (sent = forSending(state)));
  return sent;
}

/** A bullet as it is sent: its direction to 1/10000, the time it was fired to 1/10 ms. */
export function shotForSending(shot: BulletShot): BulletShot {
  return { ...shot, x: round(shot.x, 2), y: round(shot.y, 2), dx: round(shot.dx, 4), dy: round(shot.dy, 4), firedAt: round(shot.firedAt, 1) };
}

/** A projectile as it is sent, rounded like a bullet; how far it flies to 1/100. */
export function projectileForSending(shot: ProjectileShot): ProjectileShot {
  return { ...shot, x: round(shot.x, 2), y: round(shot.y, 2), dx: round(shot.dx, 4), dy: round(shot.dy, 4), firedAt: round(shot.firedAt, 1), reach: round(shot.reach, 2) };
}

/** A swing as it is sent: its place and range to 1/100, its angle to 1/1000. */
export function swingForSending(swing: MeleeSwing): MeleeSwing {
  return { ...swing, x: round(swing.x, 2), y: round(swing.y, 2), angle: round(swing.angle, 3), range: round(swing.range, 2), at: round(swing.at, 1) };
}

const WORK_KINDS: readonly WorkKind[] = ["bubbles", "stumps", "rocks"];

/** What a player was sent before: its next state message has only what is different (see stateDelta.ts). */
export class SentState {
  balls = new Map<string, BallState>();
  /** The work objects near it, in JSON, by workKey. */
  work = new Map<string, string>();
  /** The scene of a solo boss or a crew job, in JSON. */
  scene: string | undefined;
}

/** A work object of this tick, ready to send. */
interface WorkEntry {
  kind: WorkKind;
  key: string;
  place: { x: number; y: number };
  json: string;
}

/**
 * Makes the state messages of one map for one tick. Every player gets only the balls near its
 * screen, and of those only what changed. The work for a ball is done once, however many players see it.
 */
export class StateMessages {
  private states = new Map<string, BallState>();
  /** What changed on a ball, in JSON, by the state that a player had of it ("": nothing). */
  private changes = new Map<BallState, string>();
  private byId: Map<string, { x: number; y: number }>;
  private work: WorkEntry[];

  private shots: BulletShot[];
  private hits: BulletHit[];
  private projectiles: ProjectileShot[];
  private projectileEnds: PlacedEnd[];
  private swings: MeleeSwing[];
  private damage: DamageDone[];
  private time: number;
  /** The scene in JSON, with numbers to 1/1000. */
  private scene: string | undefined;

  constructor(private state: MapState) {
    this.byId = new Map(state.balls.map((b) => [b.id, b]));
    this.work = WORK_KINDS.flatMap((kind) =>
      state.work[kind].map((o: { id?: number; x: number; y: number }) => ({ kind, key: workKey(kind, o), place: o, json: JSON.stringify(o) })),
    );
    this.shots = state.shots.map(shotForSending);
    this.hits = state.hits.map((h) => ({ ...h, time: round(h.time, 1) }));
    this.projectiles = (state.projectiles ?? []).map(projectileForSending);
    this.projectileEnds = state.projectileEnds ?? [];
    this.swings = (state.swings ?? []).map(swingForSending);
    this.damage = (state.damage ?? []).map((d) => ({ ...d, x: round(d.x, 1), y: round(d.y, 1), amount: round(d.amount, 2), at: round(d.at, 1) }));
    this.time = round(state.time, 1);
    const scene = state.scene ?? state.crew;
    this.scene = scene && JSON.stringify(scene, (_key, value: unknown) => (typeof value === "number" ? round(value, 3) : value));
  }

  /** Where the ball with this id is. */
  placeOf(id: string): { x: number; y: number } | undefined {
    return this.byId.get(id);
  }

  /**
   * The state message for a player that looks at `center` on a screen of size `view`, without the balls that are not
   * there for it, or null when nothing changed for it. `sent` is what it was sent before, and is brought up to date:
   * the message has to be sent.
   */
  messageFor(sent: SentState, center: { x: number; y: number }, view: ViewSize, hidden: ReadonlySet<string> = new Set()): string | null {
    const { mapId } = this.state;
    const { time, hits, shots, projectileEnds } = this;
    const near = new Map<string, BallState>();
    const whole: BallState[] = [];
    const changed: string[] = [];
    for (const b of this.state.balls) {
      if (!inView(center, view, b) || hidden.has(b.id)) continue;
      const state = this.stateOf(b.id);
      near.set(b.id, state);
      const before = sent.balls.get(b.id);
      if (!before) whole.push(state);
      else if (before !== state) {
        const change = this.changeJson(before, state);
        if (change) changed.push(change);
      }
    }
    const gone = [...sent.balls.keys()].filter((id) => !near.has(id));
    // A bullet fired outside the view can fly into it.
    const shotsNear = shots.filter((s) => inView(center, view, s, VIEW_MARGIN + BULLET_RANGE));
    // A projectile shot outside the view can fly into it: as far as its reach (the Dragon's is long).
    const projectilesNear = this.projectiles.filter((s) => inView(center, view, s, VIEW_MARGIN + s.reach));
    // Only the ends of projectiles near: those of the others mean nothing to this player.
    const endsNear: ProjectileEnd[] = projectileEnds.filter((e) => inView(center, view, e, VIEW_MARGIN)).map((e) => ({ id: e.id, time: round(e.time, 1) }));
    const swingsNear = this.swings.filter((s) => near.has(s.id));
    // Also of who died of it: that ball was there until now.
    const damageNear = this.damage.filter((d) => near.has(d.id) || sent.balls.has(d.id));
    const work = this.workFor(sent, center, view);
    sent.balls = near;
    const scene = sent.scene === this.scene ? undefined : this.scene;
    sent.scene = this.scene;
    if (whole.length === 0 && changed.length === 0 && gone.length === 0 && shotsNear.length === 0 && hits.length === 0 && projectilesNear.length === 0 && endsNear.length === 0 && swingsNear.length === 0 && damageNear.length === 0 && work === null && scene === undefined) return null;
    const head = {
      type: "state",
      mapId,
      time,
      ...(this.state.private ? { private: this.state.private } : {}),
      ...(hits.length > 0 ? { hits } : {}),
      ...(shotsNear.length > 0 ? { shots: shotsNear } : {}),
      ...(endsNear.length > 0 ? { projectileEnds: endsNear } : {}),
      ...(projectilesNear.length > 0 ? { projectiles: projectilesNear } : {}),
      ...(swingsNear.length > 0 ? { swings: swingsNear } : {}),
      ...(damageNear.length > 0 ? { damage: damageNear } : {}),
      ...(whole.length > 0 ? { balls: whole } : {}),
      ...(gone.length > 0 ? { gone } : {}),
    } satisfies Extract<ServerMessage, { type: "state" }>;
    let json = JSON.stringify(head).slice(0, -1);
    if (changed.length > 0) json += `,"changed":[${changed.join(",")}]`;
    if (work !== null) json += `,"work":${work}`;
    if (scene !== undefined) json += `,"${this.state.crew ? "crew" : "scene"}":${scene}`;
    return `${json}}`;
  }

  /**
   * The work objects near the player that it does not have like this yet, and the keys of those it had that
   * are not near any more, in JSON (a WorkChange), or null when that is nothing. Brings `sent` up to date.
   */
  private workFor(sent: SentState, center: { x: number; y: number }, view: ViewSize): string | null {
    const near = new Map<string, string>();
    const came: Record<WorkKind, string[]> = { bubbles: [], stumps: [], rocks: [] };
    for (const o of this.work) {
      if (!inView(center, view, o.place)) continue;
      near.set(o.key, o.json);
      if (sent.work.get(o.key) !== o.json) came[o.kind].push(o.json);
    }
    const gone = [...sent.work.keys()].filter((key) => !near.has(key));
    sent.work = near;
    const parts = WORK_KINDS.filter((kind) => came[kind].length > 0).map((kind) => `"${kind}":[${came[kind].join(",")}]`);
    if (gone.length > 0) parts.push(`"gone":${JSON.stringify(gone)}`);
    return parts.length > 0 ? `{${parts.join(",")}}` : null;
  }

  private stateOf(id: string): BallState {
    let state = this.states.get(id);
    if (!state) this.states.set(id, (state = sendable(this.state.stateOf(id))));
    return state;
  }

  private changeJson(before: BallState, now: BallState): string {
    let json = this.changes.get(before);
    if (json === undefined) {
      const change = ballChange(before, now);
      this.changes.set(before, (json = change ? JSON.stringify(change) : ""));
    }
    return json;
  }
}

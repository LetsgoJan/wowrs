import { BULLET_RANGE, VIEW_MARGIN, inView, type BulletHit, type BulletShot, type MapId, type ServerMessage, type ViewSize, type WorkState } from "@wowrs/shared";

/** Everything on one map after a tick. */
export interface MapState {
  mapId: MapId;
  time: number;
  /** Where every ball is. */
  balls: readonly { id: string; x: number; y: number }[];
  /** The BallState of the ball with this id, in JSON. Only asked for balls that a player sees, before the next tick. */
  jsonOf: (id: string) => string;
  shots: BulletShot[];
  hits: BulletHit[];
  work: WorkState;
  /** Only there in a private battle. */
  private?: true;
}

/**
 * Makes the state messages of one map for one tick. Every player gets only the balls near its
 * screen. A ball is turned into JSON at most once, however many players see it.
 */
export class StateMessages {
  private json = new Map<string, string>();
  private byId: Map<string, { x: number; y: number }>;

  constructor(private state: MapState) {
    this.byId = new Map(state.balls.map((b) => [b.id, b]));
  }

  /** Where the ball with this id is. */
  placeOf(id: string): { x: number; y: number } | undefined {
    return this.byId.get(id);
  }

  /** The state message for a player that looks at `center` on a screen of size `view`, without the balls that are not there for it. */
  messageFor(center: { x: number; y: number }, view: ViewSize, hidden: ReadonlySet<string> = new Set()): string {
    const { balls, jsonOf: _jsonOf, shots, ...rest } = this.state;
    const near = balls.filter((b) => !hidden.has(b.id) && inView(center, view, b)).map((b) => this.ballJson(b.id));
    const head = {
      type: "state",
      ...rest,
      // A bullet fired outside the view can fly into it.
      shots: shots.filter((s) => inView(center, view, s, VIEW_MARGIN + BULLET_RANGE)),
    } satisfies Omit<Extract<ServerMessage, { type: "state" }>, "balls">;
    return `${JSON.stringify(head).slice(0, -1)},"balls":[${near.join(",")}]}`;
  }

  private ballJson(id: string): string {
    let json = this.json.get(id);
    if (json === undefined) {
      json = this.state.jsonOf(id);
      this.json.set(id, json);
    }
    return json;
  }
}

import { MAPS, NO_INPUT, closestTarget, type ClientMessage, type MoveInput } from "@prymoris/shared";
import { Aiming } from "./aiming";
import type { FreeCamera } from "./freeCamera";
import type { MouseInput } from "./mouseInput";
import type { Session } from "./session";
import { Stick, keysTowards, type VisibleStick } from "./sticks";
import type { ViewZoom } from "./viewZoom";

interface Point {
  x: number;
  y: number;
}

/** How far from the player (units) the point is that an attack with the stick goes to: only its direction counts. */
const AIM_DISTANCE = 200;

/** The parts of the client that fingers work on. */
export interface TouchParts {
  canvas: HTMLCanvasElement;
  session: Session;
  send(msg: ClientMessage): void;
  onMove(input: MoveInput): void;
  freeCamera: Pick<FreeCamera, "on">;
  /** A finger on a button or a panel of the game does what the mouse does there. */
  mouse: Pick<MouseInput, "hasControlAt" | "move" | "press" | "releaseItem">;
  viewZoom: Pick<ViewZoom, "zoomBy">;
  /** Is the stats panel at this point of the screen? A tap on it expands or collapses it. */
  onStatsPanel(at: Point): boolean;
  onStatsTap(): void;
}

/** A finger that zooms, together with another one. */
interface PinchFinger {
  id: number;
  at: Point;
}

/**
 * Playing on a touch screen (see Controls in docs/DESIGN.md): a stick for walking under a finger on the left half of the
 * game, one for attacking on the right half. Every finger does its own thing, so both work together.
 * Two fingers that land on the same half zoom.
 */
export class TouchInput {
  private parts: TouchParts;
  private walking: Stick | null = null;
  private attacking: Stick | null = null;
  /** The finger on a button or a panel, that works like the mouse. */
  private pointing: number | null = null;
  /** The two fingers that zoom, or null. */
  private pinch: [PinchFinger, PinchFinger] | null = null;
  /** Its own, so that a mouse lying next to a touch screen does not aim too. */
  private aiming = new Aiming();

  constructor(parts: TouchParts) {
    this.parts = parts;
  }

  /** Listens to the fingers on the game. */
  listen(): void {
    const { canvas } = this.parts;
    const byFinger = (f: (e: PointerEvent) => void) => (e: PointerEvent) => {
      if (e.pointerType === "touch") f(e);
    };
    // Without this the browser plays every tap again as a click of the mouse.
    canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener("pointerdown", byFinger((e) => {
      // Like a click on the game: the chat line and other fields lose the keyboard.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      this.down(e.pointerId, { x: e.offsetX, y: e.offsetY }, performance.now());
    }));
    canvas.addEventListener("pointermove", byFinger((e) => this.move(e.pointerId, { x: e.offsetX, y: e.offsetY })));
    canvas.addEventListener("pointerup", byFinger((e) => this.up(e.pointerId, { x: e.offsetX, y: e.offsetY }, performance.now())));
    canvas.addEventListener("pointercancel", byFinger((e) => this.lost(e.pointerId)));
    window.addEventListener("blur", () => this.cancel());
  }

  /** A finger landed on the game. */
  down(id: number, at: Point, now: number): void {
    const { canvas, session, mouse } = this.parts;
    if (!session.myId || session.fallen) return;
    if (this.parts.onStatsPanel(at)) {
      this.parts.onStatsTap();
      return;
    }
    if (mouse.hasControlAt(at.x, at.y)) {
      if (this.pointing !== null) return;
      this.pointing = id;
      mouse.move(at);
      mouse.press(at.x, at.y, 0, false, now);
      return;
    }
    if (this.pinch) return;
    const left = at.x < canvas.clientWidth / 2;
    const stick = left ? this.walking : this.attacking;
    if (!stick) {
      if (left) this.walking = new Stick(id, at);
      else this.attacking = new Stick(id, at);
    } else if (!stick.pushed) {
      // A second finger next to one that did nothing yet: they zoom.
      this.lost(stick.pointerId);
      this.pinch = [{ id: stick.pointerId, at: stick.middle }, { id, at }];
    }
  }

  move(id: number, at: Point): void {
    if (this.pointing === id) this.parts.mouse.move(at);
    for (const stick of [this.walking, this.attacking]) if (stick?.pointerId === id) stick.move(at);
    const finger = this.pinch?.find((f) => f.id === id);
    if (!finger) return;
    const before = this.pinchWidth();
    finger.at = at;
    const { session, viewZoom } = this.parts;
    if (session.shownMapId) viewZoom.zoomBy(MAPS[session.shownMapId], this.pinchWidth() / before);
  }

  /** A finger left the screen. On the stick for attacking without pushing it, it was a tap: one attack, with help to aim. */
  up(id: number, at: Point, now: number): void {
    this.move(id, at);
    if (this.pointing === id) this.parts.mouse.releaseItem(0, at, false);
    if (this.attacking?.pointerId === id && !this.attacking.pushed) this.tap(now);
    this.lost(id);
  }

  /** How far the two fingers that zoom are apart (pixels). */
  private pinchWidth(): number {
    const [a, b] = this.pinch!;
    return Math.max(1, Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y));
  }

  /** The game lost this finger: it lets go, without a tap or a click. */
  lost(id: number): void {
    if (this.pinch?.some((f) => f.id === id)) this.pinch = null;
    if (this.pointing === id) {
      this.pointing = null;
      this.parts.mouse.releaseItem(0, null, false);
      this.parts.mouse.move(null);
    }
    if (this.walking?.pointerId === id) {
      this.walking = null;
      this.parts.onMove({ ...NO_INPUT });
    }
    if (this.attacking?.pointerId === id) {
      this.attacking = null;
      this.stopAttacking();
    }
  }

  /** Lets go of everything; fingers that are still down do nothing until they land again. */
  cancel(): void {
    this.pinch = null;
    for (const id of [this.pointing, this.walking?.pointerId, this.attacking?.pointerId]) if (id !== null && id !== undefined) this.lost(id);
  }

  /** Every frame: walks and attacks in the directions the sticks are pushed in. */
  update(now: number): void {
    if (this.parts.session.fallen) {
      this.cancel();
      return;
    }
    // Every frame, as a new ball or map starts without keys.
    if (this.walking) this.parts.onMove(keysTowards(this.walking.angle()));
    const angle = this.attacking?.angle() ?? null;
    const at = angle === null ? null : this.towards(angle, now);
    if (!at) this.stopAttacking();
    else {
      const msg = this.aiming.shooting ? this.aiming.update(now, at) : this.aiming.press(now, at);
      if (msg) this.parts.send(msg);
    }
  }

  /** The sticks to draw. */
  visible(): VisibleStick[] {
    return [this.walking, this.attacking].flatMap((s) => (s ? [{ middle: s.middle, knob: s.knob() }] : []));
  }

  stopAttacking(): void {
    const msg = this.aiming.release();
    if (msg) this.parts.send(msg);
  }

  /** The point of the world in this direction from the own ball, or null when it cannot attack. */
  private towards(angle: number, now: number): Point | null {
    const me = this.parts.session.predictor.position(now);
    if (!me || this.parts.freeCamera.on) return null;
    return { x: me.x + Math.cos(angle) * AIM_DISTANCE, y: me.y + Math.sin(angle) * AIM_DISTANCE };
  }

  /** One attack on the closest NPC in reach, or without one in the direction the player faces. */
  private tap(now: number): void {
    const { session } = this.parts;
    const ahead = this.towards(session.predictor.facing() ?? 0, now);
    const [me, at] = [session.me(), session.predictor.position(now)];
    if (!ahead || !me || !at || !session.mapId) return;
    const target = closestTarget(MAPS[session.mapId], { ...at, radius: me.radius }, me.style, session.possessions?.equipment ?? {}, session.lastBalls ?? []);
    this.parts.send(this.aiming.press(now, target ?? ahead));
    this.stopAttacking();
  }
}

import { MAPS, NO_INPUT, closestTarget, type BallState, type ClientMessage, type MoveInput } from "@prymoris/shared";
import { Aiming } from "./aiming";
import type { FreeCamera } from "./freeCamera";
import type { ItemMenu } from "./itemMenu";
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
/** Holding a finger on an item this long opens its menu. */
export const HOLD_MS = 450;
/** A finger that moved less than this (pixels) still holds or taps; further it drags. */
const HOLD_DISTANCE = 12;

/** A stick does nothing in the first moment after the finger landed (ms): another finger can still come, to zoom. */
export const STICK_DELAY_MS = 100;
/** A tap this close to a player (pixels) is on it. */
const PLAYER_SLACK = 10;
/** Two fingers that land within this time (ms), closer together than half the screen, zoom: also on both sides of the middle. */
export const PINCH_MS = 300;

/** The parts of the client that fingers work on. */
export interface TouchParts {
  canvas: HTMLCanvasElement;
  session: Session;
  send(msg: ClientMessage): void;
  onMove(input: MoveInput): void;
  /** A finger landed on the game itself: true when it did something there, so it is no stick. */
  onTap?(at: Point): boolean;
  freeCamera: Pick<FreeCamera, "on">;
  /** A finger on a button or a panel of the game does what the mouse does there. */
  mouse: Pick<MouseInput, "hasControlAt" | "playerAt" | "menuAt" | "move" | "press" | "releaseItem">;
  viewZoom: Pick<ViewZoom, "zoomBy">;
  /** Is the stats panel at this point of the screen? A tap on it expands or collapses it. */
  onStatsPanel(at: Point): boolean;
  onStatsTap(): void;
  /** Opens the menu of an item, next to the finger. */
  openMenu(menu: ItemMenu, at: Point): void;
  /** Another player was tapped. */
  onPlayer(player: BallState, at: Point): void;
}

/** A finger that zooms, together with another one. */
interface PinchFinger {
  id: number;
  at: Point;
}

/**
 * Playing on a touch screen (see Controls in docs/DESIGN.md): a stick for walking under a finger on the left half of the
 * game, one for attacking on the right half. Every finger does its own thing, so both work together.
 * Two fingers that land together zoom. While zooming, and with a finger that is left of it, nothing walks or attacks.
 */
export class TouchInput {
  private parts: TouchParts;
  private walking: Stick | null = null;
  private attacking: Stick | null = null;
  /** The finger on a button or a panel, that works like the mouse. */
  private pointing: number | null = null;
  /** The finger that landed on an item: it can become a tap, a drag or hold for the menu. */
  private held: { id: number; at: Point; since: number; menu: ItemMenu } | null = null;
  /** The two fingers that zoom, or null. */
  private pinch: [PinchFinger, PinchFinger] | null = null;
  /** The finger that is still down after zooming, or null: another one next to it zooms again. */
  private resting: PinchFinger | null = null;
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
    if (mouse.hasControlAt(at.x, at.y)) {
      if (this.pointing !== null || this.held) return;
      const menu = mouse.menuAt(at.x, at.y);
      if (menu) this.held = { id, at, since: now, menu };
      else this.press(id, at, now);
      return;
    }
    if (this.parts.onStatsPanel(at)) {
      this.parts.onStatsTap();
      return;
    }
    if (this.parts.onTap?.(at)) return;
    if (this.pinch) return;
    const near = (other: Point) => Math.hypot(at.x - other.x, at.y - other.y) < canvas.clientWidth / 2;
    if (this.resting && near(this.resting.at)) {
      this.pinch = [this.resting, { id, at }];
      this.resting = null;
      return;
    }
    const left = at.x < canvas.clientWidth / 2;
    const [same, other] = left ? [this.walking, this.attacking] : [this.attacking, this.walking];
    const together = (stick: Stick) => now - stick.since <= PINCH_MS && near(stick.finger);
    // A second finger right after the first, or next to one that did nothing yet: they zoom.
    const first = same ? (together(same) || !same.pushed ? same : null) : other && together(other) ? other : null;
    if (first) {
      this.lost(first.pointerId);
      this.pinch = [{ id: first.pointerId, at: first.finger }, { id, at }];
    } else if (!same) {
      if (left) this.walking = new Stick(id, at, now);
      else this.attacking = new Stick(id, at, now);
    }
  }

  /** The finger works like the mouse from now on. */
  private press(id: number, at: Point, now: number): void {
    this.pointing = id;
    this.parts.mouse.move(at);
    this.parts.mouse.press(at.x, at.y, 0, false, now);
  }

  move(id: number, at: Point): void {
    const { held } = this;
    if (held?.id === id && Math.hypot(at.x - held.at.x, at.y - held.at.y) >= HOLD_DISTANCE) {
      this.held = null;
      if (held.menu.drag) this.press(id, held.at, held.since);
    }
    if (this.pointing === id) this.parts.mouse.move(at);
    for (const stick of [this.walking, this.attacking]) if (stick?.pointerId === id) stick.move(at);
    if (this.resting?.id === id) this.resting.at = at;
    const finger = this.pinch?.find((f) => f.id === id);
    if (!finger) return;
    const before = this.pinchWidth();
    finger.at = at;
    const { session, viewZoom } = this.parts;
    if (session.shownMapId && !session.shownArena && !session.crewJob) viewZoom.zoomBy(MAPS[session.shownMapId], this.pinchWidth() / before);
  }

  /** A finger left the screen. On the stick for attacking without pushing it, it was a tap: one attack, with help to aim. */
  up(id: number, at: Point, now: number): void {
    this.move(id, at);
    const { held } = this;
    if (held?.id === id) {
      this.held = null;
      // Held long enough, but no frame came by to open the menu: still not a tap.
      if (held.menu.tap && now - held.since < HOLD_MS) this.press(id, held.at, now);
      else this.parts.openMenu(held.menu, held.at);
    }
    if (this.pointing === id) this.parts.mouse.releaseItem(0, at, false);
    const stick = [this.walking, this.attacking].find((s) => s?.pointerId === id);
    const player = stick && !stick.pushed && now - stick.since < HOLD_MS ? this.parts.mouse.playerAt(at.x, at.y, now, PLAYER_SLACK) : null;
    if (player) this.parts.onPlayer(player, at);
    else if (this.attacking?.pointerId === id) {
      const angle = this.attacking.angle();
      if (!this.attacking.pushed) this.tap(now);
      // A push so short that the stick did nothing yet is one attack that way.
      else if (!this.attacking.used && angle !== null) this.attackOnce(this.towards(angle, now), now);
    }
    this.lost(id);
  }

  /** How far the two fingers that zoom are apart (pixels). */
  private pinchWidth(): number {
    const [a, b] = this.pinch!;
    return Math.max(1, Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y));
  }

  /** The game lost this finger: it lets go, without a tap or a click. */
  lost(id: number): void {
    if (this.resting?.id === id) this.resting = null;
    if (this.pinch?.some((f) => f.id === id)) {
      this.resting = this.pinch.find((f) => f.id !== id)!;
      this.pinch = null;
    }
    if (this.held?.id === id) this.held = null;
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
    this.resting = null;
    this.held = null;
    for (const id of [this.pointing, this.walking?.pointerId, this.attacking?.pointerId]) if (id !== null && id !== undefined) this.lost(id);
  }

  /** Every frame: walks and attacks in the directions the sticks are pushed in, and opens the menu of an item that is held. */
  update(now: number): void {
    if (this.parts.session.fallen) {
      this.cancel();
      return;
    }
    if (this.held && now - this.held.since >= HOLD_MS) {
      const { menu, at } = this.held;
      this.held = null;
      this.parts.openMenu(menu, at);
    }
    // Every frame, as a new ball or map starts without keys.
    const ready = (stick: Stick | null) => (stick && now - stick.since >= STICK_DELAY_MS ? stick : null);
    const walking = ready(this.walking);
    if (walking) this.parts.onMove(keysTowards(walking.angle()));
    const attacking = ready(this.attacking);
    const angle = attacking?.angle() ?? null;
    if (attacking && angle !== null) attacking.used = true;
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
    const target = closestTarget(session.walkingMap() ?? MAPS[session.mapId], { ...at, radius: me.radius }, me.style, session.possessions?.equipment ?? {}, session.lastBalls ?? []);
    this.attackOnce(target ?? ahead, now);
  }

  private attackOnce(at: Point | null, now: number): void {
    if (!at) return;
    this.parts.send(this.aiming.press(now, at));
    this.stopAttacking();
  }
}

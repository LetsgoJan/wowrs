import type { ClientMessage } from "@prymoris/shared";

/** The point of the world under a point of the screen, with the camera on `camera` and this zoom. */
export function screenToWorld(
  screen: { x: number; y: number },
  size: { width: number; height: number },
  camera: { x: number; y: number },
  zoom: number,
): { x: number; y: number } {
  return { x: camera.x + (screen.x - size.width / 2) / zoom, y: camera.y + (screen.y - size.height / 2) / zoom };
}

/** At most one shoot message this often while the target moves (ms), and only when it moved at least this far. */
export const AIM_SEND_MS = 50;
export const AIM_MIN_MOVE = 3;

/**
 * Attacking (see Combat styles in docs/DESIGN.md), shooting with ranged and magic and swinging with melee: while the left mouse button is held on the game,
 * the server is told where the mouse points in the world; it decides the shots and swings. Logic only.
 */
export class Aiming {
  private held = false;
  private sent: { x: number; y: number } | null = null;
  private sentAt = -Infinity;

  get shooting(): boolean {
    return this.held;
  }

  /** The button went down on the game, at this point of the world. */
  press(now: number, at: { x: number; y: number }): ClientMessage {
    this.held = true;
    return this.send(now, at);
  }

  /** The button was let go (or the game lost it): stop shooting, if it was. */
  release(): ClientMessage | null {
    if (!this.held) return null;
    this.held = false;
    this.sent = null;
    return { type: "shoot", at: null };
  }

  /** Every frame: where the mouse points now (it moves with the camera, too). Returns a message when the server must know. */
  update(now: number, at: { x: number; y: number } | null): ClientMessage | null {
    if (!this.held || !at || now - this.sentAt < AIM_SEND_MS) return null;
    if (this.sent && Math.hypot(at.x - this.sent.x, at.y - this.sent.y) < AIM_MIN_MOVE) return null;
    return this.send(now, at);
  }

  private send(now: number, at: { x: number; y: number }): ClientMessage {
    const rounded = { x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
    this.sent = rounded;
    this.sentAt = now;
    return { type: "shoot", at: rounded };
  }
}

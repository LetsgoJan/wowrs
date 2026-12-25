import { FREE_CAMERA_SPEED, worldSize, type GameMap, type MoveInput } from "@prymoris/shared";

/** How often the place of the camera is sent to the server while it moves (ms). */
const SEND_EVERY_MS = 100;

/**
 * The free camera of a developer (see Free camera in docs/DESIGN.md): while it is on, the movement keys move it
 * instead of the own ball, through everything, but not off the map. The server turns it on and off.
 */
export class FreeCamera {
  private at: { x: number; y: number } | null = null;
  private keys: MoveInput = { up: false, down: false, left: false, right: false };
  private lastMs: number | null = null;
  private sentAt = -Infinity;
  private unsent = false;

  get on(): boolean {
    return this.at !== null;
  }

  /** Where it looks, or null when it is off. */
  get position(): { x: number; y: number } | null {
    return this.at ? { ...this.at } : null;
  }

  /**
   * It turned on, or watches something else, from here. It tells the server where it is right away: a place sent just
   * before was one on the map it watched then.
   */
  start(x: number, y: number): void {
    this.at = { x, y };
    this.lastMs = null;
    this.sentAt = -Infinity;
    this.unsent = true;
  }

  stop(): void {
    this.at = null;
    this.keys = { up: false, down: false, left: false, right: false };
  }

  setKeys(keys: MoveInput): void {
    this.keys = { ...keys };
  }

  /** Moves it with the keys held up to `nowMs`; the place to tell the server, or null when that is not needed now. */
  update(nowMs: number, map: GameMap): { x: number; y: number } | null {
    if (!this.at) return null;
    const dtMs = this.lastMs === null ? 0 : Math.min(nowMs - this.lastMs, 250);
    this.lastMs = nowMs;
    const dx = Number(this.keys.right) - Number(this.keys.left);
    const dy = Number(this.keys.down) - Number(this.keys.up);
    if (dx !== 0 || dy !== 0) {
      const step = (FREE_CAMERA_SPEED * dtMs) / 1000 / Math.hypot(dx, dy);
      const size = worldSize(map);
      this.at.x = Math.max(0, Math.min(size.width, this.at.x + dx * step));
      this.at.y = Math.max(0, Math.min(size.height, this.at.y + dy * step));
      this.unsent = true;
    }
    if (!this.unsent || nowMs - this.sentAt < SEND_EVERY_MS) return null;
    this.unsent = false;
    this.sentAt = nowMs;
    return { ...this.at };
  }
}

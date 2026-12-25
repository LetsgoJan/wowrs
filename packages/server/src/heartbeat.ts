/** How often every connection is asked whether it is still there (ms). */
export const HEARTBEAT_MS = 5000;
/** A connection that did not answer this many times in a row is gone. */
export const MAX_MISSED_BEATS = 4;

/** The part of a WebSocket that is used here. */
export interface HeartbeatSocket {
  ping(): void;
  terminate(): void;
}

/**
 * Notices connections that are gone without closing, such as of a phone that was locked or lost its network. Without it the
 * character would stand in the world for minutes, and its player could not log in again.
 */
export class Heartbeat {
  private missed = new Map<HeartbeatSocket, number>();

  add(socket: HeartbeatSocket): void {
    this.missed.set(socket, 0);
  }

  /** The connection answered or sent something. */
  alive(socket: HeartbeatSocket): void {
    if (this.missed.has(socket)) this.missed.set(socket, 0);
  }

  remove(socket: HeartbeatSocket): void {
    this.missed.delete(socket);
  }

  /** Call every HEARTBEAT_MS. */
  beat(): void {
    for (const [socket, missed] of [...this.missed]) {
      if (missed >= MAX_MISSED_BEATS) {
        this.missed.delete(socket);
        socket.terminate();
        continue;
      }
      this.missed.set(socket, missed + 1);
      socket.ping();
    }
  }
}

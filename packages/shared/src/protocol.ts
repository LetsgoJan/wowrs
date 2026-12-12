import { isElement, type Element } from "./elements";
import type { JoinError } from "./characters";
import type { BulletHit, BulletShot } from "./bullets";
import type { PerElement, Stats } from "./stats";
import type { MapId } from "./worldMap";

/** State of the movement keys. */
export interface MoveInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export const NO_INPUT: MoveInput = { up: false, down: false, left: false, right: false };

/** What the client sees of each ball. */
export interface BallState extends Stats {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Radius of the ball: BALL_RADIUS for players, per type for NPCs. */
  radius: number;
  /** Active element. */
  element: Element;
  isNpc: boolean;
  /** Current health. */
  health: number;
  /** Level per element, derived from elementXp (computed by the server). */
  elementLevels: PerElement;
  /** Sum of all element levels (computed by the server). */
  totalLevel: number;
  /** Is this ball fighting right now? */
  inCombat: boolean;
  /** Is this ball frozen (hit by a Yeti: it cannot move or attack)? */
  frozen: boolean;
  /** A friendly NPC (the Wizard): it cannot be fought. */
  friendly: boolean;
  /** The elemental spells this player can switch to now (unlocked, or all near the Wizard); empty for NPCs. */
  availableSpells: Element[];
  /**
   * For client-side prediction: the sequence number of the last input the server received from
   * this player (0: none yet), and how long (ms) it has moved the player with that input so far.
   */
  inputSeq: number;
  inputMs: number;
  /** For client-side prediction: the player's speed is MOVE_SPEED times this (slows; 0 while frozen). 1 for NPCs. */
  speedFactor: number;
}

// ---- client -> server ----
export type ClientMessage =
  | { type: "join"; name: string; pin: string }
  /**
   * The movement keys changed; `seq` counts the inputs of this connection (1, 2, 3, ...) and
   * `prevMs` is how long the previous input lasted, measured by the client.
   */
  | ({ type: "input"; seq: number; prevMs: number } & MoveInput)
  | { type: "setElement"; element: Element }
  | { type: "debugDamage" }
  /** Teleport to the other map (only near a Wizard). */
  | { type: "teleport" }
  /** Debug: heal to max health. */
  | { type: "debugHeal" }
  /** Debug: switch walking DEBUG_FAST_FACTOR times faster on or off. */
  | { type: "debugFast" }
  /** Debug: one level up (1) or down (-1) for the active element. */
  | { type: "debugLevel"; change: 1 | -1 };

// ---- server -> client ----
export type ServerMessage =
  | { type: "joined"; id: string }
  | { type: "joinError"; error: JoinError }
  /**
   * The map of the player after a tick: which map, its server time (ms), all balls on it, and the
   * fire bullets fired and the bullets that hit something during this tick (clients draw the
   * bullets themselves).
   */
  | { type: "state"; mapId: MapId; time: number; balls: BallState[]; shots: BulletShot[]; hits: BulletHit[] }
  | { type: "died" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Parse and validate a message from the client. Invalid -> null. */
export function parseClientMessage(raw: string): ClientMessage | null {
  const msg = safeJson(raw);
  if (!isRecord(msg)) return null;
  switch (msg.type) {
    case "join":
      return typeof msg.name === "string" && typeof msg.pin === "string" ? { type: "join", name: msg.name, pin: msg.pin } : null;
    case "input": {
      const { up, down, left, right, seq, prevMs } = msg;
      if (
        [up, down, left, right].every((v) => typeof v === "boolean") &&
        Number.isSafeInteger(seq) && (seq as number) >= 0 &&
        typeof prevMs === "number" && Number.isFinite(prevMs) && prevMs >= 0
      ) {
        return { type: "input", seq, prevMs, up, down, left, right } as ClientMessage;
      }
      return null;
    }
    case "setElement":
      return isElement(msg.element) ? { type: "setElement", element: msg.element } : null;
    case "debugDamage":
      return { type: "debugDamage" };
    case "teleport":
      return { type: "teleport" };
    case "debugHeal":
      return { type: "debugHeal" };
    case "debugFast":
      return { type: "debugFast" };
    case "debugLevel":
      return msg.change === 1 || msg.change === -1 ? { type: "debugLevel", change: msg.change } : null;
    default:
      return null;
  }
}

/** Parse a message from the server. Invalid -> null. */
export function parseServerMessage(raw: string): ServerMessage | null {
  const msg = safeJson(raw);
  if (!isRecord(msg)) return null;
  if (msg.type === "joined" || msg.type === "joinError" || msg.type === "state" || msg.type === "died") {
    return msg as ServerMessage;
  }
  return null;
}

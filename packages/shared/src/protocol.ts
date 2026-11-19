import { isElement, type Element } from "./elements";
import type { NameError } from "./names";
import type { Stats } from "./stats";

/** Toestand van de bewegingstoetsen. */
export interface MoveInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export const NO_INPUT: MoveInput = { up: false, down: false, left: false, right: false };

/** Wat de client van elke bal te zien krijgt. */
export interface PlayerState extends Stats {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Actief element. */
  element: Element;
  isNpc: boolean;
  /** Current health. */
  health: number;
  /** Som van alle element levels (berekend door de server). */
  totalLevel: number;
}

// ---- client -> server ----
export type ClientMessage =
  | { type: "join"; name: string }
  | ({ type: "input" } & MoveInput)
  | { type: "setElement"; element: Element }
  | { type: "debugDamage" };

// ---- server -> client ----
export type ServerMessage =
  | { type: "joined"; id: string }
  | { type: "joinError"; error: NameError }
  | { type: "state"; players: PlayerState[] }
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

/** Parse en valideer een bericht van de client. Ongeldig -> null. */
export function parseClientMessage(raw: string): ClientMessage | null {
  const msg = safeJson(raw);
  if (!isRecord(msg)) return null;
  switch (msg.type) {
    case "join":
      return typeof msg.name === "string" ? { type: "join", name: msg.name } : null;
    case "input": {
      const { up, down, left, right } = msg;
      if ([up, down, left, right].every((v) => typeof v === "boolean")) {
        return { type: "input", up, down, left, right } as ClientMessage;
      }
      return null;
    }
    case "setElement":
      return isElement(msg.element) ? { type: "setElement", element: msg.element } : null;
    case "debugDamage":
      return { type: "debugDamage" };
    default:
      return null;
  }
}

/** Parse een bericht van de server. Ongeldig -> null. */
export function parseServerMessage(raw: string): ServerMessage | null {
  const msg = safeJson(raw);
  if (!isRecord(msg)) return null;
  if (msg.type === "joined" || msg.type === "joinError" || msg.type === "state" || msg.type === "died") {
    return msg as ServerMessage;
  }
  return null;
}

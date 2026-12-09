import { DEBUG_DAMAGE, type ClientMessage, type ServerMessage } from "@wowrs/shared";
import type { World } from "./world";

export interface HandleOptions {
  /** Allow debug features (such as damaging yourself). Off in production. */
  debug: boolean;
}

/**
 * Handles one message from connection `id`. Returns a direct reply for that
 * connection, or null if nothing needs to be sent back.
 */
export function handleMessage(
  world: World,
  id: string,
  msg: ClientMessage,
  options: HandleOptions,
): ServerMessage | null {
  if (msg.type === "join") {
    if (world.hasBall(id)) return null; // already in the world
    const result = world.addPlayer(id, msg.name);
    return result.ok ? { type: "joined", id } : { type: "joinError", error: result.error };
  }

  // Everything else only counts for players that are in the world.
  if (!world.hasBall(id)) return null;

  switch (msg.type) {
    case "input":
      world.setInput(id, msg);
      break;
    case "setElement":
      world.setElement(id, msg.element);
      break;
    case "debugDamage":
      if (options.debug) world.damage(id, DEBUG_DAMAGE);
      break;
    case "debugHeal":
      if (options.debug) world.heal(id);
      break;
    case "debugFast":
      if (options.debug) world.toggleFast(id);
      break;
    case "debugLevel":
      if (options.debug) world.changeLevel(id, msg.change);
      break;
  }
  return null;
}

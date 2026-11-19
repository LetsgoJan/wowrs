import { DEBUG_DAMAGE, type ClientMessage, type ServerMessage } from "@wowrs/shared";
import type { World } from "./world";

export interface HandleOptions {
  /** Testfuncties toestaan (zoals schade op jezelf). Uit in productie. */
  debug: boolean;
}

/**
 * Verwerkt één bericht van verbinding `id`. Geeft een direct antwoord terug
 * voor die verbinding, of null als er niets terug hoeft.
 */
export function handleMessage(
  world: World,
  id: string,
  msg: ClientMessage,
  options: HandleOptions,
): ServerMessage | null {
  if (msg.type === "join") {
    if (world.hasPlayer(id)) return null; // al in de wereld
    const result = world.addPlayer(id, msg.name);
    return result.ok ? { type: "joined", id } : { type: "joinError", error: result.error };
  }

  // De rest telt alleen voor spelers die in de wereld zijn.
  if (!world.hasPlayer(id)) return null;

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
  }
  return null;
}

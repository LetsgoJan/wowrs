import type { ClientMessage, ServerMessage } from "@wowrs/shared";
import type { World } from "./world";

/**
 * Verwerkt één bericht van verbinding `id`. Geeft een direct antwoord terug
 * voor die verbinding, of null als er niets terug hoeft.
 */
export function handleMessage(world: World, id: string, msg: ClientMessage): ServerMessage | null {
  if (msg.type === "join") {
    if (world.hasPlayer(id)) return null; // al in de wereld
    const result = world.addPlayer(id, msg.name);
    return result.ok ? { type: "joined", id } : { type: "joinError", error: result.error };
  }

  // Input en element wisselen tellen alleen voor spelers die in de wereld zijn.
  if (!world.hasPlayer(id)) return null;

  if (msg.type === "input") {
    world.setInput(id, msg);
  } else {
    world.setElement(id, msg.element);
  }
  return null;
}

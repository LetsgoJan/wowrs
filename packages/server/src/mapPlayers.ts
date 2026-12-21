import { townPlace, type MapId, type MapPlayersReply } from "@wowrs/shared";

/**
 * Who a player sees on the world map (see World map in docs/DESIGN.md): its friends, and a developer everybody. Never
 * itself: that is its own pin.
 */
export function mapPlayersFor(
  viewer: string,
  developer: boolean,
  players: readonly { name: string; mapId: MapId; x: number; y: number }[],
  friends: ReadonlySet<string>,
): MapPlayersReply {
  const reply: MapPlayersReply = { type: "mapPlayers", players: [], frelyord: [] };
  for (const p of players) {
    const friend = friends.has(p.name);
    if (p.name === viewer || (!friend && !developer)) continue;
    const at = townPlace(p.mapId, p.x, p.y);
    if (at) reply.players.push({ name: p.name, ...at, friend });
    else reply.frelyord.push({ name: p.name, friend });
  }
  reply.players.sort((a, b) => a.name.localeCompare(b.name));
  reply.frelyord.sort((a, b) => a.name.localeCompare(b.name));
  return reply;
}

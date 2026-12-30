import { CREW_INFO, CREW_JOBS, MAP_IDS, MAP_NAMES, SOLO_BOSS_NAMES, type MapPlayersReply, type CrewJobId, type PrivateBattle, type WatchTarget } from "@prymoris/shared";

/** What a developer can choose to watch with the free camera, in the window of the map (see Free camera in docs/DESIGN.md). */
export interface WatchGroup {
  title: string;
  choices: { text: string; watch: WatchTarget }[];
}

const BATTLE_NAMES: Record<PrivateBattle, string> = { trial: "the Wizard", village: "Forty Paces", ...SOLO_BOSS_NAMES, ...(Object.fromEntries(CREW_JOBS.map((job) => [job, CREW_INFO[job].name])) as Record<CrewJobId, string>) };

/** The maps and the private battles that are going on; null for who is not a developer (the server sends it no battles). */
export function watchGroups(reply: MapPlayersReply | null): WatchGroup[] | null {
  if (!reply?.battles) return null;
  const groups: WatchGroup[] = [{ title: "Maps", choices: [...MAP_IDS].sort((a, b) => Number(b === "town") - Number(a === "town")).map((mapId) => ({ text: MAP_NAMES[mapId], watch: { mapId } })) }];
  if (reply.battles.length > 0) {
    groups.push({ title: "Private battles", choices: reply.battles.map(({ id, name, kind }) => ({ text: `${name}: ${BATTLE_NAMES[kind]}`, watch: { battle: id } })) });
  }
  return groups;
}

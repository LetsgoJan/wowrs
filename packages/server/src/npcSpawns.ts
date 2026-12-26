import {
  DEFAULT_PLAYER_STATS,
  JOBS,
  JOB_NPCS,
  NPC_TYPES,
  WIZARD_NAME,
  keepInside,
  mapJobNpcs,
  npcRespawnMs,
  npcStyle,
  tileCenter,
  type CalledNpcType,
  type GameMap,
  type MapId,
  type NpcType,
} from "@prymoris/shared";
import { createBall, type Ball } from "./ball";
import type { JobSystems } from "./jobGames";
import { createNpcBrain } from "./npcBehaviour";

/** Where an NPC was spawned, and as what. */
interface NpcSpawn {
  type: NpcType;
  x: number;
  y: number;
}

/** Puts the NPCs in a world, and brings back those that died. */
export class NpcSpawns {
  private nextNpcId = 1;
  /** The Wizards, once spawned (they never die). */
  readonly wizards: Ball[] = [];
  /** Type and spawn position of every living NPC (not the Wizards), so it can respawn after dying. */
  private spawns = new Map<string, NpcSpawn>();
  /** Dead NPCs waiting to respawn, with the server time at which they come back. */
  private waiting: (NpcSpawn & { atMs: number })[] = [];

  /** `balls`: those of the world, by id. */
  constructor(
    private balls: Map<string, Ball>,
    private map: GameMap,
    private mapId: MapId,
    private work: JobSystems,
  ) {}

  /** Spawns one NPC of every type on each of its spawn tiles, in the center of the tile. */
  spawnNpcs(types: readonly NpcType[] = NPC_TYPES): void {
    for (const type of types) {
      for (const m of this.map.markers) {
        if (m.type === type.spawnMarker) this.spawnNpcAt(type, tileCenter(m.tileX), tileCenter(m.tileY));
      }
    }
  }

  /**
   * Spawns a Wizard on every wizard spawn tile of the map, in the center of the tile, and returns
   * their ids. A Wizard is a friendly NPC: it does nothing and cannot be fought; near it every
   * elemental spell is unlocked.
   */
  spawnWizards(): string[] {
    const ids: string[] = [];
    for (const m of this.map.markers) {
      if (m.type !== "wizardSpawn") continue;
      const id = `npc-${this.nextNpcId++}`;
      // Its element and stats play no role: it never fights.
      const wizard = createBall(id, WIZARD_NAME, tileCenter(m.tileX), tileCenter(m.tileY), "nature", true, DEFAULT_PLAYER_STATS);
      wizard.friendly = true;
      this.balls.set(id, wizard);
      this.wizards.push(wizard);
      this.work.addWizard({ x: wizard.x, y: wizard.y, radius: wizard.radius });
      ids.push(id);
    }
    return ids;
  }

  /**
   * Spawns a job NPC on every job NPC tile of the map (see Jobs in docs/DESIGN.md), in the center of
   * the tile, and returns their ids. Like the Wizard it is friendly: it does nothing and cannot be
   * fought; E near it makes it explain its job.
   */
  spawnJobNpcs(): string[] {
    return mapJobNpcs(this.map).map(({ job, x, y }) => {
      const id = `npc-${this.nextNpcId++}`;
      // Its element and stats play no role: it never fights.
      const npc = createBall(id, JOB_NPCS[job].name, x, y, JOBS[job].element, true, DEFAULT_PLAYER_STATS);
      npc.friendly = true;
      this.balls.set(id, npc);
      this.work.addJobNpc({ id, job, x, y, radius: npc.radius });
      return id;
    });
  }

  /** Spawns a friendly NPC: it does nothing and cannot be fought. Its element and stats play no role. */
  spawnFriendly(name: string, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    const npc = createBall(id, name, x, y, "nature", true, DEFAULT_PLAYER_STATS);
    npc.friendly = true;
    this.balls.set(id, npc);
    return id;
  }

  /** Spawns one NPC at the given position and returns its id. */
  spawnNpcAt(type: NpcType, x: number, y: number): string {
    const id = this.callNpc(type, x, y);
    this.spawns.set(id, { type, x, y });
    return id;
  }

  /** Spawns an NPC that does not respawn after it died (for a quest), and returns its id. */
  callNpc(type: CalledNpcType, x: number, y: number): string {
    const id = `npc-${this.nextNpcId++}`;
    const npc = createBall(id, type.name, x, y, type.element, true, type.stats, type.radius);
    if (this.map.bounds) keepInside(npc, this.map.bounds);
    npc.brain = createNpcBrain(type, npc.x, npc.y);
    npc.style = npcStyle(type);
    this.balls.set(id, npc);
    return id;
  }

  /**
   * Brings back the dead NPCs whose respawn time has come: as a new NPC of the same type on the
   * same spawn position, with full health, at home.
   */
  respawnNpcs(timeMs: number): void {
    const due = this.waiting.filter((r) => r.atMs <= timeMs);
    if (due.length === 0) return;
    this.waiting = this.waiting.filter((r) => r.atMs > timeMs);
    for (const r of due) {
      this.spawnNpcAt(r.type, r.x, r.y);
    }
  }

  /** Where this NPC respawns, as a key for repeat XP and bounties; null for an NPC that does not respawn (of a quest). */
  spawnKey(npcId: string): string | null {
    const spawn = this.spawns.get(npcId);
    return spawn ? `${this.mapId}:${spawn.x},${spawn.y}` : null;
  }

  /** Takes an NPC away without a fight or a kill; it is back at its spawn, as a new NPC, at the next respawn. */
  despawnNpc(id: string, timeMs: number): void {
    const spawn = this.spawns.get(id);
    if (!spawn || !this.balls.delete(id)) return;
    this.spawns.delete(id);
    this.waiting.push({ ...spawn, atMs: timeMs });
  }

  /** Can this NPC respawn (it is not of a quest)? */
  respawns(id: string): boolean {
    return this.spawns.has(id);
  }

  /** An NPC died at `timeMs`: it is back after npcRespawnMs, when it can respawn. */
  died(id: string, timeMs: number): void {
    const spawn = this.spawns.get(id);
    if (!spawn) return;
    this.spawns.delete(id);
    this.waiting.push({ ...spawn, atMs: timeMs + npcRespawnMs(spawn.type) });
  }
}

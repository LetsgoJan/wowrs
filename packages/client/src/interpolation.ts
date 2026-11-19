import { TICK_MS, type PlayerState } from "@wowrs/shared";

/**
 * Hoeveel ms de weergave achterloopt op de laatst ontvangen state.
 * Twee ticks: zo is er bijna altijd een snapshot vóór én na het weergavemoment,
 * ook als een update wat later binnenkomt.
 */
export const INTERPOLATION_DELAY_MS = 2 * TICK_MS;

const MAX_SNAPSHOTS = 20;

interface Snapshot {
  time: number;
  players: PlayerState[];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Bewaart ontvangen states en geeft voor een willekeurig moment de
 * geïnterpoleerde posities terug. Alleen weergave; de server blijft de baas.
 */
export class SnapshotBuffer {
  private snapshots: Snapshot[] = [];

  push(time: number, players: PlayerState[]): void {
    this.snapshots.push({ time, players });
    // Zonder tekenen (bv. verborgen tabblad) wordt er niets opgeruimd: begrens.
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.shift();
  }

  clear(): void {
    this.snapshots = [];
  }

  /** Spelers zoals ze op `time` stonden. Buiten het bereik: dichtstbijzijnde snapshot. */
  sample(time: number): PlayerState[] {
    const snaps = this.snapshots;
    if (snaps.length === 0) return [];

    // Gooi snapshots weg die we nooit meer nodig hebben (behoud er één vóór `time`).
    while (snaps.length >= 2 && snaps[1].time <= time) snaps.shift();

    const from = snaps[0];
    const to = snaps[1];
    if (!to || time <= from.time) return from.players;

    const t = Math.min(1, (time - from.time) / (to.time - from.time));
    const previous = new Map(from.players.map((p) => [p.id, p]));

    // Spelers, namen en elementen komen uit de nieuwste snapshot;
    // positie en health worden geïnterpoleerd.
    return to.players.map((p) => {
      const old = previous.get(p.id);
      if (!old) return p; // net binnengekomen: meteen op de nieuwe plek
      return {
        ...p,
        x: lerp(old.x, p.x, t),
        y: lerp(old.y, p.y, t),
        health: lerp(old.health, p.health, t),
      };
    });
  }
}

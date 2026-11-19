import { HEALTHBAR_FADE_DELAY_MS, HEALTHBAR_FADE_MS, type PlayerState } from "@wowrs/shared";

/**
 * Houdt per speler bij sinds wanneer de health op het maximum staat, en
 * berekent daaruit hoe zichtbaar de healthbar is (1 = zichtbaar, 0 = weg).
 */
export class HealthBarFader {
  private fullSince = new Map<string, number>();

  update(now: number, players: PlayerState[]): void {
    const present = new Set<string>();
    for (const p of players) {
      present.add(p.id);
      if (p.health >= p.maxHealth) {
        if (!this.fullSince.has(p.id)) this.fullSince.set(p.id, now);
      } else {
        this.fullSince.delete(p.id);
      }
    }
    for (const id of this.fullSince.keys()) {
      if (!present.has(id)) this.fullSince.delete(id);
    }
  }

  alpha(id: string, now: number): number {
    const since = this.fullSince.get(id);
    if (since === undefined) return 1;
    const fading = now - since - HEALTHBAR_FADE_DELAY_MS;
    if (fading <= 0) return 1;
    return Math.max(0, 1 - fading / HEALTHBAR_FADE_MS);
  }

  clear(): void {
    this.fullSince.clear();
  }
}

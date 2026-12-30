import type { CrewScene } from "@prymoris/shared";
import type { SoundId } from "../audio/sounds";

/** The sounds of what is new in the scene of a crew job. */
export class CrewSounds {
  private last: CrewScene | null = null;

  clear(): void {
    this.last = null;
  }

  update(scene: CrewScene, myId: string | null): { sound: SoundId }[] {
    const { last } = this;
    this.last = scene;
    if (last === scene || !last || last.job !== scene.job) return [];
    const sounds: SoundId[] = [];
    if (scene.news && scene.news.id !== last.news?.id) sounds.push(scene.news.good ? "success" : "fail");
    const newest = (list: readonly { id: number }[]) => Math.max(0, ...list.map((o) => o.id));
    if (scene.job === "hammers" && last.job === "hammers") {
      const before = new Set(last.notes.filter((n) => n.done === "hit").map((n) => n.id));
      const struck = scene.notes.filter((n) => n.done === "hit" && !before.has(n.id));
      if (struck.some((n) => scene.crew[n.smith] === myId)) sounds.push("clink");
      else if (struck.length > 0) sounds.push("tick");
    }
    if (scene.job === "tusker" && last.job === "tusker") {
      if (newest(scene.shouts) > newest(last.shouts)) sounds.push("whistle");
      if (scene.trees > last.trees) sounds.push("treeFall");
      if (scene.boar.state !== last.boar.state && scene.boar.state === "mud") sounds.push("splash");
    }
    if (scene.job === "lanterns" && last.job === "lanterns" && newest(scene.gusts) > newest(last.gusts)) sounds.push("spellAir");
    if (scene.job === "waves" && last.job === "waves" && scene.lit !== null && last.lit === null) sounds.push("hiss");
    if (scene.job === "waves" && last.job === "waves" && scene.result && !last.result) sounds.push("rockCrumble");
    if (scene.job === "whip" && last.job === "whip") {
      const cut = (s: typeof scene) => s.lines.reduce((n, l) => n + [...l.cut].filter((v) => v === "1").length, 0);
      if (cut(scene) > cut(last)) sounds.push("scrape");
    }
    return sounds.map((sound) => ({ sound }));
  }
}

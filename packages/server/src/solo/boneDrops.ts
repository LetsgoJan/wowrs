import { BONES, addBone, type BoneBank } from "@prymoris/shared";
import type { Ball } from "../ball";
import type { Quest, QuestWorld } from "../quests";
import { keepsLoot } from "../repeatXp";
import { BONE_CHANCE, boneOf } from "./skeletons";

/**
 * Creatures leave bones for the Wrong Skeleton (see Solo bosses in docs/DESIGN.md): always the same kind, with the level
 * of the creature. A bone goes straight to the bone bank of a random one of the players who fought it;
 * less often for who gets less XP from it (see keepsLoot).
 */
export class BoneDrops implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}
  actions(): [] {
    return [];
  }
  tick(): void {}

  defeated(npc: Ball, players: readonly Ball[]): void {
    const kind = boneOf(npc.name);
    if (!kind || players.length === 0 || this.world.random() >= BONE_CHANCE) return;
    const level = npc.level ?? 1;
    const finder = players[Math.min(players.length - 1, Math.floor(this.world.random() * players.length))];
    if (!keepsLoot(this.world.random, npc, finder)) return;
    const bones: BoneBank = (finder.bones ??= {});
    addBone(bones, { kind, level });
    this.world.tell(finder.id, { type: "questNews", text: `The ${npc.name} left a bone: ${BONES[kind].name}, level ${level}. It is in your bone bank at the Bone Pit.` });
    this.world.tell(finder.id, { type: "bonePit", bones: structuredClone(bones), open: false });
  }
}

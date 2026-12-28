import { BONES, NPC_TYPES, SKELETONS, bonesOf, skeletonDamage, skeletonHealth, skeletonLevel, type BoneBank, type BoneKind } from "@prymoris/shared";

/** What the window of the Bone Pit shows (see Solo bosses in docs/DESIGN.md). */

/** The levels of the four bones that are chosen; null: none yet. */
export type Chosen = readonly (number | null)[];

/** How many bones of this kind and level are left for a socket, when the other sockets have theirs. */
export function leftFor(bank: BoneBank, skeleton: number, chosen: Chosen, socket: number, level: number): number {
  const { bones } = SKELETONS[skeleton];
  const taken = bones.filter((kind, i) => i !== socket && kind === bones[socket] && chosen[i] === level).length;
  return (bank[bones[socket]]?.[level] ?? 0) - taken;
}

/** The lowest bones that the player has for a skeleton: the easiest one. */
export function firstChoice(bank: BoneBank, skeleton: number): Chosen {
  const chosen: (number | null)[] = SKELETONS[skeleton].bones.map(() => null);
  SKELETONS[skeleton].bones.forEach((kind, i) => {
    chosen[i] = bonesOf(bank, kind).map((b) => b.level).reverse().find((level) => leftFor(bank, skeleton, chosen, i, level) > 0) ?? null;
  });
  return chosen;
}

/** The choice that is left when the bank changed: a bone that is gone is not chosen any more. */
export function keepChoice(bank: BoneBank, skeleton: number, chosen: Chosen): Chosen {
  return chosen.map((level, i) => (level !== null && leftFor(bank, skeleton, chosen, i, level) > 0 ? level : null));
}

/** Can this skeleton be built? */
export function complete(chosen: Chosen): chosen is readonly number[] {
  return chosen.every((level) => level !== null);
}

/** What comes out of these bones. */
export function resultText(chosen: Chosen): string {
  if (!complete(chosen)) return "Some bones are missing.";
  const level = skeletonLevel(chosen);
  return `Level ${level}, ${skeletonHealth(level).toLocaleString("en-US")} health. Its hits: about ${skeletonDamage(90, level)} to ${skeletonDamage(350, level)}.`;
}

/** Which creatures leave this kind of bone: "Goblin (20), ...". */
export function fromText(kind: BoneKind): string {
  const level = (name: string) => NPC_TYPES.find((t) => t.name === name)?.stats.level;
  return `From: ${BONES[kind].from.map((name) => `${name} (${level(name)})`).join(", ")}`;
}

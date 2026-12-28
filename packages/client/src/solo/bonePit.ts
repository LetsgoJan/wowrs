import { SKELETON_BONES, boneCount, skeletonDamage, skeletonHealth, skeletonLevel, type Bone, type BoneBank } from "@prymoris/shared";

/**
 * What the window of the Bone Pit shows (see Solo bosses in docs/DESIGN.md). It only knows the bones that the player has:
 * which other bones there are and what fits together is a secret.
 */

/** The bones that lie together; null: that place is empty. */
export type Laid = readonly (Bone | null)[];

export const NOTHING_LAID: Laid = Array(SKELETON_BONES).fill(null);

const same = (a: Bone, b: Bone | null) => b !== null && a.kind === b.kind && a.level === b.level;

/** How many bones of this kind and level the player has besides those that lie together. */
export function leftOf(bank: BoneBank, laid: Laid, bone: Bone): number {
  return boneCount(bank, bone) - laid.filter((b) => same(bone, b)).length;
}

/** Lays a bone in the first empty place, if there is one and the player still has such a bone. */
export function lay(bank: BoneBank, laid: Laid, bone: Bone): Laid {
  const place = laid.indexOf(null);
  return place < 0 || leftOf(bank, laid, bone) <= 0 ? laid : laid.with(place, bone);
}

/** What still lies there when the bank changed: a bone that is gone is taken away. */
export function stillLaid(bank: BoneBank, laid: Laid): Laid {
  return laid.reduce<Laid>((kept, bone, i) => (bone && leftOf(bank, kept, bone) > 0 ? kept.with(i, bone) : kept), NOTHING_LAID);
}

/** Do enough bones lie together to try it? */
export function complete(laid: Laid): laid is readonly Bone[] {
  return laid.every((bone) => bone !== null);
}

/** How strong it will be, without telling whether the bones fit. */
export function resultText(laid: Laid): string {
  if (!complete(laid)) return "";
  const level = skeletonLevel(laid.map((b) => b.level));
  return `If they fit: level ${level}, ${skeletonHealth(level).toLocaleString("en-US")} health. Its hits: about ${skeletonDamage(90, level)} to ${skeletonDamage(350, level)}.`;
}

import { ARMOUR_PIECES, armourOf, type ArmourPiece, type ArmourSlot } from "./armour";
import { ELEMENTS, isElement, type Element } from "./elements";

/**
 * Fused armour (see Forge in docs/DESIGN.md): pieces of the same kind (boots with boots) made into one. It only remembers
 * how many pieces of each element went into it; what it gives follows from that, so the order of fusing does not matter.
 */

/** A fused item is its own id: "fusedBoots:lava2,nature12", with the elements in the order of ELEMENTS. */
export type FusedItem = `fused${ArmourPiece}:${string}`;

/** How many pieces of each element went into an item. */
export type MadeOf = Partial<Record<Element, number>>;

export interface ArmourMade {
  piece: ArmourPiece;
  slot: ArmourSlot;
  made: MadeOf;
}

/** A point of armour costs its square divided by this (rounded, at least 1) in pieces: the first are cheap, the later ones dear. */
const POINT_COST_DIVISOR = 12;

/** The best number of elements in one item: up to here every piece counts whole. */
export const BEST_ELEMENTS = 3;
/** By the number of elements in an item: how many pieces count as one. More than BEST_ELEMENTS spreads it too thin. */
const PIECES_FOR_ONE = [1, 1, 1, 1, 3, 6, 10, 15] as const;

const elementsOf = (made: MadeOf): Element[] => ELEMENTS.filter((e) => (made[e] ?? 0) > 0);

/** How many pieces went into it. */
export const piecesIn = (made: MadeOf): number => ELEMENTS.reduce((sum, e) => sum + (made[e] ?? 0), 0);

/** The armour of this many pieces of one element, when they all count whole. */
function pointsFor(pieces: number): number {
  let points = 0;
  let left = pieces;
  for (;;) {
    left -= Math.max(1, Math.round((points + 1) ** 2 / POINT_COST_DIVISOR));
    if (left < 0) return points;
    points++;
  }
}

/** The armour against each element of an item made of these pieces. An element with too few pieces for so many elements gives 0. */
export function pointsOf(made: MadeOf): MadeOf {
  const elements = elementsOf(made);
  const forOne = PIECES_FOR_ONE[elements.length];
  return Object.fromEntries(elements.map((e) => [e, pointsFor(made[e]! / forOne)]));
}

const totalOf = (points: MadeOf): number => piecesIn(points);

function fusedItem(piece: ArmourPiece, made: MadeOf): FusedItem {
  return `fused${piece}:${elementsOf(made).map((e) => `${e}${made[e]}`).join(",")}`;
}

function readFused(item: string): ArmourMade | undefined {
  const colon = item.indexOf(":");
  if (colon < 0 || !item.startsWith("fused")) return undefined;
  const kind = ARMOUR_PIECES.find(({ piece }) => piece === item.slice("fused".length, colon));
  if (!kind) return undefined;
  const made: MadeOf = {};
  for (const part of item.slice(colon + 1).split(",")) {
    const [, element, count] = /^([a-z]+)([1-9]\d{0,6})$/.exec(part) ?? [];
    if (!isElement(element)) return undefined;
    made[element] = Number(count);
  }
  // There is one way to write every item: otherwise the same items would not stack in the bank.
  return piecesIn(made) >= 2 && fusedItem(kind.piece, made) === item ? { ...kind, made } : undefined;
}

export function isFused(item: unknown): item is FusedItem {
  return typeof item === "string" && readFused(item) !== undefined;
}

/** What a piece of armour is made of, plain or fused, or undefined for any other item. */
export function armourMade(item: string): ArmourMade | undefined {
  const plain = armourOf(item);
  return plain ? { piece: plain.piece, slot: plain.slot, made: { [plain.element]: 1 } } : readFused(item);
}

/** The armour that an item gives against each element while it is worn. */
export function armourPoints(item: string): MadeOf {
  const armour = armourMade(item);
  return armour ? pointsOf(armour.made) : {};
}

/** The armour that who wears these items has against this element. */
export function wornArmour(worn: Iterable<string | undefined>, element: Element): number {
  let points = 0;
  for (const item of worn) if (item) points += armourPoints(item)[element] ?? 0;
  return points;
}

/** "+10 lava, +10 ice and +10 nature armour", or "no armour". */
export function pointsText(points: MadeOf): string {
  const parts = elementsOf(points)
    .sort((a, b) => points[b]! - points[a]!)
    .map((e) => `+${points[e]} ${e}`);
  if (parts.length === 0) return "no armour";
  return `${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} armour`;
}

export const FUSE_NOTICES = {
  onlyArmour: "Only elemental armour can be fused.",
  otherPiece: "Only pieces of the same kind can be fused.",
  tooFew: "Choose at least 2 pieces.",
  worse: `This gives less armour than you have now. Up to ${BEST_ELEMENTS} elements in one item works best.`,
  tooBig: "This is too much for one item.",
} as const;

/** How many pieces of each element are in these items together, or null when they are not all armour of the same kind. */
export function piecesTogether(items: readonly string[]): MadeOf | null {
  const all = items.map(armourMade);
  const made: MadeOf = {};
  for (const a of all) {
    if (!a || a.piece !== all[0]!.piece) return null;
    for (const e of elementsOf(a.made)) made[e] = (made[e] ?? 0) + a.made[e]!;
  }
  return made;
}

/** What fusing these items gives, or why it cannot be done. It is refused when one of them gives more armour in total than the result. */
export function fuse(items: readonly string[]): { item: FusedItem } | { notice: string } {
  const all = items.map(armourMade);
  if (!all.every((a) => a !== undefined)) return { notice: FUSE_NOTICES.onlyArmour };
  const made = piecesTogether(items);
  if (!made) return { notice: FUSE_NOTICES.otherPiece };
  if (all.length < 2) return { notice: FUSE_NOTICES.tooFew };
  const item = fusedItem(all[0].piece, made);
  if (!isFused(item)) return { notice: FUSE_NOTICES.tooBig };
  const best = Math.max(...all.map((a) => totalOf(pointsOf(a.made))));
  return totalOf(pointsOf(made)) < best ? { notice: FUSE_NOTICES.worse } : { item };
}

/** Every plain piece of armour is worth one piece, fused armour as many as went into it. */
export const armourPieces = (item: string): number => piecesIn(armourMade(item)?.made ?? {});

import { ELEMENTS, PET_LEVEL, petUnlocked, type ClientMessage, type Element, type StyleLevels } from "@wowrs/shared";

/** One slot of the pets window (see Pets in docs/DESIGN.md). */
export interface PetSlot {
  pet: Element;
  unlocked: boolean;
  /** The player has this pet now. */
  chosen: boolean;
  /** Below the pet: its element, or what unlocks it ("Water 99 x3": 99 in all three combat styles). */
  label: string;
}

const capitalized = (element: Element) => element[0].toUpperCase() + element.slice(1);

/** The slots of the pets window: one per element, in the order of the elements. */
export function petSlots(levels: StyleLevels, pet: Element | null): PetSlot[] {
  return ELEMENTS.map((e) => {
    const unlocked = petUnlocked(levels, e);
    return { pet: e, unlocked, chosen: pet === e, label: unlocked ? capitalized(e) : `${capitalized(e)} ${PET_LEVEL} x3` };
  });
}

/** What a click on a slot asks the server: take its pet, or put it away when it is the own pet; nothing when it is locked. */
export function petClick(slot: PetSlot): ClientMessage | null {
  if (!slot.unlocked) return null;
  return { type: "choosePet", pet: slot.chosen ? null : slot.pet };
}

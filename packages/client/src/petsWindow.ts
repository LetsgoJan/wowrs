import { PET_RADIUS, type ClientMessage, type Element, type StyleLevels } from "@prymoris/shared";
import { canvasShapes } from "./npcSprites";
import { PET_DRAWINGS } from "./petSprites";
import { petClick, petSlots, type PetSlot } from "./petSlots";

/**
 * The pets window (see Pets in docs/DESIGN.md): a slot for every pet. A click on an unlocked pet takes it, a click
 * on the own pet puts it away; a pet that is not unlocked is grey, with what unlocks it below it.
 */

/** The size of the picture of a pet in a slot (CSS pixels). */
const PICTURE_SIZE = 56;

export class PetsWindow {
  private grid = document.querySelector<HTMLElement>("#pets-slots")!;
  /** What the slots show now, to build them only when it changes. */
  private shown = "";

  private send: (message: ClientMessage) => void;

  constructor(send: (message: ClientMessage) => void) {
    this.send = send;
  }

  /** The own levels and pet, at every state. */
  update(levels: StyleLevels, pet: Element | null): void {
    const slots = petSlots(levels, pet);
    const key = JSON.stringify(slots);
    if (key === this.shown) return;
    this.shown = key;
    this.grid.replaceChildren(...slots.map((slot) => this.slot(slot)));
  }

  private slot(slot: PetSlot): HTMLElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pet-slot";
    button.classList.toggle("locked", !slot.unlocked);
    button.setAttribute("aria-pressed", String(slot.chosen));
    button.disabled = !slot.unlocked;
    button.title = slot.unlocked ? (slot.chosen ? "Click to put it away" : "Click to take it along") : `Level ${slot.label} unlocks this pet`;
    button.append(picture(slot.pet));
    const label = document.createElement("span");
    label.textContent = slot.label;
    button.append(label);
    button.addEventListener("click", () => {
      const message = petClick(slot);
      if (message) this.send(message);
    });
    return button;
  }
}

/** A canvas with the pet, facing right, filling most of it. */
function picture(pet: Element): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.height = PICTURE_SIZE * dpr;
  canvas.style.width = canvas.style.height = `${PICTURE_SIZE}px`;
  const ctx = canvas.getContext("2d")!;
  // The drawing reaches about 1.5 radius from its center.
  const scale = (PICTURE_SIZE * dpr) / 3.2;
  ctx.setTransform(scale, 0, 0, scale, (PICTURE_SIZE * dpr) / 2, (PICTURE_SIZE * dpr) / 2);
  PET_DRAWINGS[pet](canvasShapes(ctx, 0.9 / PET_RADIUS, "#222"));
  return canvas;
}

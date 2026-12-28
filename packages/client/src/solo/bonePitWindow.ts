import { BONES, BONE_KINDS, bonesOf, capitalize, countBones, type Bone, type BoneBank, type ClientMessage } from "@prymoris/shared";
import { button, element } from "../dom";
import { NOTHING_LAID, complete, lay, leftOf, resultText, stillLaid, type Laid } from "./bonePit";
import { paintOn } from "./brush";
import { drawChip } from "./soloView";

export interface BonePitHandlers {
  send(message: ClientMessage): void;
  onClick(): void;
  /** The keyboard goes to the window, so keys held for the game must be released. */
  onFocus(): void;
}

/** The window of the Bone Pit (see Solo bosses in docs/DESIGN.md): the bones that lie together, and the bone bank to take them from. */
export class BonePitWindow {
  private root = document.querySelector<HTMLElement>("#bone-pit")!;
  private places = this.root.querySelector<HTMLElement>("#bone-places")!;
  private result = this.root.querySelector<HTMLElement>("#bone-result-text")!;
  private build = this.root.querySelector<HTMLButtonElement>("#bone-build")!;
  private list = this.root.querySelector<HTMLElement>("#bone-bank")!;
  private bones: BoneBank = {};
  private laid: Laid = NOTHING_LAID;
  /** The bones that lie there were tried, and do not fit together. */
  private wrong = false;

  constructor(handlers: BonePitHandlers) {
    this.root.querySelector(".close")!.addEventListener("click", () => this.close());
    this.build.addEventListener("click", () => {
      if (complete(this.laid)) handlers.send({ type: "buildSkeleton", bones: [...this.laid] });
    });
    this.root.addEventListener("focusin", () => handlers.onFocus());
    this.root.addEventListener("click", (e) => {
      const clicked = (e.target as Element).closest("button");
      if (!clicked) return;
      handlers.onClick();
      // A click gives the keyboard back to the game; with the keyboard the button stays selected.
      if (e.detail > 0) clicked.blur();
    });
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key !== "Escape" || !this.isOpen()) return;
        e.stopImmediatePropagation();
        this.close();
      },
      { capture: true },
    );
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  close(): void {
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.root.hidden = true;
  }

  /** The bones of the player: it got one, it opens the window (`open`), or it tried whether bones fit together (`fits`). */
  receive(bones: BoneBank, open: boolean, fits?: boolean): void {
    this.bones = bones;
    if (fits) return this.close();
    if (open) {
      this.root.hidden = false;
      this.laid = NOTHING_LAID;
    }
    if (!this.isOpen()) return;
    this.put(stillLaid(bones, this.laid));
    if (fits === false) {
      this.wrong = true;
      this.show();
    }
  }

  private put(laid: Laid): void {
    this.laid = laid;
    this.wrong = false;
    this.show();
  }

  private show(): void {
    this.places.replaceChildren(...this.laid.map((bone, i) => this.place(bone, i)));
    this.result.textContent = this.wrong ? "Nothing happens. These bones do not fit together." : resultText(this.laid);
    this.build.disabled = !complete(this.laid) || this.wrong;
    this.list.replaceChildren(
      ...(countBones(this.bones) === 0 ? [element("p", "", "You have no bones yet.")] : []),
      ...BONE_KINDS.filter((kind) => bonesOf(this.bones, kind).length > 0).map((kind) => {
        const { name, element: made, style } = BONES[kind];
        const levels = bonesOf(this.bones, kind).map(({ level }) => this.choice({ kind, level }));
        return element("div", "bone-row", sign({ kind }), element("span", "", element("b", "", name), element("small", "", `${capitalize(made)}, ${style}`)), element("div", "bone-levels", ...levels));
      }),
    );
  }

  /** One of the places for the bones that lie together: a click takes its bone back. */
  private place(bone: Bone | null, i: number): HTMLElement {
    const el = button("", "", () => this.put(this.laid.with(i, null)));
    el.disabled = bone === null;
    if (bone) {
      el.append(sign(bone), element("b", "", BONES[bone.kind].name), element("small", "", `Level ${bone.level}`));
      el.setAttribute("aria-label", `Take back: ${BONES[bone.kind].name}, level ${bone.level}`);
    } else el.setAttribute("aria-label", "An empty place");
    return el;
  }

  /** Bones of one level in the bank: a click lays one of them with the others. */
  private choice(bone: Bone): HTMLElement {
    const left = leftOf(this.bones, this.laid, bone);
    const el = button("", `Level ${bone.level} (×${left})`, () => this.put(lay(this.bones, this.laid, bone)));
    el.setAttribute("aria-label", `${BONES[bone.kind].name}, level ${bone.level}, ${left} left`);
    el.disabled = left <= 0 || complete(this.laid);
    return el;
  }
}

/** The sign of a kind of bone: its element and its style. */
function sign({ kind }: Pick<Bone, "kind">): HTMLCanvasElement {
  const el = element("canvas");
  el.width = el.height = 48;
  const ctx = el.getContext("2d")!;
  ctx.scale(2, 2);
  paintOn(ctx);
  drawChip(12, 12, 10, BONES[kind]);
  return el;
}

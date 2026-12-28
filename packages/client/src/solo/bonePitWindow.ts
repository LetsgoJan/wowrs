import { BONES, BONE_KINDS, SKELETONS, SOCKETS, SOCKET_NAMES, bonesOf, capitalize, countBones, type BoneBank, type BoneKind, type ClientMessage } from "@prymoris/shared";
import { button, element } from "../dom";
import { complete, firstChoice, fromText, keepChoice, leftFor, resultText, type Chosen } from "./bonePit";
import { paintOn } from "./brush";
import { drawChip } from "./soloView";

export interface BonePitHandlers {
  send(message: ClientMessage): void;
  onClick(): void;
  /** The keyboard goes to the window, so keys held for the game must be released. */
  onFocus(): void;
}

/** The window of the Bone Pit (see Solo bosses in docs/DESIGN.md): the skeletons to build, and the bone bank. */
export class BonePitWindow {
  private root = document.querySelector<HTMLElement>("#bone-pit")!;
  private tabs = [...this.root.querySelectorAll<HTMLButtonElement>("[data-bone-tab]")];
  private panels = [...this.root.querySelectorAll<HTMLElement>("[data-bone-panel]")];
  private about = this.root.querySelector<HTMLElement>("#bone-about")!;
  private sockets = this.root.querySelector<HTMLElement>("#bone-sockets")!;
  private level = this.root.querySelector<HTMLElement>("#bone-level")!;
  private build = this.root.querySelector<HTMLButtonElement>("#bone-build")!;
  private list = this.root.querySelector<HTMLElement>("#bone-bank")!;
  private skeletons = SKELETONS.map(({ name }, i) => button("plank small", name, () => this.choose(i)));
  private bones: BoneBank = {};
  private skeleton = 0;
  private chosen: Chosen = [];

  constructor(handlers: BonePitHandlers) {
    this.root.querySelector("#bone-skeletons")!.append(...this.skeletons);
    this.root.querySelector(".close")!.addEventListener("click", () => this.close());
    for (const tab of this.tabs) tab.addEventListener("click", () => this.showTab(tab.dataset.boneTab!));
    this.build.addEventListener("click", () => {
      if (!complete(this.chosen)) return;
      handlers.send({ type: "buildSkeleton", skeleton: this.skeleton, levels: [...this.chosen] });
      this.close();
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

  /** The bones of the player: it got one, or it opens the window. */
  receive(bones: BoneBank, open: boolean): void {
    this.bones = bones;
    if (open) {
      this.showTab("build");
      this.root.hidden = false;
      // The first skeleton that can be built.
      const ready = SKELETONS.findIndex((_, i) => complete(firstChoice(bones, i)));
      this.choose(Math.max(0, ready));
    } else if (this.isOpen()) {
      this.chosen = keepChoice(bones, this.skeleton, this.chosen);
      this.show();
    }
  }

  private choose(skeleton: number): void {
    this.skeleton = skeleton;
    this.chosen = firstChoice(this.bones, skeleton);
    this.show();
  }

  private pick(socket: number, level: number): void {
    this.chosen = this.chosen.map((l, i) => (i === socket ? level : l));
    this.show();
  }

  private show(): void {
    const { about, hard, bones } = SKELETONS[this.skeleton];
    this.skeletons.forEach((el, i) => el.setAttribute("aria-pressed", String(i === this.skeleton)));
    this.about.textContent = `${hard}. ${about}`;
    this.sockets.replaceChildren(...bones.map((kind, socket) => boneRow(kind, SOCKET_NAMES[SOCKETS[socket]], this.levels(kind, socket))));
    this.level.textContent = resultText(this.chosen);
    this.build.disabled = !complete(this.chosen);
    this.list.replaceChildren(
      ...(countBones(this.bones) === 0 ? [element("p", "", "You have no bones yet.")] : []),
      ...BONE_KINDS.map((kind) => boneRow(kind, "", [...bonesOf(this.bones, kind).map((b) => element("span", "bone", `Level ${b.level} (×${b.count})`)), element("span", "from", fromText(kind))])),
    );
  }

  /** The bones to choose from for one socket. */
  private levels(kind: BoneKind, socket: number): Node[] {
    const own = bonesOf(this.bones, kind);
    if (own.length === 0) return [element("span", "from", `You have none. ${fromText(kind)}`)];
    return own.map(({ level }) => {
      const left = leftFor(this.bones, this.skeleton, this.chosen, socket, level);
      const el = button("", `Level ${level} (×${left})`, () => this.pick(socket, level));
      el.setAttribute("aria-pressed", String(this.chosen[socket] === level));
      el.setAttribute("aria-label", `Level ${level}, ${left} left`);
      el.disabled = left <= 0;
      return el;
    });
  }

  private showTab(name: string): void {
    for (const tab of this.tabs) tab.setAttribute("aria-selected", String(tab.dataset.boneTab === name));
    for (const panel of this.panels) panel.hidden = panel.dataset.bonePanel !== name;
  }
}

/** One kind of bone: its sign, its name, and what goes next to it. */
function boneRow(kind: BoneKind, socket: string, content: Node[]): HTMLElement {
  const { name, element: made, style } = BONES[kind];
  const sign = element("canvas");
  sign.width = sign.height = 48;
  const ctx = sign.getContext("2d")!;
  ctx.scale(2, 2);
  paintOn(ctx);
  drawChip(12, 12, 10, { element: made, style });
  return element("div", "bone-row", sign, element("span", "", element("b", "", name), element("small", "", [socket, `${capitalize(made)}, ${style}`].filter(Boolean).join(" · "))), element("div", "bone-levels", ...content));
}

import type { DialogPicture, DialogView, QuestView } from "@prymoris/shared";
import { elementRows, elementWheel, styleTriangle } from "./helpPictures";
import { controlText } from "./controlText";
import { keys } from "./keyBindings";
import { touchMode } from "./touchMode";

/** The conversation a player is in, and the quest log (see Quests in docs/DESIGN.md). */

/** A part of the quest log: a heading with lines below it. */
export interface LogBlock {
  kind: "title" | "heading" | "text" | "clue";
  text: string;
}

/** What the quest log shows for the quests of a player, from top to bottom. */
export function questLogBlocks(quests: readonly QuestView[]): LogBlock[] {
  if (quests.length === 0) {
    return [{ kind: "text", text: "You have no quests yet. They say a ship was lost last night, on the Driftmoor Coast south of the town." }];
  }
  const blocks: LogBlock[] = [];
  for (const q of quests) {
    blocks.push({ kind: "title", text: q.title });
    if (q.done) blocks.push({ kind: "heading", text: "Done" });
    for (const text of q.journal) blocks.push({ kind: "text", text });
    if (q.clues.length > 0) {
      blocks.push({ kind: "heading", text: "Clues" });
      for (const c of q.clues) blocks.push({ kind: "clue", text: `${c.title}\n${c.text}` });
    }
  }
  return blocks;
}

/** The pictures a dialog can show. */
const PICTURES: Record<DialogPicture, () => HTMLCanvasElement> = {
  combatTriangle: () => styleTriangle(200),
  elementCircle: () => elementWheel(230),
  elementRows: () => elementRows(210, 250),
};

/** The panel with what somebody says and the answers to choose from. */
export class DialogPanel {
  private root = document.querySelector<HTMLElement>("#dialog")!;
  private view: DialogView | null = null;
  private onAnswer: (option: number | null) => void;

  /** `onAnswer`: the player chose an answer (its place in the list), or closed the dialog (null). */
  constructor(onAnswer: (option: number | null) => void) {
    this.onAnswer = onAnswer;
    this.root.querySelector(".close")!.addEventListener("click", () => this.choose(null));
  }

  isOpen(): boolean {
    return this.view !== null;
  }

  show(view: DialogView | null): void {
    this.view = view;
    if (this.root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.root.hidden = view === null;
    if (!view) return;
    this.root.querySelector("h2")!.textContent = view.speaker;
    this.root.querySelector("p")!.textContent = controlText(view.text);
    this.root.querySelector(".picture")!.replaceChildren(...(view.picture ? [PICTURES[view.picture]()] : []));
    const buttons = view.options.map((text, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer";
      // With fingers there is no key or number to choose it with.
      button.textContent = touchMode.on ? text : view.options.length === 1 ? `${text} (${keys.label("action")})` : `${i + 1}. ${text}`;
      button.addEventListener("click", () => this.choose(i));
      return button;
    });
    this.root.querySelector(".answers")!.replaceChildren(...buttons);
  }

  /** Chooses an answer or closes the dialog (null). It hides until the server tells what comes next. */
  choose(option: number | null): boolean {
    if (!this.view || (option !== null && !(option in this.view.options))) return false;
    this.show(null);
    this.onAnswer(option);
    return true;
  }

  /** The action key: goes on when there is only one answer. */
  goOn(): void {
    if (this.view?.options.length === 1) this.choose(0);
  }
}

const TAGS: Record<LogBlock["kind"], string> = { title: "h3", heading: "h4", text: "p", clue: "p" };

/** The window with the quests of the player. The game goes on behind it. */
export class QuestLog {
  private root = document.querySelector<HTMLElement>("#quest-log")!;
  private text = document.querySelector<HTMLElement>("#quest-log-text")!;

  private onToggle: () => void;

  constructor(onToggle: () => void) {
    this.onToggle = onToggle;
    this.root.querySelector(".close")!.addEventListener("click", () => {
      (document.activeElement as HTMLElement | null)?.blur(); // the keyboard goes back to the game
      this.toggle();
    });
    this.update([]);
  }

  isOpen(): boolean {
    return !this.root.hidden;
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    this.onToggle();
  }

  update(quests: readonly QuestView[]): void {
    this.text.replaceChildren(
      ...questLogBlocks(quests).map(({ kind, text }) => {
        const el = document.createElement(TAGS[kind]);
        el.className = kind;
        el.textContent = text;
        return el;
      }),
    );
  }

  reset(): void {
    this.root.hidden = true;
    this.update([]);
  }
}

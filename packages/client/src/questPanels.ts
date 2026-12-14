import type { DialogView, QuestView } from "@wowrs/shared";

/** The conversation a player is in, and the quest log (see Quests in docs/DESIGN.md). */

/** A part of the quest log: a heading with lines below it. */
export interface LogBlock {
  kind: "title" | "heading" | "text" | "task" | "doneTask" | "clue" | "finished";
  text: string;
}

/** What the quest log shows for the quests of a player, from top to bottom. */
export function questLogBlocks(quests: readonly QuestView[]): LogBlock[] {
  if (quests.length === 0) {
    return [{ kind: "text", text: "You have no quests yet. They say a pirate on the island off the Driftmoor Coast, south of the town, is looking for somebody." }];
  }
  const blocks: LogBlock[] = [];
  for (const q of quests) {
    blocks.push({ kind: "title", text: q.title });
    blocks.push({ kind: "heading", text: q.done ? "Done" : `Step ${q.step} of ${q.steps}: ${q.stepTitle}` });
    blocks.push({ kind: "text", text: q.objective });
    for (const t of q.tasks) blocks.push({ kind: t.done ? "doneTask" : "task", text: t.text });
    if (q.clues.length > 0) {
      blocks.push({ kind: "heading", text: "Clues" });
      for (const c of q.clues) blocks.push({ kind: "clue", text: `${c.title}\n${c.text}` });
    }
    if (q.finished.length > 0) {
      blocks.push({ kind: "heading", text: "Finished" });
      for (const title of q.finished) blocks.push({ kind: "finished", text: title });
    }
  }
  return blocks;
}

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
    this.root.querySelector("p")!.textContent = view.text;
    const buttons = view.options.map((text, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "answer";
      button.textContent = view.options.length === 1 ? `${text} (E)` : `${i + 1}. ${text}`;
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

  /** E: goes on when there is only one answer. */
  goOn(): void {
    if (this.view?.options.length === 1) this.choose(0);
  }
}

const TAGS: Record<LogBlock["kind"], string> = { title: "h3", heading: "h4", text: "p", task: "p", doneTask: "p", clue: "p", finished: "p" };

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

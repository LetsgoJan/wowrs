import { tutorialTasks, tutorialTitle, type TutorialState } from "@prymoris/shared";
import { touchMode } from "./touchMode";

const COLLAPSED_KEY = "prymoris-tutorial-collapsed";

type TutorialStorage = Pick<Storage, "getItem" | "setItem">;

/** The title of the task list with how many of its tasks are done, e.g. "Explore the world (2/7)". */
export function tutorialHeading(state: TutorialState, questStarted: boolean): string {
  const tasks = tutorialTasks(state, questStarted);
  return `${tutorialTitle(state)} (${tasks.filter((t) => t.done).length}/${tasks.length})`;
}

/** Whether the task list is collapsed, as the browser remembers it. Until the player chose it is not, but on a touch screen it is. */
export function loadTutorialCollapsed(storage: () => TutorialStorage): boolean {
  try {
    const saved = storage().getItem(COLLAPSED_KEY);
    return saved === null ? touchMode.on : saved === "yes";
  } catch {
    return touchMode.on; // the browser blocks storage
  }
}

export function saveTutorialCollapsed(storage: () => TutorialStorage, collapsed: boolean): void {
  try {
    storage().setItem(COLLAPSED_KEY, collapsed ? "yes" : "no");
  } catch {
    // The browser blocks storage: it only lasts as long as this visit.
  }
}

/**
 * The tutorial task list below the menu (see Tutorial tasks in docs/DESIGN.md): what the server
 * says the player has done, as one line per task. Its bar collapses and expands it. Only in the
 * game, and only while there are tasks left.
 */
export class TutorialPanel {
  private panel = document.querySelector<HTMLElement>("#tutorial")!;
  private header = this.panel.querySelector<HTMLButtonElement>("#tutorial-header")!;
  private heading = this.panel.querySelector<HTMLElement>("#tutorial-title")!;
  private list = this.panel.querySelector<HTMLOListElement>("ol")!;
  private state: TutorialState | null = null;
  private questStarted = false;
  private collapsed: boolean;
  private storage: () => TutorialStorage;

  constructor(storage: () => TutorialStorage) {
    this.storage = storage;
    this.collapsed = loadTutorialCollapsed(storage);
    // A click must not leave the keyboard on the bar: Enter and Space belong to the game.
    this.header.addEventListener("mousedown", (e) => e.preventDefault());
    this.header.addEventListener("click", () => {
      this.collapsed = !this.collapsed;
      saveTutorialCollapsed(this.storage, this.collapsed);
      this.header.blur();
      this.draw();
    });
  }

  /** The player began to use a touch screen, or a mouse. */
  touchModeChanged(): void {
    this.collapsed = loadTutorialCollapsed(this.storage);
    this.draw();
  }

  /** The tasks as the server sent them. */
  update(state: TutorialState): void {
    this.state = state;
    this.draw();
  }

  /** Whether the player has a quest (the quests the server sent). */
  setQuestStarted(started: boolean): void {
    this.questStarted = started;
    this.draw();
  }

  /** Hides the list: not in the game. */
  reset(): void {
    this.state = null;
    this.questStarted = false;
    this.draw();
  }

  private draw(): void {
    const tasks = this.state ? tutorialTasks(this.state, this.questStarted) : [];
    this.panel.hidden = tasks.length === 0;
    if (!this.state || tasks.length === 0) {
      this.list.replaceChildren();
      return;
    }
    this.heading.textContent = tutorialHeading(this.state, this.questStarted);
    this.header.setAttribute("aria-expanded", String(!this.collapsed));
    this.list.hidden = this.collapsed;
    this.list.replaceChildren(
      ...tasks.map((task) => {
        const item = document.createElement("li");
        item.textContent = task.text;
        item.classList.toggle("done", task.done);
        return item;
      }),
    );
  }
}

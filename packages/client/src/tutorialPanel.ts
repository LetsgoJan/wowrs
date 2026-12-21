import { TUTORIAL_TITLE, tutorialTasks, type TutorialState } from "@wowrs/shared";

/** The title of the task list with how many tasks are done, e.g. "Explore the world (2/7)". */
export function tutorialHeading(state: TutorialState): string {
  const tasks = tutorialTasks(state);
  return `${TUTORIAL_TITLE} (${tasks.filter((t) => t.done).length}/${tasks.length})`;
}

/**
 * The tutorial task list below the menu (see Tutorial tasks in docs/DESIGN.md): what the server
 * says the player has done, as one line per task. Only in the game.
 */
export class TutorialPanel {
  private panel = document.querySelector<HTMLElement>("#tutorial")!;
  private heading = this.panel.querySelector<HTMLElement>("h2")!;
  private list = this.panel.querySelector<HTMLOListElement>("ol")!;

  /** Shows the tasks as the server sent them. */
  update(state: TutorialState): void {
    this.heading.textContent = tutorialHeading(state);
    this.list.replaceChildren(
      ...tutorialTasks(state).map((task) => {
        const item = document.createElement("li");
        item.textContent = task.text;
        item.classList.toggle("done", task.done);
        return item;
      }),
    );
    this.panel.hidden = false;
  }

  /** Hides the list: not in the game. */
  reset(): void {
    this.panel.hidden = true;
    this.list.replaceChildren();
  }
}

import type { DoneGoal } from "@prymoris/shared";
import { element } from "./dom";
import { BRANCH_COLORS } from "./progressionDrawing";
import { iconCanvas } from "./progressionWindow";

/** How long the popup of a goal shows (ms); its animation in style.css takes as long. */
export const GOAL_POPUP_MS = 5000;
/** More at the same time would cover the game: the others wait for their turn. */
export const GOAL_POPUPS_AT_ONCE = 2;

/** Which goals show now: a few at a time, each as long, in the order they were reached. */
export class GoalQueue {
  private waiting: DoneGoal[] = [];
  private shown: { goal: DoneGoal; until: number }[] = [];

  add(goals: readonly DoneGoal[]): void {
    this.waiting.push(...goals);
  }

  visible(now: number): DoneGoal[] {
    this.shown = this.shown.filter((s) => now < s.until);
    while (this.waiting.length > 0 && this.shown.length < GOAL_POPUPS_AT_ONCE) this.shown.push({ goal: this.waiting.shift()!, until: now + GOAL_POPUP_MS });
    return this.shown.map((s) => s.goal);
  }

  clear(): void {
    this.waiting = [];
    this.shown = [];
  }
}

/** The popups at the top of the screen for the goals of the progression board that the player just reached (see Progression in docs/DESIGN.md). */
export class GoalPopups {
  private root = document.querySelector<HTMLElement>("#goal-popups")!;
  private queue = new GoalQueue();
  private popups = new Map<DoneGoal, HTMLElement>();

  add(goals: readonly DoneGoal[]): void {
    this.queue.add(goals);
  }

  /** Every frame. */
  update(now: number): void {
    const visible = new Set(this.queue.visible(now));
    for (const [goal, popup] of this.popups) {
      if (visible.has(goal)) continue;
      popup.remove();
      this.popups.delete(goal);
    }
    for (const goal of visible) {
      if (this.popups.has(goal)) continue;
      const popup = element("div", "goal-popup", iconCanvas(goal.icon, 44, goal.element ?? "earth"), element("div", "", element("small", "", "Goal reached!"), element("strong", "", goal.title), element("span", "", goal.text)));
      popup.style.setProperty("--branch", BRANCH_COLORS[goal.branch]);
      this.popups.set(goal, popup);
      this.root.append(popup);
    }
  }

  clear(): void {
    this.queue.clear();
    this.update(0);
  }
}

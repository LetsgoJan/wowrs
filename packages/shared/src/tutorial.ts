import { JOB_IDS, type JobId } from "./jobs";

/** The first steps of a new character, with their task list, and what is kept per job (see Tutorial tasks in docs/DESIGN.md). */

/** The title of the task list. */
export const NEWCOMER_TITLE = "Prove yourself";

/**
 * The first steps of a new character (see Start of the game in docs/DESIGN.md): "trial" until it defeated the Wizard
 * of the starting zone, then "road" until it talked to the Wizard in Driftmoor.
 */
export type NewcomerStep = "trial" | "road";
const NEWCOMER_STEPS: readonly unknown[] = ["trial", "road"] satisfies NewcomerStep[];
/** How many items of a job to hand in for the progression board. */
export const TUTORIAL_GOAL = 5;

/** How far a player is in one job, counted since it talked to the job's NPC. */
export interface TutorialJobProgress {
  /** Successful attempts (at most TUTORIAL_GOAL). */
  made: number;
  /** Items of the job handed in at its deposit object (at most TUTORIAL_GOAL). */
  handedIn: number;
}

/**
 * Per job how far the player is; a job that is missing: its NPC was not found (talked to) yet.
 * `newcomer`: it is still in its first steps; missing: those are done (also for characters from before there were any).
 */
export type TutorialState = Partial<Record<JobId, TutorialJobProgress>> & { newcomer?: NewcomerStep };

/** The tasks of the first steps. */
export const DEFEAT_WIZARD_TASK = "Defeat the Wizard";
export const FIND_WIZARD_TASK = "Talk to the Wizard in Driftmoor";

/** One line of the task list. */
export interface TutorialTask {
  id: NewcomerStep;
  text: string;
  done: boolean;
}

/** The player talked to the NPC of a job: its job starts counting (nothing changes after the first time). */
export function tutorialTalked(state: TutorialState, job: JobId): void {
  state[job] ??= { made: 0, handedIn: 0 };
}

/** A successful attempt at a job counts (once its NPC was found). */
export function tutorialMade(state: TutorialState, job: JobId): void {
  const progress = state[job];
  if (progress) progress.made = Math.min(TUTORIAL_GOAL, progress.made + 1);
}

/** Items of a job were handed in at its deposit object: they count (once its NPC was found). */
export function tutorialHandedIn(state: TutorialState, job: JobId, count: number): void {
  const progress = state[job];
  if (progress && count > 0) progress.handedIn = Math.min(TUTORIAL_GOAL, progress.handedIn + count);
}

/** The tasks now: those of the first steps. After the talk with the Wizard in Driftmoor there are none: the progression board shows what there is to do. */
export function tutorialTasks(state: TutorialState): TutorialTask[] {
  if (state.newcomer === "trial") return [{ id: "trial", text: DEFEAT_WIZARD_TASK, done: false }];
  if (state.newcomer === "road") {
    return [
      { id: "trial", text: DEFEAT_WIZARD_TASK, done: true },
      { id: "road", text: FIND_WIZARD_TASK, done: false },
    ];
  }
  return [];
}

/** Reads a saved or sent task list. Defensive: anything invalid is left out, counts are kept within 0 and TUTORIAL_GOAL. */
export function parseTutorial(value: unknown): TutorialState {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const state: TutorialState = {};
  if (NEWCOMER_STEPS.includes(raw.newcomer)) state.newcomer = raw.newcomer as NewcomerStep;
  const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(TUTORIAL_GOAL, Math.floor(n))) : 0);
  for (const job of JOB_IDS) {
    const progress = raw[job];
    if (typeof progress !== "object" || progress === null) continue;
    const { made, handedIn } = progress as Record<string, unknown>;
    state[job] = { made: count(made), handedIn: count(handedIn) };
  }
  return state;
}

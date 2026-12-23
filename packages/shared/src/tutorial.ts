import { JOB_IDS, type JobId } from "./jobs";
import { JOB_NPCS } from "./jobStations";

/** The tutorial task lists "Prove yourself" and "Explore the world" (see Tutorial tasks in docs/DESIGN.md). */

export const TUTORIAL_TITLE = "Explore the world";
/** The title of the task list of a player that is still in its first steps (see NewcomerStep). */
export const NEWCOMER_TITLE = "Prove yourself";

/**
 * The first steps of a new character (see Start of the game in docs/DESIGN.md): "trial" until it defeated the Wizard
 * of the starting zone, then "road" until it talked to the Wizard in Driftmoor.
 */
export type NewcomerStep = "trial" | "road";
const NEWCOMER_STEPS: readonly unknown[] = ["trial", "road"] satisfies NewcomerStep[];
/** How many items of its job a task asks to make, and then to hand in. */
export const TUTORIAL_GOAL = 5;

/** How far a player is in the task of one job, counted since it talked to the job's NPC. */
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

/** What a task asks once its NPC was found: the verb and the items, e.g. "Catch" and "fish". */
const TASK_WORDS: Record<JobId, { verb: string; items: string }> = {
  fishing: { verb: "Catch", items: "fish" },
  woodcutting: { verb: "Chop", items: "logs" },
  mining: { verb: "Mine", items: "copper ore" },
  smelting: { verb: "Smelt", items: "iron bars" },
  cooking: { verb: "Cook", items: "meat" },
  iceSawing: { verb: "Saw", items: "ice blocks" },
  brewing: { verb: "Brew", items: "barrels of ale" },
};

/** The task after the 7 tasks of the jobs. */
export const FIRST_QUEST_TASK = "Start your first quest";

/** The tasks of the first steps. */
export const DEFEAT_WIZARD_TASK = "Defeat the Wizard";
export const FIND_WIZARD_TASK = "Talk to the Wizard in Driftmoor";

/** One line of the task list: the task of a job, one of the first steps, or "quest" (FIRST_QUEST_TASK). */
export interface TutorialTask {
  id: JobId | NewcomerStep | "quest";
  text: string;
  done: boolean;
}

/** The player talked to the NPC of a job: its task starts counting (nothing changes after the first time). */
export function tutorialTalked(state: TutorialState, job: JobId): void {
  state[job] ??= { made: 0, handedIn: 0 };
}

/** A successful attempt at a job counts for its task (once its NPC was found). */
export function tutorialMade(state: TutorialState, job: JobId): void {
  const progress = state[job];
  if (progress) progress.made = Math.min(TUTORIAL_GOAL, progress.made + 1);
}

/** Items of a job were handed in at its deposit object: they count for its task (once its NPC was found). */
export function tutorialHandedIn(state: TutorialState, job: JobId, count: number): void {
  const progress = state[job];
  if (progress && count > 0) progress.handedIn = Math.min(TUTORIAL_GOAL, progress.handedIn + count);
}

/** The title of the task list now. */
export function tutorialTitle(state: TutorialState): string {
  return state.newcomer ? NEWCOMER_TITLE : TUTORIAL_TITLE;
}

/**
 * The tasks now. In the first steps of a new character only those of the Wizard. After that, first the 7 tasks of the jobs, in their order: "Find the Fisher" until its NPC was
 * found, then "Catch 5 fish (2/5)" until 5 were made, then "Hand in 5 fish (1/5)" until 5 were handed
 * in; then it is done. Once all 7 are done, they make way for one task: FIRST_QUEST_TASK. A player
 * that has a quest (`questStarted`) has no tasks at all (the list is gone), also when the 7 are not done.
 */
export function tutorialTasks(state: TutorialState, questStarted: boolean): TutorialTask[] {
  if (state.newcomer === "trial") return [{ id: "trial", text: DEFEAT_WIZARD_TASK, done: false }];
  if (state.newcomer === "road") {
    return [
      { id: "trial", text: DEFEAT_WIZARD_TASK, done: true },
      { id: "road", text: FIND_WIZARD_TASK, done: false },
    ];
  }
  if (questStarted) return [];
  const jobTasks = JOB_IDS.map((job): TutorialTask => {
    const progress = state[job];
    if (!progress) return { id: job, text: `Find the ${JOB_NPCS[job].name}`, done: false };
    const { verb, items } = TASK_WORDS[job];
    if (progress.made < TUTORIAL_GOAL) return { id: job, text: `${verb} ${TUTORIAL_GOAL} ${items} (${progress.made}/${TUTORIAL_GOAL})`, done: false };
    const handIn = `Hand in ${TUTORIAL_GOAL} ${items}`;
    if (progress.handedIn < TUTORIAL_GOAL) return { id: job, text: `${handIn} (${progress.handedIn}/${TUTORIAL_GOAL})`, done: false };
    return { id: job, text: handIn, done: true };
  });
  if (jobTasks.some((t) => !t.done)) return jobTasks;
  return [{ id: "quest", text: FIRST_QUEST_TASK, done: false }];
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

import { doneGoals, progressionTree, type ArenaMatch, type DoneGoal, type MatchFeats } from "@prymoris/shared";
import type { SavedProgress } from "./progress";
import { matchFeats, progressionFacts } from "./progression";

/** How often is looked whether the players reached a goal of the progression board (ms). */
export const GOAL_WATCH_MS = 1000;

interface Watched {
  /** The facts at the last look: nothing can be reached while they are the same. */
  facts: string;
  /** The goals that were done at some moment: a goal that is lost and reached again is no news. */
  done: Set<string>;
}

/** Sees when a player reaches a goal of its progression board (see Progression in docs/DESIGN.md). */
export class GoalWatch {
  /** By connection. */
  private players = new Map<string, Watched>();
  /** What the matches of a character tell, by name: read again after a match. */
  private matches = new Map<string, MatchFeats>();

  constructor(private matchesOf: (name: string) => readonly ArenaMatch[]) {}

  /** The goals this player reached since the last look. At the first look there are none: what was done before it came is no news. */
  look(id: string, name: string, progress: SavedProgress): DoneGoal[] {
    let matches = this.matches.get(name);
    if (!matches) this.matches.set(name, (matches = matchFeats(name, this.matchesOf(name))));
    const facts = progressionFacts(progress, matches);
    const text = JSON.stringify(facts);
    const before = this.players.get(id);
    if (before?.facts === text) return [];
    const goals = doneGoals(progressionTree(facts));
    if (!before) {
      this.players.set(id, { facts: text, done: new Set(goals.map((g) => g.id)) });
      return [];
    }
    before.facts = text;
    const reached = goals.filter((g) => !before.done.has(g.id));
    for (const { id: goal } of reached) before.done.add(goal);
    return reached;
  }

  /** The matches in the arena changed, or the names in them. */
  matchesChanged(): void {
    this.matches.clear();
  }

  /** Forgets a player that left the game. */
  forget(id: string): void {
    this.players.delete(id);
  }
}

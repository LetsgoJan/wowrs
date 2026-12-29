import { BOUNTY_RULES, bountyKind, bountyReward, plural, type Bounty } from "@prymoris/shared";

/** The bounties window from the menu (see Bounties in docs/DESIGN.md): how far the own player is with its bounty. */

export interface BountyText {
  title: string;
  /** How many count so far; null without a bounty. */
  kills: number | null;
  /** How many it asks for. */
  goal: number;
  lines: string[];
}

export function bountyText(bounty: Bounty | null): BountyText {
  const kind = bounty && bountyKind(bounty.npc);
  if (!bounty || !kind) {
    return { title: "No bounty", kills: null, goal: 0, lines: ["The Captain in the barracks, in the north-west of the town, gives easy, normal and hard bounties for coins and extra XP."] };
  }
  const kills = bounty.spawns.length;
  const coins = `${bountyReward(kind, bounty.difficulty).toLocaleString("en-US")} coins`;
  const title = `${plural(bounty.npc)} (${bounty.difficulty})`;
  const goal = kind.kills;
  if (kills >= goal) return { title, kills, goal, lines: [`Done! Collect your ${coins} from the Captain in the barracks.`] };
  return {
    title,
    kills,
    goal,
    lines: [
      `You find them ${kind.where}.`,
      kind.rare ? "There are only a few: the same one may count again when it is back." : "Each one counts only once: look for another one every time.",
      `Reward: ${coins}, and ${kind.xp.toLocaleString("en-US")} extra XP for every one that counts.`,
      `When it is done you also have a chance of 1 in ${Math.round(1 / BOUNTY_RULES[bounty.difficulty].talismanChance)} to get a talisman.`,
    ],
  };
}

export class BountiesWindow {
  private body = document.querySelector<HTMLElement>("#bounties-body")!;
  /** What it shows now, to build it only when it changes. */
  private shown = "";

  constructor(onHighscore: () => void) {
    document.querySelector("#bounties-highscore")!.addEventListener("click", onHighscore);
    this.update(null);
  }

  update(bounty: Bounty | null): void {
    const text = bountyText(bounty);
    const key = JSON.stringify(text);
    if (key === this.shown) return;
    this.shown = key;
    const title = document.createElement("h3");
    title.textContent = text.title;
    const parts: HTMLElement[] = [title];
    if (text.kills !== null) {
      const row = document.createElement("div");
      row.className = "bounty-progress";
      const bar = document.createElement("progress");
      bar.max = text.goal;
      bar.value = text.kills;
      bar.setAttribute("aria-label", "Defeated");
      const count = document.createElement("b");
      count.textContent = `${text.kills} / ${text.goal}`;
      row.append(bar, count);
      parts.push(row);
    }
    for (const line of text.lines) {
      const p = document.createElement("p");
      p.textContent = line;
      parts.push(p);
    }
    this.body.replaceChildren(...parts);
  }
}

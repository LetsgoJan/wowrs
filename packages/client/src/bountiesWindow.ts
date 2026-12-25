import { BOUNTY_KILLS, bountyKind, plural, type Bounty } from "@prymoris/shared";

/** The bounties window from the menu (see Bounties in docs/DESIGN.md): how far the own player is with its bounty. */

export interface BountyText {
  title: string;
  /** How many count so far: 0 to BOUNTY_KILLS; null without a bounty. */
  kills: number | null;
  lines: string[];
}

export function bountyText(bounty: Bounty | null): BountyText {
  const kind = bounty && bountyKind(bounty.npc);
  if (!bounty || !kind) {
    return { title: "No bounty", kills: null, lines: ["The Captain in the barracks, in the north-west of the town, gives bounties for coins and extra XP."] };
  }
  const kills = bounty.spawns.length;
  const coins = `${kind.reward.toLocaleString("en-US")} coins`;
  if (kills >= BOUNTY_KILLS) return { title: plural(bounty.npc), kills, lines: [`Done! Collect your ${coins} from the Captain in the barracks.`] };
  return {
    title: plural(bounty.npc),
    kills,
    lines: [
      `You find them ${kind.where}.`,
      "Each one counts only once: look for another one every time.",
      `Reward: ${coins}, and ${kind.xp} extra XP for every one that counts.`,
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
      bar.max = BOUNTY_KILLS;
      bar.value = text.kills;
      bar.setAttribute("aria-label", "Defeated");
      const count = document.createElement("b");
      count.textContent = `${text.kills} / ${BOUNTY_KILLS}`;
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

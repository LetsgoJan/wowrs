import { BOUNTY_KILLS, CAPTAIN, CAPTAIN_PLACE, COINS_EARNED, ELEMENTS, bountyKind, count, emptyStyleXp, pickBounty, plural, styleLevels } from "@wowrs/shared";
import type { Ball } from "./ball";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

/**
 * The Captain of the barracks, who gives bounties (see Bounties in docs/DESIGN.md): defeat 10 of a kind of NPC for
 * coins. Not a quest, but someone to talk to like the Banker. The kills are counted by Bounties, on every map.
 */
export class Captain implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {
    this.world.spawnFriendly(CAPTAIN, CAPTAIN_PLACE.x, CAPTAIN_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    return [{ place: CAPTAIN_PLACE, hint: "Press E to talk", act: () => this.talk(player) }];
  }

  defeated(): void {}

  tick(): void {}

  private talk(player: Ball): Dialog {
    const { bounty } = player;
    const kind = bounty && bountyKind(bounty.npc);
    if (!bounty || !kind) {
      return {
        speaker: CAPTAIN,
        text: "Welcome to the barracks. There are too many monsters out there, and I have coins for whoever hunts them.",
        options: [{ text: "Give me a bounty", choose: () => this.give(player) }, { text: "Goodbye" }],
      };
    }
    const names = plural(bounty.npc);
    if (bounty.kills >= BOUNTY_KILLS) return this.pay(player, names, kind.reward);
    return {
      speaker: CAPTAIN,
      text: `You have defeated ${bounty.kills} of the ${BOUNTY_KILLS} ${names}. You find them ${kind.where}. ${kind.reward} coins are waiting here for you.`,
      options: [
        { text: "I'm on it" },
        { text: "Give me something else", choose: () => (bounty.kills > 0 ? this.askCancel(player, names) : this.give(player, bounty.npc)) },
      ],
    };
  }

  private askCancel(player: Ball, names: string): Dialog {
    const { npc, kills } = player.bounty!;
    return {
      speaker: CAPTAIN,
      text: `Then the ${kills === 1 ? npc : `${kills} ${names}`} you defeated will not count any more. Are you sure?`,
      options: [{ text: "Yes, something else", choose: () => this.give(player, npc) }, { text: "No, I'll go on" }],
    };
  }

  /** Gives a new bounty; `not` is the kind the player does not want. */
  private give(player: Ball, not?: string): Dialog {
    const levels = styleLevels(player.styleXp ?? emptyStyleXp())[player.style];
    const average = ELEMENTS.reduce((sum, e) => sum + levels[e], 0) / ELEMENTS.length;
    const kind = pickBounty(average, player.teleportUnlocked ?? false, this.world.random(), not);
    player.bounty = { npc: kind.npc, kills: 0 };
    return say(CAPTAIN, `Defeat ${BOUNTY_KILLS} ${plural(kind.npc)}. You find them ${kind.where}. Come back when it is done, and ${kind.reward} coins are yours.`, "I'm on it");
  }

  private pay(player: Ball, names: string, coins: number): Dialog {
    delete player.bounty;
    player.coins = (player.coins ?? 0) + coins;
    count((player.counts ??= {}), COINS_EARNED, coins);
    this.world.tell(player.id, { type: "coins", coins });
    return {
      speaker: CAPTAIN,
      text: `${BOUNTY_KILLS} ${names} less. Well done! Here are your ${coins} coins.`,
      options: [{ text: "Give me another bounty", choose: () => this.give(player) }, { text: "Goodbye" }],
    };
  }
}

/** Counts the kills for the bounties of the players, on every map: everybody who fought the NPC gets it. */
export class Bounties implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(): QuestAction[] {
    return [];
  }

  defeated(npc: Ball, players: readonly Ball[]): void {
    for (const { id, bounty } of players) {
      if (!bounty || bounty.npc !== npc.name || bounty.kills >= BOUNTY_KILLS) continue;
      bounty.kills++;
      if (bounty.kills === BOUNTY_KILLS) this.world.tell(id, { type: "questNews", text: "Your bounty is done! Collect your coins from the Captain in the barracks." });
    }
  }

  tick(): void {}
}

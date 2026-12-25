import { BOUNTIES_DONE, BOUNTY_KILLS, BOUNTY_XP_PERCENT, CAPTAIN, CAPTAIN_PLACE, COINS_EARNED, ELEMENTS, TALK_HINT, bountyFeat, bountyKind, count, emptyStyleXp, pickBounty, plural, styleLevels } from "@prymoris/shared";
import { addXp, updatePlayerStats, type Ball } from "./ball";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

/**
 * The Captain of the barracks, who gives bounties (see Bounties in docs/DESIGN.md): defeat 10 different NPCs of a
 * kind for coins and extra XP. Not a quest, but someone to talk to like the Banker. The kills are counted by Bounties, on every map.
 */
export class Captain implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {
    this.world.spawnFriendly(CAPTAIN, CAPTAIN_PLACE.x, CAPTAIN_PLACE.y);
  }

  actions(player: Ball): QuestAction[] {
    return [{ place: CAPTAIN_PLACE, hint: TALK_HINT, act: () => this.talk(player) }];
  }

  defeated(): void {}

  tick(): void {}

  private talk(player: Ball): Dialog {
    const { bounty } = player;
    const kind = bounty && bountyKind(bounty.npc);
    if (!bounty || !kind) {
      return {
        speaker: CAPTAIN,
        text: "Welcome to the barracks. There are too many monsters in the mountains. I have coins for whoever hunts them, and a bounty gives extra XP too.",
        options: [{ text: "Give me a bounty", choose: () => this.give(player) }, { text: "Goodbye" }],
      };
    }
    const names = plural(bounty.npc);
    if (bounty.spawns.length >= BOUNTY_KILLS) return this.pay(player, names, kind.reward);
    return {
      speaker: CAPTAIN,
      text: `You have defeated ${bounty.spawns.length} of the ${BOUNTY_KILLS} ${names}. You find them ${kind.where}. Look for others every time: each one counts only once. ${kind.reward} coins are waiting here for you.`,
      options: [
        { text: "I'm on it" },
        { text: "Give me something else", choose: () => (bounty.spawns.length > 0 ? this.askCancel(player, names) : this.give(player, bounty.npc)) },
      ],
    };
  }

  private askCancel(player: Ball, names: string): Dialog {
    const { npc, spawns } = player.bounty!;
    const kills = spawns.length;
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
    const kind = pickBounty(average, this.world.random(), not);
    player.bounty = { npc: kind.npc, spawns: [] };
    return say(CAPTAIN, `Defeat ${BOUNTY_KILLS} different ${plural(kind.npc)}: each one counts only once. You find them ${kind.where}. Every one that counts gives you ${BOUNTY_XP_PERCENT}% extra XP, and ${kind.reward} coins are yours when it is done.`, "I'm on it");
  }

  private pay(player: Ball, names: string, coins: number): Dialog {
    (player.feats ??= {})[bountyFeat(player.bounty!.npc)] = 1;
    delete player.bounty;
    player.coins = (player.coins ?? 0) + coins;
    count((player.counts ??= {}), COINS_EARNED, coins);
    count(player.counts, BOUNTIES_DONE);
    this.world.tell(player.id, { type: "coins", coins });
    return {
      speaker: CAPTAIN,
      text: `${BOUNTY_KILLS} ${names} less. Well done! Here are your ${coins} coins.`,
      options: [{ text: "Give me another bounty", choose: () => this.give(player) }, { text: "Goodbye" }],
    };
  }
}

/** Counts the kills for the bounties of the players, on every map: everybody who fought the NPC gets it, once per spawn. */
export class Bounties implements Quest {
  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {}

  actions(): QuestAction[] {
    return [];
  }

  defeated(npc: Ball, players: readonly Ball[]): void {
    const kind = bountyKind(npc.name);
    const spawn = this.world.spawnOf(npc.id);
    if (!kind || spawn === null) return;
    for (const player of players) {
      const { id, bounty } = player;
      if (!bounty || bounty.npc !== npc.name || bounty.spawns.length >= BOUNTY_KILLS) continue;
      if (bounty.spawns.includes(spawn)) {
        this.world.tell(id, { type: "questNews", text: `This ${npc.name} already counted for your bounty. Look for another one.` });
        continue;
      }
      bounty.spawns.push(spawn);
      addXp(player, player.element, kind.xp);
      updatePlayerStats(player);
      this.world.clearRepeatXp(player); // the kill itself was marked before this
      if (bounty.spawns.length === BOUNTY_KILLS) this.world.tell(id, { type: "questNews", text: "Your bounty is done! Collect your coins from the Captain in the barracks." });
    }
  }

  tick(): void {}
}

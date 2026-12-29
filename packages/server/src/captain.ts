import {
  BOARD_BOUNTIES,
  BOUNTIES_DONE,
  BOUNTY_DIFFICULTIES,
  BOUNTY_XP_PERCENT,
  CAPTAIN,
  CAPTAIN_PLACE,
  COINS_EARNED,
  ELEMENTS,
  ITEMS,
  TALK_HINT,
  addItem,
  addToBank,
  bountyCounter,
  bountyFeat,
  bountyKind,
  bountyReward,
  bountyTalisman,
  count,
  easierBounties,
  emptyInventory,
  emptyStyleXp,
  pickBounty,
  plural,
  styleLevels,
  type Bounty,
  type BountyDifficulty,
  type BountyKind,
} from "@prymoris/shared";
import { addXp, updatePlayerStats, type Ball } from "./ball";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld } from "./quests";

const aBounty = (difficulty: BountyDifficulty): string => `${difficulty === "easy" ? "an" : "a"} ${difficulty} bounty`;

/**
 * The Captain of the barracks, who gives bounties (see Bounties in docs/DESIGN.md): defeat a number of NPCs of a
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
        text: "Welcome to the barracks. There are too many monsters out there. I have coins for whoever hunts them, and a bounty gives extra XP too. How hard may it be?",
        options: this.choices(player),
      };
    }
    if (bounty.spawns.length >= kind.kills) return this.pay(player, bounty, kind);
    return {
      speaker: CAPTAIN,
      text: `You have defeated ${bounty.spawns.length} of the ${kind.kills} ${plural(kind.npc)}. You find them ${kind.where}. ${kind.rare ? "There are only a few, so the same one may count again." : "Look for others every time: each one counts only once."} ${bountyReward(kind, bounty.difficulty)} coins are waiting here for you.`,
      options: [
        { text: "I'm on it" },
        ...easierBounties(bounty.difficulty).map((d) => ({ text: `Swap it for ${aBounty(d)}`, choose: () => this.askSwap(player, bounty, d) })),
      ],
    };
  }

  /** The difficulties to choose from for a new bounty. */
  private choices(player: Ball): Dialog["options"] {
    return [...BOUNTY_DIFFICULTIES.map((d) => ({ text: `Give me ${aBounty(d)}`, choose: () => this.give(player, d) })), { text: "Goodbye" }];
  }

  private askSwap(player: Ball, { npc, spawns }: Bounty, easier: BountyDifficulty): Dialog {
    const kills = spawns.length;
    const lost = kills === 0 ? "" : `the ${kills === 1 ? npc : `${kills} ${plural(npc)}`} you defeated will not count any more, and `;
    return {
      speaker: CAPTAIN,
      text: `Then ${lost}you cannot go back to a harder one before the new one is done. Are you sure?`,
      options: [{ text: `Yes, give me ${aBounty(easier)}`, choose: () => this.give(player, easier, npc) }, { text: "No, I'll go on" }],
    };
  }

  /** Gives a new bounty; `swapped` is the kind the player swaps. It is never that one, nor the last one that was paid. */
  private give(player: Ball, difficulty: BountyDifficulty, swapped?: string): Dialog {
    const levels = styleLevels(player.styleXp ?? emptyStyleXp())[player.style];
    const averageLevel = ELEMENTS.reduce((sum, e) => sum + levels[e], 0) / ELEMENTS.length;
    const kind = pickBounty(difficulty, { averageLevel, frelyord: player.teleportUnlocked === true }, this.world.random(), [player.lastBounty, swapped].filter((npc) => npc !== undefined));
    player.bounty = { npc: kind.npc, difficulty, spawns: [] };
    const names = plural(kind.npc);
    const task = kind.rare ? `Defeat ${kind.kills} ${names}: there are only a few, so the same one may count again.` : `Defeat ${kind.kills} different ${names}: each one counts only once.`;
    return say(CAPTAIN, `${task} You find them ${kind.where}. Every one that counts gives you ${BOUNTY_XP_PERCENT}% extra XP, and ${bountyReward(kind, difficulty)} coins are yours when it is done.`, "I'm on it");
  }

  private pay(player: Ball, { difficulty }: Bounty, kind: BountyKind): Dialog {
    const coins = bountyReward(kind, difficulty);
    const feats = (player.feats ??= {});
    feats[bountyFeat(difficulty)] = 1;
    if (BOARD_BOUNTIES.includes(kind.npc)) feats[bountyFeat(kind.npc)] = 1;
    delete player.bounty;
    player.lastBounty = kind.npc;
    player.coins = (player.coins ?? 0) + coins;
    count((player.counts ??= {}), COINS_EARNED, coins);
    count(player.counts, BOUNTIES_DONE);
    count(player.counts, bountyCounter(difficulty));
    this.world.tell(player.id, { type: "coins", coins });
    const talisman = this.giveTalisman(player, difficulty);
    return {
      speaker: CAPTAIN,
      text: `${kind.kills} ${plural(kind.npc)} less. Well done! Here are your ${coins} coins.${talisman} Do you want another bounty?`,
      options: this.choices(player),
    };
  }

  /** With some luck a talisman comes with the coins, in the inventory, or in the bank when that is full. Returns what the Captain says about it. */
  private giveTalisman(player: Ball, difficulty: BountyDifficulty): string {
    const item = bountyTalisman(difficulty, this.world.random(), this.world.random());
    if (!item) return "";
    const { name } = ITEMS[item];
    if (addItem((player.inventory ??= emptyInventory()), item)) return ` And there is more: a ${name}, for you!`;
    if (player.bank && addToBank(player.bank, item)) return ` And there is more: a ${name}! Your inventory is full, so it is in your bank.`;
    return ` There was a ${name} for you too, but you have no room for it, so it goes to someone else.`;
  }
}

/** Counts the kills for the bounties of the players, on every map: everybody who fought the NPC gets it, once per spawn (of a rare kind every time). */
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
      if (!bounty || bounty.npc !== npc.name || bounty.spawns.length >= kind.kills) continue;
      if (!kind.rare && bounty.spawns.includes(spawn)) {
        this.world.tell(id, { type: "questNews", text: `This ${npc.name} already counted for your bounty. Look for another one.` });
        continue;
      }
      bounty.spawns.push(spawn);
      addXp(player, player.element, kind.xp);
      updatePlayerStats(player);
      this.world.clearRepeatXp(player); // the kill itself was marked before this
      if (bounty.spawns.length === kind.kills) this.world.tell(id, { type: "questNews", text: "Your bounty is done! Collect your coins from the Captain in the barracks." });
    }
  }

  tick(): void {}
}

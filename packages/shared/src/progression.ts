import { LEAGUES, PLACEMENT_MATCHES, isPlaced, rankedMatches, type ArenaRecord } from "./arenaMatches";
import { ARMOUR_PIECES, armourItem } from "./armour";
import { BANK_MAX_SLOTS } from "./bank";
import { BOSS_DROPS } from "./bossItems";
import { BOSSES } from "./bosses";
import { BOUNTY_DIFFICULTIES } from "./bounties";
import { COMBAT_STYLES, styleLevels, styleTotalLevel, type StyleXp } from "./combatStyles";
import { CREW_INFO, CREW_JOBS, MAX_CREW, MIN_CREW, type CrewJobId } from "./crew/jobs";
import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { ELEMENTS, type Element } from "./elements";
import { BEAT_DEV, BOARD_BOUNTIES, BOARD_LANDS, BOARD_PLACES, FFA_STREAK, FFA_WINS, bountyFeat, crewFeat, itemFeat, placeFeat, rankFeat, type Feats, type MatchFeats } from "./feats";
import { ITEMS, type PlainItem } from "./inventory";
import { JOB_NPCS } from "./jobStations";
import { JOB_IDS, type JobId } from "./jobs";
import { MAX_LEVEL } from "./levels";
import { NPC_TYPES } from "./npcs";
import { BOUNTIES_DONE, COINS_EARNED, KILLABLE_NPCS, KILLS, RANKINGS, jobCounter, killCounter, plural, type Counts, type RankingGroup } from "./rankings";
import { TALISMAN_ITEMS } from "./shop";
import { SKELETON_NAMES, SOLO_BOSSES, SOLO_BOSS_NAMES } from "./solo/arenas";
import { TUTORIAL_GOAL, type TutorialState } from "./tutorial";

/**
 * The progression board (see Progression in docs/DESIGN.md): a tree of goals in four branches, with how far a character
 * is in each. It only shows progress: nothing is unlocked by it. Everything follows from the facts the server sends.
 */

/** What the board needs to know of a character. */
export interface ProgressionFacts {
  styleXp: StyleXp;
  counts: Counts;
  feats: Feats;
  tutorial: TutorialState;
  /** Forty Paces. */
  quest: "none" | "started" | "done";
  /** The spells it unlocked at altars. */
  spells: readonly Element[];
  teleport: boolean;
  /** The slots of its bank (0: no account). */
  bankSlots: number;
  arena: ArenaRecord | null;
  matches: MatchFeats;
  /** On the board of another player: the secrets (see SECRET_FEATS) that who looks at it did not find itself. */
  unknown?: readonly string[];
}

/** main: one of the four branches. sub: a branch of it. group: only holds steps together. goal: something to do. step: a number of a goal. special: one of a kind. */
export type ProgressionKind = "root" | "main" | "sub" | "group" | "goal" | "step" | "special";
/** secret: the board does not tell what it is yet. locked: another goal comes first. */
export type ProgressionState = "done" | "busy" | "open" | "locked" | "secret";

export interface ProgressionNode {
  id: string;
  kind: ProgressionKind;
  /** The name below it, or for a step the text in it ("50"). */
  name: string;
  /** What to do for it. */
  text: string;
  /** What is drawn on it (see progressionIcons.ts in the client); a step has none. */
  icon?: string;
  /** How far it is, of how much; a goal of 0: nothing to do for it. */
  now: number;
  goal: number;
  state: ProgressionState;
  /** A color of its own (an element); else that of its branch. */
  element?: Element;
  /** The kinds of NPCs that count for it, with how often the player defeated each. */
  npcs?: { name: string; kills: number }[];
  /** The places that have to be found for it; a secret one has no name before it is found. */
  places?: { name: string; found: boolean }[];
  kids: ProgressionNode[];
}

/** The developer to beat. */
export const DEV_NAME = "StressLess";

type Extra = Partial<Pick<ProgressionNode, "element" | "npcs" | "places" | "kind">> & { locked?: boolean; secret?: boolean; unknown?: boolean };

/** Something to do: done at `goal`. `unknown`: it can be done, but who looks does not know the secret yet. */
function goal(name: string, icon: string, text: string, now: number, max: number, extra: Extra = {}, kids: ProgressionNode[] = []): ProgressionNode {
  const { locked, secret, unknown, ...rest } = extra;
  const done = now >= max;
  const state = done ? "done" : secret ? "secret" : locked ? "locked" : now > 0 ? "busy" : "open";
  const hidden = state === "secret" || unknown === true;
  return { id: "", kind: "goal", name: hidden ? "???" : name, icon: hidden ? "pic:lock" : icon, text: hidden ? "A secret. Find it to know what it is." : text, now: hidden ? 0 : Math.min(now, max), goal: max, state, ...rest, kids };
}

const did = (yes: boolean) => (yes ? 1 : 0);

/** Holds steps together; it lights up as soon as something in it is begun. */
function group(kind: "sub" | "group", name: string, icon: string, text: string, kids: ProgressionNode[], extra: Extra = {}): ProgressionNode {
  const begun = (n: ProgressionNode): boolean => n.state === "done" || n.state === "busy" || n.kids.some(begun);
  return { id: "", kind, name, icon, text, now: 0, goal: 0, state: kids.some(begun) ? "busy" : "open", ...extra, kids };
}

/** One formatter for all numbers: making one for each (as toLocaleString does) took nearly all the time of making a board. */
const NUMBERS = new Intl.NumberFormat("en-US");
const num = (n: number) => NUMBERS.format(n);

/** A number as short as fits in a step. */
export function shortNumber(n: number): string {
  return n >= 1e6 ? `${n / 1e6}M` : n >= 1e5 ? `${n / 1e3}K` : num(n);
}

interface StepOptions {
  name?: (goal: number) => string;
  /** What comes before the first step: until it is there, that one is locked. */
  after?: number;
}

/** One goal in steps, each after the one before it: a chain. */
function steps(now: number, goals: readonly number[], text: (goal: number) => string, { name = shortNumber, after = 0 }: StepOptions = {}): ProgressionNode[] {
  let chain: ProgressionNode[] = [];
  for (let i = goals.length - 1; i >= 0; i--) {
    const before = i === 0 ? after : goals[i - 1];
    const state = now >= goals[i] ? "done" : now < before ? "locked" : now > before ? "busy" : "open";
    chain = [{ id: "", kind: "step", name: name(goals[i]), text: text(goals[i]), now: Math.min(now, goals[i]), goal: goals[i], state, kids: chain }];
  }
  return chain;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const JOB_BOARD: Record<JobId, { item: PlainItem; does: string }> = {
  fishing: { item: "fish", does: "Catch {n} fish" },
  woodcutting: { item: "log", does: "Chop {n} logs" },
  mining: { item: "copperOre", does: "Mine {n} ore" },
  smelting: { item: "ironBar", does: "Smelt {n} iron bars" },
  cooking: { item: "cookedMeat", does: "Cook {n} meat" },
  iceSawing: { item: "iceBlock", does: "Saw {n} ice blocks" },
  brewing: { item: "barrelOfAle", does: "Brew {n} barrels of ale" },
};
const soloOf = (boss: string) => SOLO_BOSSES.find((b) => SOLO_BOSS_NAMES[b] === boss);
const bossIcon = (boss: string) => (boss === ELDERGROVE_ANCIENT ? "pic:ancient" : soloOf(boss) ? `pic:${soloOf(boss)}` : `npc:${boss}`);
/** The bosses of the world, then those to fight alone. */
const ALL_BOSSES: readonly string[] = [...BOSSES, ...SOLO_BOSSES.map((b) => SOLO_BOSS_NAMES[b])];
/** "the Dragon", "The Tide Hermit". */
const the = (boss: string) => (boss.startsWith("The ") ? boss : `the ${boss}`);
const CREW_ICONS: Record<CrewJobId, string> = { net: "net", tusker: "tusker", waves: "waves", hammers: "hammers", backburn: "backburn", whip: "whip", lanterns: "lantern" };
/** The tempos that the board asks for. A crew begins at 3, and who plays carelessly hardly gets higher; the maximum is 10. */
const CREW_TEMPOS = [4, 6, 8] as const;

/** The kinds of NPCs of an element for the Bestiary: all but the bosses and the Giant, who is there to be befriended, not defeated. */
export function bestiaryOf(element: Element): readonly string[] {
  return BESTIARY[element];
}
const BESTIARY = Object.fromEntries(ELEMENTS.map((e) => [e, kindsOf(e)])) as unknown as Record<Element, readonly string[]>;
function kindsOf(element: Element): string[] {
  return KILLABLE_NPCS.filter((name) => !BOSSES.includes(name) && NPC_TYPES.some((t) => t.name === name && t.element === element && !t.spares));
}

const LAND_ICONS: Record<string, string> = {
  "Driftmoor Coast": "coast", Eldergrove: "forest", Stonecrown: "mountains", Frostpeak: "frost",
  "Rocky Shore": "rocks", "Delta Marsh": "swamp", "The Great Plain": "plain", "Fire Lands": "fireLands", "Lava Lands": "volcano",
};

function explorer({ counts, feats, tutorial, quest, spells, teleport, unknown }: ProgressionFacts): ProgressionNode[] {
  const been = (place: string) => did((feats[placeFeat(place)] ?? 0) > 0);
  const kills = (npc: string) => counts[killCounter(npc)] ?? 0;
  const town = JOB_IDS.map((job) => {
    const who = JOB_NPCS[job].name;
    const { item } = JOB_BOARD[job];
    const handIn = goal(`Hand in ${TUTORIAL_GOAL}`, `item:${item}`, `Hand in ${TUTORIAL_GOAL} ${ITEMS[item].plural} for the ${who}.`, tutorial[job]?.handedIn ?? 0, TUTORIAL_GOAL, { locked: !tutorial[job] });
    return goal(`Find the ${who}`, `npc:${who}`, `Talk to the ${who} in or around Driftmoor.`, did(!!tutorial[job]), 1, {}, [handIn]);
  });
  const lands = BOARD_LANDS.map((land) => {
    const places = BOARD_PLACES.filter((p) => p.land === land).map(({ name, secret }) => {
      const found = been(name) > 0;
      return { name: (secret && !found) || unknown?.includes(placeFeat(name)) ? "???" : name, found };
    });
    const node = goal(land, `pic:${LAND_ICONS[land]}`, `Explore ${land}: find every place in it.`, places.filter((p) => p.found).length, places.length, { places });
    // Who set foot in it is busy with it, also before the first place.
    return node.state === "open" && been(land) ? { ...node, state: "busy" as const } : node;
  });
  const altars = ELEMENTS.map((e) => goal(`${cap(e)} altar`, `element:${e}`, `Unlock the spell of ${e} at its altar in Frelyord.`, did(spells.includes(e)), 1));
  const bestiary = ELEMENTS.map((e) => {
    const npcs = bestiaryOf(e).map((name) => ({ name, kills: kills(name) }));
    return goal(cap(e), `element:${e}`, `Defeat every kind of monster of ${e}.`, npcs.filter((n) => n.kills > 0).length, npcs.length, { npcs });
  });
  const hunted = (bounty: string) => did((feats[bountyFeat(bounty)] ?? 0) > 0);
  const hunt = [
    ...BOUNTY_DIFFICULTIES.map((d) => goal(`${cap(d)} bounty`, "pic:target", `Finish ${d === "easy" ? "an" : "a"} ${d} bounty.`, hunted(d), 1)),
    ...BOARD_BOUNTIES.map((npc) => goal(npc, `npc:${npc}`, `Finish a bounty on ${plural(npc)}.`, hunted(npc), 1)),
  ];
  // Which bones a skeleton is made of is a secret; which skeletons there are is not.
  const skeletons = SKELETON_NAMES.map((name) => ({ name, kills: kills(name) }));
  const allFive = goal("All five skeletons", "pic:fiveBones", "Build every skeleton at the Bone Pit once, and defeat it. Which bones they take is for you to find out.", skeletons.filter((s) => s.kills > 0).length, skeletons.length, { npcs: skeletons });
  const bosses = ALL_BOSSES.map((boss) => goal(boss, bossIcon(boss), `Defeat ${the(boss)}.`, did(kills(boss) > 0), 1, {}, soloOf(boss) === "bones" ? [allFive] : []));
  const crews = CREW_JOBS.map((job) => goal(CREW_INFO[job].name, `pic:${CREW_ICONS[job]}`, `Do good work in ${CREW_INFO[job].name}, a job of ${CREW_INFO[job].element} for ${MIN_CREW} to ${MAX_CREW} players.`, did((feats[crewFeat(job)] ?? 0) > 0), 1));
  const questState = quest === "done" ? "done" : quest === "started" ? "busy" : "open";
  return [
    group("sub", "Town Life", "pic:town", "The people of Driftmoor who can teach you a job.", town),
    group("sub", "Crew Jobs", "pic:crew", "The jobs that you do together with other players.", crews),
    group("sub", "Quests", "pic:scroll", "The stories of the world.", [{ ...goal("Forty Paces", "item:gullLetter", "Finish the quest Forty Paces in Driftmoor Coast.", did(quest === "done"), 1), state: questState }]),
    group("sub", "Lands", "pic:map", "The lands around the town. A land is explored when you found every place in it.", lands),
    goal("Frelyord", "pic:portal", "Unlock teleporting to Frelyord with a teleport scroll of the Wizard.", did(teleport), 1, { kind: "sub" }, altars),
    group("sub", "Bestiary", "pic:eye", "Defeat every kind of monster once. Choose an element to see which.", bestiary),
    goal("The Hunt", "pic:target", "Finish your first bounty for the Captain in the barracks.", did((counts[BOUNTIES_DONE] ?? 0) > 0), 1, { kind: "sub" }, hunt),
    group("sub", "Bosses", "pic:skull", "Defeat every boss.", bosses),
  ];
}

function disciple({ styleXp, counts, feats }: ProgressionFacts): ProgressionNode[] {
  const levels = styleLevels(styleXp);
  const all = COMBAT_STYLES.flatMap((s) => ELEMENTS.map((e) => levels[s][e]));
  const at99 = all.filter((l) => l >= MAX_LEVEL).length;
  const total = styleTotalLevel(styleXp);
  const jobs = JOB_IDS.map((job) => {
    const { item, does } = JOB_BOARD[job];
    return group("group", "", `item:${item}`, `The job of the ${JOB_NPCS[job].name}.`, steps(counts[jobCounter(job)] ?? 0, [100, 500, 1000], (n) => `${does.replace("{n}", num(n))}.`));
  });
  const elements = ELEMENTS.map((e) =>
    group("group", cap(e), `element:${e}`, `Your levels in ${e}.`, COMBAT_STYLES.map((s) => group("group", "", `style:${s}`, `Your ${s} level in ${e}.`, steps(levels[s][e], [25, 50, 75, MAX_LEVEL], (n) => `Reach level ${n} in ${e} with ${s}.`, { after: 1 }))), { element: e }),
  );
  const highest = steps(Math.max(...all), [25, 50, 75, 90, MAX_LEVEL], (n) => `Reach level ${n} in any element and combat style.`, { after: 1 });
  let last = highest[0];
  while (last.kids.length > 0) last = last.kids[0];
  last.kids = steps(at99, [3, 7, 21], (n) => (n === all.length ? `Reach level ${MAX_LEVEL} in everything.` : `Reach level ${MAX_LEVEL} in ${n} of your ${all.length} levels.`), { name: (n) => `${n} × ${MAX_LEVEL}`, after: 1 });
  const base = COMBAT_STYLES.map((s) => group("group", "", `style:${s}`, `Your lowest ${s} level.`, steps(Math.min(...ELEMENTS.map((e) => levels[s][e])), [10, 25, 50, 75, MAX_LEVEL], (n) => `Reach level ${n} with ${s} in all seven elements.`, { after: 1 })));
  const crews = CREW_JOBS.map((job) => group("group", CREW_INFO[job].name, `pic:${CREW_ICONS[job]}`, `The highest tempo of your crew in ${CREW_INFO[job].name}.`, steps(feats[crewFeat(job)] ?? 0, CREW_TEMPOS, (n) => `Reach tempo ${n} in ${CREW_INFO[job].name} with your crew.`)));
  const bosses = ALL_BOSSES.map((boss) => group("group", boss, bossIcon(boss), `How often you defeated ${the(boss)}.`, steps(counts[killCounter(boss)] ?? 0, [10, 50, 100], (n) => `Defeat ${the(boss)} ${n} times.`)));
  return [
    group("sub", "Labour", "pic:hammer", "Work at the seven jobs.", jobs),
    group("sub", "Crew Tempo", "pic:tempo", "How well your crews work together: the better they do, the higher the tempo.", crews),
    group("sub", "Total Level", "pic:bars", `All your ${all.length} levels together.`, steps(total, [100, 250, 500, 1000, 1500, all.length * MAX_LEVEL], (n) => `Reach a total level of ${num(n)}.`, { after: all.length })),
    group("sub", "Elements", "pic:elements", "Your level in every element and combat style.", elements),
    group("sub", "Highest Level", "pic:peak", "Your highest level.", highest),
    group("sub", "Base Level", "pic:base", "Your lowest level in each combat style.", base),
    group("sub", "Slayer", "pic:slayer", "How much you defeated.", [
      group("group", "Kills", "pic:dagger", "Everything you defeated.", steps(counts[KILLS] ?? 0, [100, 1000, 10_000], (n) => `Defeat ${num(n)} monsters.`)),
      group("group", "Bounties", "pic:target", "The bounties the Captain paid you for.", steps(counts[BOUNTIES_DONE] ?? 0, [10, 50, 100], (n) => `Finish ${n} bounties.`)),
      ...bosses,
    ]),
  ];
}

/** The places on the leaderboard that count. */
const TIERS = [{ name: "Top 100", rank: 100 }, { name: "Top 10", rank: 10 }, { name: "#1", rank: 1 }] as const;
const SCORE_GROUPS: readonly { group: RankingGroup | null; icon: string }[] = [
  { group: null, icon: "cupAll" },
  { group: "Overall", icon: "cupOverall" },
  { group: "Bosses", icon: "cupBosses" },
  { group: "Bounties", icon: "cupBounties" },
  { group: "Jobs", icon: "cupJobs" },
  { group: "Other", icon: "cup" },
];
/** How many of them for all rankings together, per tier. */
const ALL_SCORES = [[5, 10, 25], [3, 5, 10], [3, 5, 10]];

function highScores(feats: Feats): ProgressionNode[] {
  return SCORE_GROUPS.map(({ group: g, icon }) => {
    const rankings = RANKINGS.filter((r) => g === null || r.group === g);
    const more = rankings.length < 4 ? [2, 3] : rankings.length < 5 ? [2, 4] : [3, 5];
    const where = g === null ? "of the leaderboard" : `under ${g} on the leaderboard`;
    const tiers = TIERS.flatMap(({ name, rank }, i) => {
      const count = rankings.filter((r) => (feats[rankFeat(r.id)] ?? Infinity) <= rank).length;
      const place = rank === 1 ? "first place" : `place in the ${name.toLowerCase()}`;
      const text = (n: number) => (n === 1 ? `Get a ${place} in a ranking ${where}.` : `Get a ${place} in ${n} rankings ${where}.`);
      return steps(count, [1, ...(g === null ? ALL_SCORES[i] : more)], text, { name: (n) => (n === 1 ? name : `${n}×`) });
    });
    return group("group", g ?? "All rankings", `pic:${icon}`, g === null ? "All rankings of the leaderboard together. Your best place ever counts." : `The rankings under ${g}. Your best place ever counts.`, tiers);
  });
}

function collector({ counts, feats, bankSlots, unknown }: ProgressionFacts): ProgressionNode[] {
  const had = (item: PlainItem) => did((feats[itemFeat(item)] ?? 0) > 0);
  const armour = ELEMENTS.map((e) => goal(`${cap(e)} set`, `item:${e}Armour`, `Have all ${ARMOUR_PIECES.length} pieces of ${e} armour, not all at the same time.`, ARMOUR_PIECES.filter(({ piece }) => had(armourItem(e, piece))).length, ARMOUR_PIECES.length));
  const relic = (item: PlainItem, secret = false) => goal(ITEMS[item].name, `item:${item}`, `Have a ${ITEMS[item].name}.`, had(item), 1, { secret, unknown: unknown?.includes(itemFeat(item)) });
  const bossItems = Object.entries(BOSS_DROPS).map(([boss, { item }]) => goal(ITEMS[item].name, `item:${item}`, `Have the ${ITEMS[item].name}. ${cap(the(boss))} can leave it.`, had(item), 1));
  return [
    group("sub", "High Scores", "pic:cup", "Your best places ever on the leaderboard.", highScores(feats)),
    group("sub", "Armoury", "pic:helmet", "The elemental armour that monsters drop.", armour),
    group("sub", "Relics", "item:natureTalisman", "The rarest things in the world.", [...TALISMAN_ITEMS.map((item) => relic(item)), relic("giantsRing", true)]),
    group("sub", "Boss Items", "pic:trophy", "The special items that bosses leave.", bossItems),
    group("sub", "Fortune", "pic:coins", "Your coins and your bank.", [
      group("group", "Coins earned", "pic:coins", "The coins you earned.", steps(counts[COINS_EARNED] ?? 0, [1000, 10_000, 100_000, 1_000_000], (n) => `Earn ${num(n)} coins.`)),
      goal("Bank account", "pic:bank", "Open an account at the Banker.", did(bankSlots > 0), 1, {}, [goal("Every bank slot", "pic:chest", `Buy all ${BANK_MAX_SLOTS} slots of the bank.`, bankSlots, BANK_MAX_SLOTS, { locked: bankSlots === 0 })]),
    ]),
  ];
}

function gladiator({ feats, arena, matches }: ProgressionFacts): ProgressionNode[] {
  const wins = arena?.wins ?? 0;
  const played = arena ? rankedMatches(arena) : 0;
  const best = Math.max(matches.bestRating, arena && isPlaced(arena) ? arena.rating : 0);
  let leagues: ProgressionNode[] = [];
  for (const league of LEAGUES.slice(1).reverse()) {
    const before = LEAGUES[LEAGUES.indexOf(league) - 1];
    leagues = [goal(league.name, `league:${league.name}`, `Reach the ${league.name} league: an arena rating of ${num(league.from)} after your placement matches.`, did(best >= league.from), 1, { locked: best < before.from }, leagues)];
  }
  const ffa = feats[FFA_WINS] ?? 0;
  return [
    group("sub", "Free for All", "pic:brawl", "Fight in the arena when everybody can walk in.", [
      goal("First win", "pic:arena", "Defeat another player in a free for all.", did(ffa > 0), 1, {}, steps(ffa, [25, 100], (n) => `Defeat ${n} players in free for alls.`, { after: 1 })),
      group("group", "Untouched", "pic:streak", "Players you defeated in a row without dying in the arena.", steps(feats[FFA_STREAK] ?? 0, [3, 5], (n) => `Defeat ${n} players in free for alls without dying there in between.`)),
    ]),
    group("sub", "Duels", "pic:duel", "One against one in the arena.", [
      goal("First duel", "pic:dagger", "Fight a duel to the end.", did(matches.duels > 0), 1, {}, steps(matches.duelWins, [1, 10, 50], (n) => (n === 1 ? "Win a duel." : `Win ${n} duels.`))),
      group("group", "High Stakes", "pic:coins", "The highest stake you won a duel for.", steps(matches.stake, [100, 1000, 10_000], (n) => `Win a duel with a stake of ${num(n)} coins or more.`)),
    ]),
    group("sub", "Ranked", "pic:ranked", "Matches for arena rating.", [
      ...leagues,
      goal("Placement", "pic:flag", `Play your ${PLACEMENT_MATCHES} placement matches.`, played, PLACEMENT_MATCHES, {}, steps(wins, [10, 50, 100], (n) => `Win ${n} ranked matches.`)),
    ]),
    group("sub", "Feats", "pic:feat", "What not everybody can say.", [
      group("group", "Win streak", "pic:streak", "Duels and ranked matches you won in a row.", steps(matches.streak, [3, 5, 10], (n) => `Win ${n} duels or ranked matches in a row.`)),
      goal("Underdog", "pic:underdog", "Win a ranked match against somebody with a higher rating.", did(matches.underdog > 0), 1),
      goal("Beat the Dev", "pic:dev", `Defeat ${DEV_NAME}, the developer of the game, in the arena.`, did(matches.beatDev > 0 || (feats[BEAT_DEV] ?? 0) > 0), 1, { kind: "special" }),
    ]),
  ];
}

export const PROGRESSION_BRANCHES = ["Explorer", "Disciple", "Collector", "Gladiator"] as const;
export type ProgressionBranch = (typeof PROGRESSION_BRANCHES)[number];

/** The whole board of a character. Every node gets an id that stays the same ("Disciple/Elements/Fire/0/0"). */
export function progressionTree(facts: ProgressionFacts): ProgressionNode {
  const main = (name: ProgressionBranch, icon: string, text: string, kids: ProgressionNode[]): ProgressionNode => ({ id: "", kind: "main", name, icon, text, now: 0, goal: 0, state: "busy", kids });
  const root: ProgressionNode = {
    id: "", kind: "root", name: "", icon: "me", text: "", now: 0, goal: 0, state: "busy",
    kids: [
      main("Explorer", "pic:compass", "Find and do everything in the world once.", explorer(facts)),
      main("Disciple", "pic:disciple", "Get better at what you do.", disciple(facts)),
      main("Collector", "pic:chest", "Have it all, and be the best.", collector(facts)),
      main("Gladiator", "pic:gladiator", "Fight other players in the arena.", gladiator(facts)),
    ],
  };
  const name = (n: ProgressionNode, id: string) => {
    n.id = id;
    n.kids.forEach((kid, i) => name(kid, `${id}/${kid.kind === "main" || kid.kind === "sub" ? kid.name : i}`));
  };
  name(root, "");
  return root;
}

/** A goal of the board that is done, as the popup shows it. */
export interface DoneGoal {
  id: string;
  branch: ProgressionBranch;
  /** Its own name; for a step ("50") that of what it is a step of. */
  title: string;
  /** What had to be done for it. */
  text: string;
  icon: string;
  element?: Element;
}

/** All goals of a board that are done. */
export function doneGoals(root: ProgressionNode): DoneGoal[] {
  const found: DoneGoal[] = [];
  /** `title` and `icon`: of the nearest part of the board above it that holds goals together. */
  const look = (n: ProgressionNode, branch: ProgressionBranch, title: string, icon: string, element?: Element) => {
    const own = n.kind === "step" ? { title, icon } : { title: n.name || title, icon: n.icon ?? icon };
    const color = n.element ?? element;
    if (n.goal > 0 && n.state === "done") found.push({ id: n.id, branch, ...own, text: n.text, ...(color ? { element: color } : {}) });
    const holds = n.kind === "sub" || n.kind === "group";
    for (const kid of n.kids) look(kid, branch, holds ? own.title : title, holds ? own.icon : icon, color);
  };
  for (const main of root.kids) for (const kid of main.kids) look(kid, main.name as ProgressionBranch, main.name, main.icon ?? "");
  return found;
}

/** How many goals of this part of the board are done, and how many there are. */
export function progressionCount(node: ProgressionNode): { done: number; all: number } {
  const own = node.goal > 0 ? 1 : 0;
  return node.kids.map(progressionCount).reduce((sum, k) => ({ done: sum.done + k.done, all: sum.all + k.all }), { done: own && node.state === "done" ? 1 : 0, all: own });
}

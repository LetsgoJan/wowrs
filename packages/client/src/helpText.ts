import { touchMode } from "./touchMode";
import {
  ANCIENT_ELEMENT_MS,
  ANCIENT_WAKE_MS,
  ARMOUR_DROP_LEVELS,
  ARMOUR_PIECES,
  ARMOUR_SELL_PRICE,
  BANK_FIRST_UPGRADE_COST,
  BANK_MAX_SLOTS,
  BANK_OPEN_COST,
  BANK_SLOTS_STEP,
  BOSS_RESPAWN_MS,
  BOUNTY_DIFFICULTIES,
  BOUNTY_KILLS,
  BOUNTY_RARE_KILLS,
  BOUNTY_RULES,
  BULLET_DAMAGE,
  CHAT_HISTORY,
  CHAT_INTERVAL_MS,
  CHAT_MAX_LENGTH,
  COMBAT_STYLES,
  DEFAULT_REGEN_PERCENT,
  ELDERGROVE_ANCIENT,
  ELEMENTS,
  GUEST_KEEP_MS,
  GUEST_PROMPT_MS,
  INVENTORY_SLOTS,
  JOBS,
  JOB_IDS,
  ITEMS,
  JOB_ITEMS,
  JOB_NPCS,
  MAPS,
  MAX_FRIENDS,
  MAX_LEVEL,
  FAR_NPC_TYPES,
  MOUNTAIN_NPCS,
  MAX_NAME_LENGTH,
  MAX_PIN_LENGTH,
  MIN_PIN_LENGTH,
  MELEE_INTERVAL_MS,
  MELEE_RANGE,
  MAX_NPC_RESPAWN_MS,
  MIN_NPC_RESPAWN_MS,
  isBabyNpc,
  NPC_TYPES,
  PLAYER_BASE_ATTACK,
  PLAYER_BASE_HEALTH,
  PLAYER_HEALTH_PER_LEVEL,
  POTION_COOLDOWN_MS,
  POTION_HEAL_PERCENT,
  RECALL_MS,
  REGEN_DELAY_MS,
  REPEAT_XP_MS,
  REPEAT_XP_STEP_PERCENT,
  SAVE_INTERVAL_MS,
  BOG_SLOW_PERCENT,
  MUD_SLOW_PERCENT,
  SNOW_SLOW_PERCENT,
  SUPER_HOT_FLOOR_DAMAGE_PERCENT,
  TALISMAN_ITEMS,
  BOSS_ITEM_EFFECTS,
  SKELETON_NAMES,
  BOSS_DROPS,
  TALISMAN_PERCENT,
  TALISMANS,
  armourItem,
  BEST_ELEMENTS,
  armourPercentText,
  itemName,
  elementMatchups,
  mapAltars,
  npcStyle,
  playerAttack,
  playerMaxHealth,
  ACTIVE_STYLE_WEIGHT,
  ARENA_SWING_FACTOR,
  SWING_PERCENTS,
  HEALTH_LEVELS_PER_STEP,
  OTHER_STYLE_WEIGHT,
  START_TOTAL_LEVEL,
  shopArticle,
  styleBeats,
  tileCenter,
  type CombatStyle,
  type Element,
  type ItemType,
  type NpcType,
  PROJECTILES,
  SHOOTING_SLOW_PERCENT,
  STYLE_BONUS,
  capitalize,
} from "@prymoris/shared";

/**
 * What the help window tells (see Menu in docs/DESIGN.md): the summary, with the damage bonuses and where
 * to go, and the topics with every detail. Numbers come from the game rules. A {name} in a text is a key (see keyBindings.ts).
 */

const number = (n: number) => n.toLocaleString("en-US");
const seconds = (ms: number) => `${ms / 1000} seconds`;
const scrollPrice = shopArticle("teleportScroll")!.price;
const potionPrice = shopArticle("healthPotion")!.price;

/** The combat styles in a circle: each deals more damage to the next one, and the last to the first. */
export function styleCircle(): CombatStyle[] {
  const circle: CombatStyle[] = [COMBAT_STYLES[0]];
  for (;;) {
    const next = COMBAT_STYLES.find((s) => styleBeats(circle[circle.length - 1], s))!;
    if (circle.includes(next)) return circle;
    circle.push(next);
  }
}

/* ---- The summary ---- */

/** Where to be at which average level, with a creature that lives there. */
export const SUMMARY_PLACES: readonly { level: string; place: string; npc: string }[] = [
  { level: "1+", place: "Around the town", npc: "Baby Goblin" },
  { level: "20+", place: "Driftmoor Coast", npc: "Crab" },
  { level: "30+", place: "Frelyord", npc: "Wolf" },
  { level: "40+", place: "The mountains", npc: "Stone Golem" },
  { level: "60+", place: "Final boss", npc: ELDERGROVE_ANCIENT },
];

/* ---- The topics ---- */

/** A small picture before the text of a cell. */
export type HelpIcon = { npc: string } | { element: Element } | { item: ItemType } | { style: CombatStyle };
export interface HelpCell {
  icon?: HelpIcon;
  text: string;
}
export interface HelpTable {
  head: readonly string[];
  rows: readonly (readonly (string | HelpCell)[])[];
}
/** A paragraph, a heading or a table. */
export type HelpBlock = string | { heading: string } | { table: HelpTable };

export interface HelpTopic {
  title: string;
  blocks: readonly HelpBlock[];
}
/** A paragraph that is another one on a touch screen. (Keys and "click" alone change by themselves, see controlText.ts.) */
interface ByControls {
  keys: string;
  touch: string;
}
/** A topic with the texts for both ways to play. */
interface WrittenTopic {
  title: string;
  blocks: readonly (HelpBlock | ByControls)[];
  /** The whole topic on a touch screen. */
  touch?: HelpTopic;
}

const elementCell = (element: Element, level?: number): HelpCell => ({ icon: { element }, text: capitalize(element) + (level === undefined ? "" : ` ${level}`) });
const names = (elements: readonly Element[]) => elements.map(capitalize).join(", ");

const KEYS: readonly (readonly [string, string])[] = [
  ["{up} {left} {down} {right} or arrows", "Walk. Two keys together: diagonal"],
  ["{drinkPotion}", "Drink a health potion from your inventory"],
  ["{fire} {lava} {earth} {nature} {ice} {water} {air}", "Switch to that element, if its spell is not locked"],
  ["1 - 9", "In a conversation: choose an answer"],
  ["{melee}, {ranged}, {magic}", "Fight in melee, ranged or magic"],
  ["Left mouse button", "Attack towards the mouse: swing your sword in melee, shoot in ranged or magic. Hold it to go on"],
  ["{action}", "Do what the text above your name says: talk, shop, work, search, hand in. Goes on in a conversation"],
  ["{teleport}", "Teleport to the other land, near a Wizard"],
  ["{recall}", "Recall to the town"],
  ["{trade}", "Ask the nearest player to trade, or accept when you are asked"],
  ["Click a player", "Trade with that player, or see its progression"],
  ["{inventory}", "Open or close the inventory, with your equipment and skills"],
  ["Click", "On an item: use it or put it on. On a spell at the bottom of the screen: the same as its key"],
  ["Drag an item", "Move it to another slot of your inventory"],
  ["Shift + click", "Drop an item. It is gone for good"],
  ["Mouse wheel", "Zoom in and out. Not inside a house"],
  ["{questLog}", "Quest log"],
  ["{map}", "Open or close the map"],
  ["{inspect} (hold)", "See all your stats, and the level and XP of every element in your combat style"],
  ["{chat}", "Type a chat message. Enter sends it"],
  ["Escape", "Close what is open"],
];

const TOUCH_CONTROLS: readonly (readonly [string, string])[] = [
  ["The left half of the screen", "Put your thumb down and push: you walk that way"],
  ["The right half of the screen", "Push: attack in that direction, for as long as you push. Tap: one attack on the closest creature in reach"],
  ["Two fingers close together", "Move them apart to zoom in, together to zoom out. Not inside a house"],
  ["The round button", "Do what it says: talk, shop, work, search, hand in. For some jobs you hold it"],
  ['"Teleport"', "Teleport to the other land. It is there near a Wizard"],
  ['"Trade"', "Ask the nearest player to trade, or accept when you are asked"],
  ["Tap a player", "Trade with that player, or see its progression"],
  ["The sword, the bow and the staff", "Fight in melee, ranged or magic"],
  ["The spells at the bottom", "Switch to that element, if its spell is not locked"],
  ["The little house at the bottom", "Recall to the town"],
  ["The potion in the corner", "Drink a health potion from your inventory"],
  ["The bag, the book and the speech bubble", "Open or close your inventory, the quest log and the chat"],
  ["An item", "Tap it to use it or put it on. Hold your finger on it to read what it does and to drop it. Drag it to move it"],
  ["Your health in the corner", "Tap it to see all your stats, and the level and XP of every element in your combat style. Tap it again to close them"],
];

/** Which way something lies, seen from a point: "north-west". */
export function direction(dx: number, dy: number): string {
  const points = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  return points[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
}

/** Where every altar lies, seen from where a player arrives in Frelyord. */
function altarRows(): HelpTable["rows"] {
  const spawn = MAPS.frelyord.markers.find((m) => m.type === "playerSpawn")!;
  const altars = mapAltars(MAPS.frelyord);
  return ELEMENTS.map((element) => {
    const altar = altars.find((a) => a.element === element)!;
    return [elementCell(element), capitalize(direction(altar.x - tileCenter(spawn.tileX), altar.y - tileCenter(spawn.tileY)))];
  });
}

/** What is special about a creature, in a few words. */
export function specials(t: NpcType): string {
  const found: string[] = [];
  if (t.fullAttackOnEach) found.push("Hits everybody at full strength");
  if (t.switchesElement) found.push(`Switches between ${t.switchesElement.elements.join(" and ")} every ${t.switchesElement.everyMs / 1000} s`);
  if (t.burn) found.push(`Burns: ${t.burn.damagePerSecond} per second for ${seconds(t.burn.durationMs)}`);
  if (t.freezeMs) found.push(`Each hit freezes you for ${t.freezeMs / 1000} s`);
  if (t.aggroSlowPercent) found.push(`You walk ${t.aggroSlowPercent}% slower when it chases you`);
  if (t.bloodlust) found.push(`+${t.bloodlust.bonusPercent}% damage when you are below ${t.bloodlust.belowHealthPercent}% health`);
  if (t.lifeStealPercent) found.push(`Heals by ${t.lifeStealPercent}% of its damage`);
  if (t.poison) found.push(`Poison: ${t.poison.damagePerSecond} per second, adds up to ${t.poison.maxStacks} times`);
  if (t.constantRegenPercent) found.push(`Heals ${t.constantRegenPercent}% per second, also in a fight`);
  if (t.herdRange) found.push("Calls others of its kind that are near");
  if (t.spares) found.push(`Leaves you alone while you wear the ${itemName(t.spares)}`);
  return found.join(". ");
}

/** The creatures by where they live. */
export const CREATURE_PLACES: readonly { place: string; text: string; types: readonly NpcType[] }[] = (() => {
  const inMountains = (t: NpcType) => MOUNTAIN_NPCS.includes(t.name);
  const isFar = (t: NpcType) => FAR_NPC_TYPES.some((far) => far.name === t.name);
  return [
    { place: "Near the town", text: "Around the town, and on the near parts of the Driftmoor Coast and Eldergrove.", types: NPC_TYPES.filter((t) => isBabyNpc(t.name)) },
    {
      place: "Frelyord",
      text: "Many also live around the town: Goblins, Crabs, Turtles and Crows on the Driftmoor Coast, Mosquitoes, Wolves and Ents in Eldergrove, Leeches and Toads in the Delta Marsh, creatures of fire in the Fire Lands, and those of the snow in Frostpeak.",
      types: NPC_TYPES.filter((t) => !isBabyNpc(t.name) && !inMountains(t) && !isFar(t)),
    },
    { place: "Stonecrown and Frostpeak", text: "The mountains in the north.", types: NPC_TYPES.filter(inMountains) },
    { place: "The far lands", text: "Strong creatures of the lands around the town. The strongest live alone, at the end of a trail.", types: NPC_TYPES.filter(isFar) },
  ].map((group) => ({ ...group, types: group.types.toSorted((a, b) => npcLevel(a) - npcLevel(b)) }));
})();

function npcLevel(t: NpcType): number {
  return t.stats.level ?? 1;
}

function creatureTable(types: readonly NpcType[]): HelpBlock {
  return {
    table: {
      head: ["Creature", "Element", "Style", "Health", "Attack", "Special"],
      rows: types.map((t) => [
        { icon: { npc: t.name }, text: t.name },
        elementCell(t.element, npcLevel(t)),
        { icon: { style: npcStyle(t) }, text: capitalize(npcStyle(t)) },
        number(t.stats.maxHealth),
        t.hitIntervalMs ? `${t.stats.attack} every ${t.hitIntervalMs / 1000} s` : String(t.stats.attack),
        specials(t),
      ]),
    },
  };
}

/** A chance as a percentage: "1.25%". */
const percent = (chance: number) => `${Number((chance * 100).toFixed(2))}%`;

/** A chance both ways: "4% (1 in 25)". */
const oneIn = (chance: number) => `${percent(chance)} (1 in ${Math.round(1 / chance)})`;

/** Every creature that drops armour, with the element of that armour and how often, the lowest level first. */
function armourDropRows(): HelpTable["rows"] {
  return NPC_TYPES.toSorted((a, b) => npcLevel(a) - npcLevel(b)).map((t) => [
    { icon: { npc: t.name }, text: t.name },
    String(npcLevel(t)),
    { icon: { element: t.element }, text: (t.switchesElement?.elements ?? [t.element]).map(capitalize).join(" or ") },
    percent(npcLevel(t) / ARMOUR_DROP_LEVELS),
  ]);
}

const JOB_PLACES: Record<(typeof JOB_IDS)[number], string> = {
  fishing: "The pier, west of the town",
  woodcutting: "The woodcutter's hut, east of the town",
  mining: "The quarry, north of the town",
  smelting: "The smithy, in the town",
  cooking: "The kitchen, in the town",
  iceSawing: "The frozen lake, north of the town",
  brewing: "The brewery, in the town",
};

export const HELP_TOPICS: readonly WrittenTopic[] = [
  {
    title: "Keys",
    blocks: ["You can choose other keys in the settings, under Keys.", { table: { head: ["Key", "What it does"], rows: KEYS } }],
    touch: { title: "Controls", blocks: ["Hold your phone sideways. Walk with your left thumb and attack with your right one, both at the same time.", { table: { head: ["Where", "What it does"], rows: TOUCH_CONTROLS } }] },
  },
  {
    title: "Your first steps",
    blocks: [
      "You begin in a clearing in the forest on the Driftmoor Coast, with small creatures to train on. Until you beat the Wizard there, you heal three times as fast.",
      "Talk to the Wizard. He explains the combat styles, and lets you go once you defeat him. You fight him alone, and you can try again as often as you like. Step aside when he shoots, and stay away from him when he uses his sword.",
      "Then follow the road to the town, and stay on it: the land around it is dangerous. Until you talked to the Wizard there, you come back in the clearing when you die.",
      "The Wizard in the town explains the elements. From then on you have your spells, recall and his shop.",
      "The list on your screen then sends you to everybody who teaches a job. It is a good way to get to know the town.",
    ],
  },
  {
    title: "Fighting",
    blocks: [
      {
        keys: "Click with the left mouse button to attack in the direction of the mouse. Hold it to go on attacking. Touching a creature does nothing.",
        touch: "Push with your right thumb to attack in that direction, and keep pushing to go on. A tap there attacks the closest creature in reach once. Walking into a creature does nothing.",
      },
      "10 attack is 10 damage per second. Most creatures attack as often as you do; some hit less often, with one big hit.",
      "Several creatures at once each attack you at full strength, so fight them one at a time when you can.",
      "Players can fight the same creature together. Each of you gets XP for your own damage.",
      "A creature starts to chase you when you come near, and gives up when you are far enough away. While you stand still it does not notice you, unless it is already after you. It can walk everywhere you can, but not through the gates of the town.",
      `A dead creature comes back at its own spot: a weak one after ${seconds(MIN_NPC_RESPAWN_MS)}, a stronger one later, up to ${seconds(MAX_NPC_RESPAWN_MS)}. The Dragon always comes back after ${seconds(BOSS_RESPAWN_MS)}.`,
      "A creature that you hurt from a place where it cannot reach you gives up after a few seconds. It gets a blue circle, goes home and cannot be hurt until it is there, with full health. You get no kill for it.",
      "The label above a creature has the color of its element, with its level.",
    ],
  },
  {
    title: "Elements",
    blocks: [
      "You have one active element. It decides how hard you hit which creature, and how hard it hits you. The same rules count for both.",
      { table: { head: ["Element", "+50% against", "+25% against", "Gets +50% from"], rows: ELEMENTS.map((e) => {
        const m = elementMatchups(e);
        return [elementCell(e), names(m.strongAgainst.plus50), names(m.strongAgainst.plus25), names(m.weakAgainst.plus50)];
      }) } },
      "The spells at the bottom of the screen show this for the element you have now: green is good for you, red is bad.",
      "More damage is also more XP, so it pays to pick the right element.",
    ],
  },
  {
    title: "Combat styles",
    blocks: [
      {
        keys: "You fight in one of three combat styles: melee, ranged or magic. Switch with {melee}, {ranged} and {magic}, or click the sword, bow or staff left of the spells.",
        touch: "You fight in one of three combat styles: melee, ranged or magic. Switch with the sword, the bow and the staff left of the spells.",
      },
      `Melee: you swing your sword, once every ${seconds(MELEE_INTERVAL_MS)}. It hits every creature in a small fan in front of you (${MELEE_RANGE} far): one with your full attack, two with ${SWING_PERCENTS[1]}% each, three with ${SWING_PERCENTS[2]}% and four or more with ${SWING_PERCENTS[3]}%. Swinging does not slow you down.`,
      { keys: "Ranged and magic: hold the left mouse button to shoot towards the mouse.", touch: "Ranged and magic: keep pushing with your right thumb to shoot in that direction." },
      `Ranged shoots small, quick projectiles (${PROJECTILES.ranged.range} far), magic large, slow ones (${PROJECTILES.magic.range} far). Each style does the same damage per second to one creature; a projectile hits the first creature in its way, in the element you have when you shoot it. While you shoot you walk ${SHOOTING_SLOW_PERCENT}% slower.`,
      `Melee does +${Math.round((STYLE_BONUS - 1) * 100)}% damage to ranged, ranged to magic, and magic to melee. This comes on top of the elements. Every creature fights in a style too: those of ranged and magic shoot at you from a distance.`,
      "A creature you hurt comes after you.",
    ],
  },
  {
    title: "Levels and XP",
    blocks: [
      `Every element has its own XP and level in each combat style (melee, ranged and magic), from 1 to ${MAX_LEVEL}: ${START_TOTAL_LEVEL} levels in all. Each point of damage you deal is 1 XP for your active element in your active combat style. Jobs give XP too.`,
      `Attack: ${PLAYER_BASE_ATTACK} + ${ACTIVE_STYLE_WEIGHT * 100}% of the level of your active element in your active combat style + ${OTHER_STYLE_WEIGHT * 100}% of each of its two other styles. A new player has ${playerAttack(1)}.`,
      `Health: ${PLAYER_BASE_HEALTH} + ${PLAYER_HEALTH_PER_LEVEL} for every ${HEALTH_LEVELS_PER_STEP} levels of all ${START_TOTAL_LEVEL} together. A new player has ${playerMaxHealth(START_TOTAL_LEVEL)}.`,
      `Look for different creatures: every time you defeat the same one again you get ${REPEAT_XP_STEP_PERCENT}% less XP from it, and that much less chance of armour and other loot, down to nothing. After ${REPEAT_XP_MS / 60_000} minutes without it you get everything again, or at once with a kill that counts for your bounty. Bosses and most baby creatures always give full XP and loot.`,
      "So one high element hits hard, but you need them all for a lot of health. And the creatures you meet have different elements.",
      "The level of an element is the best of its three combat styles. When this help speaks of an average level, it is the average of your seven elements.",
      {
        keys: "Levels get slower and slower: each one takes about 10% more XP than the one before. Hold {inspect} to see those of your combat style. The skills in your inventory show them all.",
        touch: "Levels get slower and slower: each one takes about 10% more XP than the one before. Tap your health in the corner to see those of your combat style. The skills in your inventory show them all.",
      },
    ],
  },
  {
    title: "Health and dying",
    blocks: [
      `After ${seconds(REGEN_DELAY_MS)} without damage you get ${DEFAULT_REGEN_PERCENT}% of your health back per second, also while you walk.`,
      `A health potion gives ${POTION_HEAL_PERCENT}% right away, also in a fight. You can drink one every ${seconds(POTION_COOLDOWN_MS)}.`,
      "When you die you lose nothing: you keep your levels, spells, items and coins. You start again in the town with full health.",
    ],
  },
  {
    title: "Spells and altars",
    blocks: [
      "Each of the seven spells at the bottom of the screen switches you to its element. They start locked. The element you began with stays active until you switch.",
      `Near a Wizard you can use all of them. Walk away, and they lock again, but you keep the element you chose last. So before you leave, pick the one you need.`,
      "To unlock a spell for good, stand still against the altar of its element until its lock bursts, without taking damage: walking or a hit stops it. All seven altars are in Frelyord. This is how they lie, seen from where you arrive:",
      { table: { head: ["Altar", "Direction"], rows: altarRows() } },
      "Each altar lies deep inside its own land, and the way there is hard. Go with a higher level or with health potions. A Giant guards the way to the earth altar: he leaves alone whoever wears his lost ring.",
    ],
  },
  {
    title: "The Wizard and travelling",
    blocks: [
      "There is a Wizard in the middle of the town, and one in Frelyord. Press {action} near one to open his shop:",
      {
        table: {
          head: ["Article", "Coins", "What it does"],
          rows: [
            [{ icon: { item: "healthPotion" }, text: "Health potion" }, number(potionPrice), shopArticle("healthPotion")!.description],
            [{ icon: { item: "teleportScroll" }, text: "Teleport scroll" }, number(scrollPrice), shopArticle("teleportScroll")!.description],
            [{ icon: { item: "driftmoorShell" }, text: "Driftmoor Shell" }, number(shopArticle("driftmoorShell")!.price), shopArticle("driftmoorShell")!.description],
          ],
        },
      },
      "Click the scroll in your inventory once, and you can teleport for good: press {teleport} near a Wizard to travel between the town and Frelyord, for free.",
      { keys: "Recall: press {recall}, wherever you are.", touch: "Recall: tap the little house at the bottom of the screen, wherever you are." },
      `Stand still for ${seconds(RECALL_MS)}, and you are back in the town. Walking or damage stops it. It costs nothing. Only during a fight in the arena you cannot leave that way.`,
    ],
  },
  {
    title: "Jobs",
    blocks: [
      "Every element has a job in or around the town: a short game of skill. You only need that element active, whatever your level is. At a low level a job gives more XP per second than fighting.",
      {
        table: {
          head: ["Job", "Element", "XP", "Coins", "Where"],
          rows: JOB_IDS.map((id) => {
            const job = JOBS[id];
            return [{ icon: { item: JOB_ITEMS[id].item }, text: job.name }, elementCell(job.element), String(job.xp), String(job.coins), JOB_PLACES[id]];
          }),
        },
      },
      "Each success gives the XP right away, and an item. Hand in the items for coins next to the one who runs the job.",
      "For smelting, cooking and brewing you first take raw material, with {action}. It is free, and it fills every empty slot. If you fail, it is lost. Only meat that you take off the fire too early you keep.",
      { heading: "How each job works" },
      { table: { head: ["Who", "How"], rows: JOB_IDS.map((id) => [JOB_NPCS[id].name, JOB_NPCS[id].speech]) } },
    ],
  },
  {
    title: "Inventory and coins",
    blocks: [
      `You can carry ${INVENTORY_SLOTS} items, one per slot. Coins do not take a slot.`,
      "You get coins for the items of the jobs, for bounties and for armour that you sell. Creatures do not drop coins.",
      `The Captain in the barracks, in the north-west of the town, pays you for hunting: choose an easy, normal or hard bounty, and he asks you to defeat ${BOUNTY_KILLS} different creatures of one kind. Each one counts only once. Of rare creatures you defeat ${BOUNTY_RARE_KILLS}, and the same one may count again. Every one that counts gives extra XP, and after it every creature gives you full XP again. The stronger they are, the more coins, and a hard bounty pays double. With some luck you get a talisman too. How far you are stands below your health and under Bounties in the menu. Is it too hard? Then swap it for an easier one. An easy bounty cannot be swapped.`,
      {
        keys: "Click an item to use it, or drag it to another slot. Shift + click drops it, and then it is gone for good. The Wizard sells a new teleport scroll or Driftmoor Shell when you lost yours.",
        touch: "Tap an item to use it, or drag it to another slot. Hold your finger on it to read what it does and to drop it, and then it is gone for good. The Wizard sells a new teleport scroll or Driftmoor Shell when you lost yours.",
      },
      "The buttons next to your items switch to what you wear and to the level of every element. Click an amulet or a ring in your inventory to put it on, and click it in your equipment to take it off. It only works while you wear it, and then it takes no slot.",
    ],
  },
  {
    title: "The bank and the General Store",
    blocks: [
      "Both are houses in the town. Go in through the door with {action}, and talk to the one behind the counter.",
      { heading: "The bank" },
      `An account costs ${number(BANK_OPEN_COST)} coins, once. It gives you ${BANK_SLOTS_STEP} slots. Items of the same kind share one slot, however many you have.`,
      `You can buy ${BANK_SLOTS_STEP} more slots at a time, up to ${BANK_MAX_SLOTS}. The first time costs ${number(BANK_FIRST_UPGRADE_COST)} coins, and every next time twice as much.`,
      "What is in the bank is safe, but it does nothing there: only what you wear helps you.",
      { heading: "The General Store" },
      `The Shopkeeper buys elemental armour: ${ARMOUR_SELL_PRICE} coins for each piece, whatever its element. For fused armour you get that for every piece that is in it. The Shopkeeper does not buy talismans or boss items.`,
    ],
  },
  {
    title: "Equipment",
    blocks: [
      "Click a piece of equipment in your inventory to put it on. It only works while you wear it, and you need no level for it. When several players fought a creature, a drop goes to a random one of them.",
      { heading: "Talismans" },
      "You wear a talisman as an amulet, so only one at a time.",
      { table: { head: ["Talisman", "Effect"], rows: TALISMAN_ITEMS.map((item) => [{ icon: { item }, text: ITEMS[item].name }, `+${TALISMAN_PERCENT}% ${TALISMANS[item]} damage`]) } },
      "You can get one when you finish a bounty: the Captain in the barracks gives it to you along with the coins. The harder the bounty, the better the chance. Which talisman it is, is random.",
      { table: { head: ["Bounty", "Chance of a talisman"], rows: BOUNTY_DIFFICULTIES.map((d) => [capitalize(d), oneIn(BOUNTY_RULES[d].talismanChance)]) } },
      { heading: "Boss items" },
      "Some bosses leave a special item, with some luck. A weapon only helps in its own combat style. In the arena they do nothing with balanced levels. The last five in the table come from the skeletons of the Bone Pit.",
      { table: { head: ["Item", "Boss", "Drop rate", "Effect"], rows: Object.entries(BOSS_DROPS).map(([boss, { item, chance }]) => [{ icon: { item }, text: ITEMS[item].name }, boss, oneIn(chance), capitalize(BOSS_ITEM_EFFECTS[item])]) } },
      { heading: "Elemental armour" },
      `Each piece you wear gives 1 armour against opponents of its element. You can mix the elements. More armour means less damage: ${[5, 25, 50, 100].map((n) => `${n} armour takes off ${armourPercentText(n)}`).join(", ")}. Your equipment shows how much you have.`,
      { heading: "The forge" },
      `At the anvil in the smithy, in the town, you make pieces of the same kind into one, like boots with boots. The new item keeps the armour of all of them, and you can fuse it again. Every next point of armour costs more pieces. Up to ${BEST_ELEMENTS} elements in one item works best: with more, every piece counts for much less. Choose an item at the forge to see how many pieces of each element are in it. You see what you get before you fuse. The pieces are gone after it.`,
      {
        table: {
          head: ["Element", ...ARMOUR_PIECES.map(({ piece }) => piece)],
          rows: ELEMENTS.map((e) => [elementCell(e), ...ARMOUR_PIECES.map(({ piece }) => ({ icon: { item: armourItem(e, piece) }, text: "" }))]),
        },
      },
      { heading: "Armour drop rates" },
      `A creature drops armour of its own element. The higher its level, the more often: ${percent(1 / ARMOUR_DROP_LEVELS)} for each level. Which of the ${ARMOUR_PIECES.length} pieces it is, is random, so one certain piece is ${ARMOUR_PIECES.length} times as rare. The Dragon drops armour of the element it has when it dies. If you defeat the same creature again and again, the chance gets as much smaller as the XP (see Levels and XP).`,
      { table: { head: ["Creature", "Level", "Armour", "Drop rate"], rows: armourDropRows() } },
    ],
  },
  {
    title: "The world",
    blocks: [
      "There are two lands. You begin in the land of the town. With a teleport scroll you can go to Frelyord.",
      "A few creatures are much stronger than the land they live in. They live alone, often at the end of a trail.",
      {
        table: {
          head: ["Place", "Average level", "What is there"],
          rows: [
            ["The town", "Any", "Safe inside the wall. The Wizard, the bank, the General Store, the barracks with the arena, the smithy, the kitchen and the brewery. Outside the wall live small creatures"],
            ["Driftmoor Coast", "1 to 30", "East and south-east of the town. Beaches, a moor, a mill and a fishing village. On the road you are safe"],
            ["Eldergrove", "1 to 65", "South and west of the town. A great forest around a river. Weak creatures near the town, strong ones deep in the west"],
            ["Rocky Shore", "25 to 60", "South of the Driftmoor Coast. Rocks around the way in for ships"],
            ["Delta Marsh", "25 to 60", "Where the river meets the sea. A marsh full of leeches, toads and crocodiles"],
            ["The Great Plain", "30 to 60", "Far in the west. Quiet, open grass"],
            ["Stonecrown", "40 to 70", "North-west of the town. Slopes of loose stones and meadows between the mountains, and a mountain pass with a closed city gate"],
            ["Frostpeak", "40 to 80", "North of the town. Snow, a glacier, a frozen lake and an old fortress"],
            ["Fire Lands", "40 to 80", "In the north-west. Dark land with rivers of lava and small volcanoes, and the nest of the Dragon"],
            ["Lava Lands", "50 to 95", "In the middle of the Fire Lands. Great volcanoes, rivers of lava, and fire that shoots at you"],
            ["Frelyord", "30 to 60", "The other land, with the seven altars. Each lies deep inside a land of its own: a maze of forest, a swamp, burning fields, volcanoes that fire, canyons with a Giant, snowy passes and islands. The closer to an altar, the stronger the creatures"],
          ],
        },
      },
    ],
  },
  {
    title: "Creatures",
    blocks: [
      "Attack is per second, unless it says otherwise. With each element stands the level.",
      ...CREATURE_PLACES.flatMap(({ place, text, types }) => [{ heading: place }, text, creatureTable(types)]),
      `The Dragon is too strong for one player. Come with four or more, and switch along with it: ${elementMatchups("fire").weakAgainst.plus50[0]} against fire, ${elementMatchups("lava").weakAgainst.plus50[0]} against lava.`,
    ],
  },
  {
    title: "The Eldergrove Ancient",
    blocks: [
      `The great tree in the middle of Eldergrove sleeps as long as three Ancient Ents live, each somewhere in the forest. Defeat all three, and ${seconds(ANCIENT_WAKE_MS)} later it wakes up. Come with a group: it is the strongest creature there is.`,
      `In its middle glows an element, that changes every ${seconds(ANCIENT_ELEMENT_MS)}. Only the element with +50% against that one hurts it, and only from inside the open place.`,
      "First it walks around: use ranged, and stay out of the ring where the ground shakes. Then break its five branches with magic. At last it burns and stands still: step aside for its fire, and strike its blinking red spot in melee: your swing has to touch it.",
      "When nobody is left in the open place it heals, and the fight starts from the beginning.",
      "A few minutes after it is defeated it sleeps again, and three new Ancient Ents live in the forest.",
    ],
  },
  {
    title: "Bosses to fight alone",
    blocks: [
      "Some bosses you fight alone, each in an arena of its own where nobody can help you. You can try as often as you like.",
      {
        table: {
          head: ["Boss", "Level", "Where"],
          rows: [
            ["The Tide Hermit", "50", "The upside-down boat at the whale bones, on the Driftmoor Coast. Hold {action} there"],
            ["The Wrong Skeleton", "Three times that of its bones", "The Bone Pit, in a corner of the quarry. Press {action} there"],
            ["The Living Wire", "90", "The iron rod near Thunder Peak, in Stonecrown. Hold {action} there"],
            ["The Stopped Hour", "100", "The dark ice cave under the glacier, in Frostpeak. Hold {action} there"],
          ],
        },
      },
      `You build The Wrong Skeleton yourself, out of four bones that creatures sometimes leave. With the right ones it becomes one of five: ${SKELETON_NAMES.join(", ")}. Each leaves an item of its own. Which bones fit together is for you to find out.`,
      "The top of the screen shows what the boss is weak to now. That changes during the fight, so switch your element and combat style along with it. What turns red on the ground is about to be hit.",
      "Every few seconds something small flies after you that is hard to dodge. It does little damage, but it keeps you from healing by yourself. So bring health potions.",
      "After you win you are back where you began. When you die you start again in the town, as always.",
    ],
  },
  {
    title: "Dangers of the land",
    blocks: [
      `Super hot floor, the red ground near a volcano, takes ${SUPER_HOT_FLOOR_DAMAGE_PERCENT}% of your health per second.`,
      `Fire spitters, the yellow balls in the lava, shoot in all directions. Each bullet that hits you does ${BULLET_DAMAGE} damage.`,
      `In snow you walk ${SNOW_SLOW_PERCENT}% slower, and in the bog of the Driftmoor Coast and the Delta Marsh ${BOG_SLOW_PERCENT}%. Mud by the sea slows you ${MUD_SLOW_PERCENT}%. Slows of creatures come on top of that.`,
    ],
  },
  {
    title: "Quests",
    blocks: [
      "A quest is a story. The quest log ({questLog}) keeps what you saw and heard, but not what it means or what to do next: that is up to you. Read what people say, and look around.",
      {
        keys: "Press {action} at a person or a place of the quest. Choose an answer with the mouse or its number. If you walk away you can simply begin the talk again.",
        touch: "Tap the round button at a person or a place of the quest, and then an answer. If you walk away you can simply begin the talk again.",
      },
      "The story is your own. How far you are decides who and what you see: somebody who talks to you may be nowhere to be seen for a friend.",
      "Forty Paces begins on the cape of the Driftmoor Coast, after a storm. Follow the south road out of the town. Come with an average level of 35 or more: nobody can help you in the last fight.",
    ],
  },
  {
    title: "The dev board",
    blocks: [
      "On the square of the town, west of the fountain. Press {action} to read it. There you vote on what comes into the game and what should change, and talk about it.",
      "Under Dev the developers post, under Community everybody with an account does. Click a post to read all of it and its comments.",
      "Under Implemented is what came into the game, and when. You cannot vote on it any more, but you can comment.",
      "Your vote counts for your total level, also the votes you gave before you levelled up. Click the same arrow again to take your vote back.",
      "A guest can only read. Save your progress first to vote and write.",
    ],
  },
  {
    title: "The news board",
    blocks: [
      "On the square of the town, east of the fountain, across from the dev board. Press {action} to read it.",
      "Under Announcements the developers tell what is going on. Under Patch notes is what changed with every update of the game.",
      "Click a post to read all of it. Everybody with an account can comment under it.",
    ],
  },
  {
    title: "Boss boards",
    blocks: [
      "Close to every boss stands a small board with a skull. Press {action} to read what players think of that boss.",
      "Everybody with an account can post feedback there, vote it up or down and comment on it, just like on the dev board. Each board is only about its own boss.",
    ],
  },
  {
    title: "Other players",
    blocks: [
      `Players walk through each other and cannot fight each other, except in the arena: through the back door of the barracks, in the north-west of the town. Dying there costs nothing. The board next to that door sets what is fought there: a free for all, a duel between two players (for coins, if you like) or a ranked match for arena rating, with your own levels or with balanced levels, the same for everybody. It also shows the match history. In the arena a sword reaches ${ARENA_SWING_FACTOR} times as far, and nobody heals: no health potions and no regeneration. You can fight the same creature together.`,
      `Trade items and coins with {trade}: it asks the nearest player, who also presses {trade}. Click items in your inventory to offer them. Nothing changes hands until both of you accept, and every change of an offer takes back both accepts. Look well before you accept: it cannot be undone. Some items cannot be traded, such as those of a quest and the teleport scroll.`,
      {
        keys: "Click on a player to trade with that one, or to see its progression board. You can see the board of everybody: use the button with the medal next to a name in the friends window or on the leaderboard.",
        touch: "Tap on a player to trade with that one, or to see its progression board. You can see the board of everybody: use the button with the medal next to a name in the friends window or on the leaderboard.",
      },
      `Chat with {chat}: everybody in the game can read it, in both lands. A message has at most ${CHAT_MAX_LENGTH} characters, and you can send one every ${CHAT_INTERVAL_MS === 1000 ? "second" : seconds(CHAT_INTERVAL_MS)}.`,
      {
        keys: `Turn the mouse wheel over the chat to read back the last ${CHAT_HISTORY} lines. Select its text with the mouse to copy it. Click the bar of the chat to collapse or expand it.`,
        touch: `Slide your finger over the chat to read back the last ${CHAT_HISTORY} lines.`,
      },
    ],
  },
  {
    title: "Friends",
    blocks: [
      `Open the friends window in the menu and type the exact name of a player to ask them. Under All you see who is playing now, with a button to ask. You can have ${MAX_FRIENDS} friends.`,
      "Click a friend to send a message. You can also write to a friend who is not playing: it is there when your friend comes back.",
      "On the map you see where your friends are.",
    ],
  },
  {
    title: "Map, leaderboard and progression",
    blocks: [
      "You find these in the menu, the button with three lines in the top right corner.",
      { heading: "The map" },
      "A red pin shows where you are. The map of Frelyord starts empty: it shows only the land you explored. A gold mark shows where a quest begins.",
      { heading: "The leaderboard" },
      "It has rankings for your total level, the XP of every element, bosses, bounties, jobs and more. Below each one you see your own place.",
      { heading: "The progression board" },
      "It shows everything there is to do in the game, and how far you are. Click a goal to read what to do for it. It gives no rewards. You can turn off the popups for reached goals in the settings, under Game. Some goals are a secret until you find them.",
      { heading: "The bounties window" },
      "It shows your bounty, how far you are, where those creatures live and what you get for it.",
    ],
  },
  {
    title: "Saving and accounts",
    blocks: [
      `The game saves by itself, every ${seconds(SAVE_INTERVAL_MS)} and when you leave. You go on where you were.`,
      `An account has a name of at most ${MAX_NAME_LENGTH} characters and a PIN of ${MIN_PIN_LENGTH} to ${MAX_PIN_LENGTH} characters, and works on any computer. A PIN that you forgot cannot be recovered.`,
      `A guest can only go on in the same browser, and is removed after ${GUEST_KEEP_MS / 86_400_000} days without playing. Choose a name and a PIN in the settings to keep the character. The game also asks this after ${GUEST_PROMPT_MS / 60_000} minutes.`,
      "In the settings you can also change your name and your PIN.",
    ],
  },
];

/** A topic as it is for how the player plays now, with keys or on a touch screen. */
export function helpTopic(index: number): HelpTopic {
  const { title, blocks, touch } = HELP_TOPICS[index];
  if (touchMode.on && touch) return touch;
  return { title, blocks: blocks.map((b) => (typeof b === "object" && "keys" in b ? (touchMode.on ? b.touch : b.keys) : b)) };
}

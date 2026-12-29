import { TILE_SIZE, bountyKind, parseBoneBank, type BoneBank, parseArenaRecord, type ArenaRecord, parseBounty, type Bounty, COMBAT_STYLES, isCombatStyle, meleeOnly, parseCounts, parseFeats, type Feats, parseTutorial, type TutorialState, type CombatStyle, type Counts, type StyleXp } from "@prymoris/shared";
import { parseItemCooldowns, type ItemCooldowns } from "./bossItems";
import { belongsInStep } from "./fortyPacesState";
import { parseQuests, type QuestStates } from "./quests";
import { ELEMENTS, STARTER_MAP, isElement, isMapId, parseBank, parseCoins, parseEquipment, parseInventory, type Bank, type Element, type Equipment, type Inventory, type ItemType, type MapId, type PerElement } from "@prymoris/shared";

/** What is saved of a character (see Characters and saving in docs/DESIGN.md). */
export interface SavedProgress {
  /** The XP of every element in every combat style. */
  styleXp: StyleXp;
  /** The combat style it fights in (nothing: melee). */
  style?: CombatStyle;
  /** The elemental spells unlocked at altars (not the ones only available near the Wizard). */
  unlockedSpells: Element[];
  /** The active element. */
  element: Element;
  /** The map the character is on. */
  mapId: MapId;
  /** Where the character was on that map; null: start on its player spawn (e.g. after dying). */
  position: { x: number; y: number } | null;
  /** Current health; null: start with full health (e.g. after dying). */
  health: number | null;
  /** The coins in the coin pouch. */
  coins: number;
  inventory: Inventory;
  /** Teleporting at a Wizard is unlocked (with a teleport scroll). */
  teleportUnlocked: boolean;
  /** The teleport scroll was bought (it can be bought only once). */
  scrollBought: boolean;
  /** How far it is in its quests (nothing: no quests yet). */
  quests?: QuestStates;
  /** What it wears (nothing: nothing). */
  equipment?: Equipment;
  /** The slots of its bank account (nothing: no account). */
  bank?: Bank;
  /** What is counted for the rankings (nothing: nothing yet). */
  counts?: Counts;
  /** What is kept for the progression board (nothing: nothing yet). */
  feats?: Feats;
  /** The element of its pet (nothing: no pet). */
  pet?: Element;
  /** What it explored of Frelyord, as exploredToText makes it (nothing: nothing yet). */
  explored?: string;
  /** How far it is in the tutorial tasks (nothing: no NPC found yet). */
  tutorial?: TutorialState;
  /** The bounty it has from the Captain (nothing: none). */
  bounty?: Bounty;
  /** The kind of NPC of the last bounty it was paid for (nothing: none yet): the next one is another. */
  lastBounty?: string;
  /** Its bones, in the bone bank at the Bone Pit (nothing: none). */
  bones?: BoneBank;
  /** The time until its boss items work again (nothing: they do). */
  itemCooldowns?: ItemCooldowns;
  /** Its ranked matches in the arena (nothing: none yet). */
  arena?: ArenaRecord;
}

/**
 * Version of the layout of the starter town, saved with every character. Layout 2 (the town map
 * grew west and north) moved everything in the old town by TOWN_LAYOUT_2_SHIFT units; layout 3
 * (110 tiles more to the west) by TOWN_LAYOUT_3_SHIFT; layout 4 (490 tiles more to the west, for
 * Eldergrove) by TOWN_LAYOUT_4_SHIFT; layout 5 (400 tiles more to the north, for Stonecrown) by
 * TOWN_LAYOUT_5_SHIFT. Layout 6 (the map twice as wide) moved the town, its quarry, its frozen lake and its woodcutter
 * each their own way: see toLayout6.
 */
export const TOWN_LAYOUT = 6;
export const TOWN_LAYOUT_2_SHIFT = { x: 600, y: 1500 };
export const TOWN_LAYOUT_3_SHIFT = { x: 1100, y: 0 };
export const TOWN_LAYOUT_4_SHIFT = { x: 4900, y: 0 };
export const TOWN_LAYOUT_5_SHIFT = { x: 0, y: 4000 };
/** The layouts that moved the town, with how far. Layout 1 was saved without a number. */
const TOWN_LAYOUT_SHIFTS = [
  { layout: 2, shift: TOWN_LAYOUT_2_SHIFT },
  { layout: 3, shift: TOWN_LAYOUT_3_SHIFT },
  { layout: 4, shift: TOWN_LAYOUT_4_SHIFT },
  { layout: 5, shift: TOWN_LAYOUT_5_SHIFT },
];

/** What went its own way in layout 6: where it was (tiles: from the left and top to the right and bottom), and how far it moved. */
const LAYOUT_6_PARTS = [
  { left: 670, top: 565, right: 880, bottom: 790, x: 682, y: -74 }, // the town
  { left: 655, top: 420, right: 742, bottom: 492, x: 732, y: -33 }, // the quarry
  { left: 795, top: 400, right: 836, bottom: 446, x: 752, y: 14 }, // the frozen lake
  { left: 500, top: 650, right: 622, bottom: 782, x: 1062, y: 0 }, // the woodcutter
];

/** A place in layout 5 (units) in layout 6. All the other land is 980 tiles further east; where it changed the player may not be able to stand (see canStandAt). */
export function toLayout6({ x, y }: { x: number; y: number }): { x: number; y: number } {
  const [tileX, tileY] = [x / TILE_SIZE, y / TILE_SIZE];
  const part = LAYOUT_6_PARTS.find((p) => tileX >= p.left && tileX < p.right && tileY >= p.top && tileY < p.bottom) ?? { x: 980, y: 0 };
  return { x: x + part.x * TILE_SIZE, y: y + part.y * TILE_SIZE };
}

/** Saved progress as JSON, with the layout of the starter town it was saved in. */
export function serializeProgress(progress: SavedProgress): string {
  return JSON.stringify({ ...progress, townLayout: TOWN_LAYOUT });
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * For JSON.parse: air was called steam before. Gives everything saved with that name its new one: the XP, the spells, the
 * active element, the pet, and the armour ("steamGloves").
 */
function steamToAir(_key: string, value: unknown): unknown {
  if (typeof value === "string") return value.replace(/^steam(?=$|[A-Z])/, "air");
  if (typeof value === "object" && value !== null && "steam" in value) {
    const { steam, ...others } = value;
    return { air: steam, ...others };
  }
  return value;
}

/**
 * Reads saved progress from JSON. Defensive: a field that is missing or invalid gets its
 * value for a fresh start (0 XP, no spells, the player spawn, full health, no coins, an empty
 * inventory); a missing or
 * invalid active element becomes `fallbackElement`. Without a map, a saved position is on the
 * world map (saved before there were two maps); no position at all means the starter town. A
 * position in the starter town saved before TOWN_LAYOUT is moved to the same spot in the new town.
 */
export function parseProgress(json: string, fallbackElement: Element): SavedProgress {
  let raw: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(json, steamToAir);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) raw = parsed as Record<string, unknown>;
  } catch {
    // corrupt: start fresh
  }

  const perElementXp = (value: unknown): PerElement => {
    const xp = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
    return Object.fromEntries(ELEMENTS.map((e) => [e, isFiniteNumber(xp[e]) && xp[e] > 0 ? xp[e] : 0])) as PerElement;
  };
  // Saved before there were combat styles: all its XP was melee.
  const savedStyles = (typeof raw.styleXp === "object" && raw.styleXp !== null ? raw.styleXp : null) as Record<string, unknown> | null;
  const styleXp = (
    savedStyles
      ? Object.fromEntries(COMBAT_STYLES.map((s) => [s, perElementXp(savedStyles[s])]))
      : meleeOnly(perElementXp(raw.elementXp))
  ) as StyleXp;

  const unlockedSpells = Array.isArray(raw.unlockedSpells)
    ? ELEMENTS.filter((e) => (raw.unlockedSpells as unknown[]).includes(e))
    : [];

  const pos = raw.position as Record<string, unknown> | null | undefined;
  const position = pos && isFiniteNumber(pos.x) && isFiniteNumber(pos.y) ? { x: pos.x, y: pos.y } : null;
  // "world" is the old name of Frelyord.
  const savedMap = raw.mapId === "world" ? "frelyord" : raw.mapId;
  const mapId = isMapId(savedMap) ? savedMap : position ? "frelyord" : STARTER_MAP;
  // Saved in the starter town before it grew: the same spot in the bigger town.
  if (position && mapId === "town") {
    const savedLayout = isFiniteNumber(raw.townLayout) ? raw.townLayout : 1;
    for (const { layout, shift } of TOWN_LAYOUT_SHIFTS) {
      if (savedLayout >= layout) continue;
      position.x += shift.x;
      position.y += shift.y;
    }
    if (savedLayout < 6) Object.assign(position, toLayout6(position));
  }

  const quests = parseQuests(raw.quests);
  // The letters and the crate of Forty Paces only exist while the player brings them somewhere.
  const stillExists = (item: ItemType | null) => (item && belongsInStep(item, quests?.fortyPaces) ? item : null);
  const bank = parseBank(raw.bank)?.map((stack) => (stack && stillExists(stack.item) ? stack : null));
  const inventory = parseInventory(raw.inventory).map(stillExists);
  const equipment = parseEquipment(raw.equipment);
  const counts = parseCounts(raw.counts);
  const feats = parseFeats(raw.feats);
  const tutorial = parseTutorial(raw.tutorial);
  const bounty = parseBounty(raw.bounty);
  const bones = parseBoneBank(raw.bones);
  const itemCooldowns = parseItemCooldowns(raw.itemCooldowns);
  const arena = parseArenaRecord(raw.arena);
  return {
    ...(Object.keys(equipment).length > 0 ? { equipment } : {}),
    ...(quests ? { quests } : {}),
    ...(bank ? { bank } : {}),
    ...(isElement(raw.pet) ? { pet: raw.pet } : {}),
    ...(typeof raw.explored === "string" && /^[0-9a-f]+$/.test(raw.explored) ? { explored: raw.explored } : {}),
    ...(Object.keys(counts).length > 0 ? { counts } : {}),
    ...(Object.keys(feats).length > 0 ? { feats } : {}),
    ...(Object.keys(tutorial).length > 0 ? { tutorial } : {}),
    ...(bounty ? { bounty } : {}),
    ...(typeof raw.lastBounty === "string" && bountyKind(raw.lastBounty) ? { lastBounty: raw.lastBounty } : {}),
    ...(Object.keys(bones).length > 0 ? { bones } : {}),
    ...(itemCooldowns ? { itemCooldowns } : {}),
    ...(arena ? { arena } : {}),
    styleXp,
    ...(isCombatStyle(raw.style) && raw.style !== "melee" ? { style: raw.style } : {}),
    unlockedSpells,
    element: isElement(raw.element) ? raw.element : fallbackElement,
    mapId,
    position,
    health: isFiniteNumber(raw.health) && raw.health > 0 ? raw.health : null,
    coins: parseCoins(raw.coins),
    inventory,
    // Saved before teleporting had to be unlocked: unlocked for free in Frelyord, so nobody is stuck there.
    teleportUnlocked: typeof raw.teleportUnlocked === "boolean" ? raw.teleportUnlocked : mapId === "frelyord",
    scrollBought: raw.scrollBought === true,
  };
}

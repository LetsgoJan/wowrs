import { isElement, type Element } from "./elements";
import type { JoinError } from "./characters";
import type { BulletHit, BulletShot } from "./bullets";
import type { MeleeSwing } from "./melee";
import type { ProjectileEnd, ProjectileShot } from "./projectiles";
import type { PerElement, Stats } from "./stats";
import { isCombatStyle, type CombatStyle, type StyleXp } from "./combatStyles";
import { MAP_IDS, type MapId } from "./maps";
import type { Bounty } from "./bounties";
import { isEquipmentSlot, type EquipmentSlot } from "./equipment";
import { isFused, type FusedItem } from "./fusion";
import { INVENTORY_SLOTS, type PlayerPossessions } from "./inventory";
import { SHOP_ARTICLES } from "./shop";
import { JOB_IDS, type JobId, type JobView, type WorkChange } from "./jobs";
import type { ChatLine } from "./chat";
import type { BallChange } from "./stateDelta";
import { parseAdminRequest, type AdminReply, type AdminRequest } from "./admin";
import { parseBoardRequest, type BoardReply, type BoardRequest } from "./board";
import { isName, parseFriendRequest, type FriendReply, type FriendRequest } from "./friends";
import { BANK_MAX_SLOTS } from "./bank";
import type { TradeView } from "./trade";
import type { LeaderboardRow } from "./leaderboard";
import { TOTAL_LEVEL, isRankingId } from "./rankings";
import type { MapPlayersReply } from "./mapPlayers";
import { parseArenaSettings, type ArenaInfo, type ArenaSettings } from "./arenaMatches";
import { MAX_DIALOG_OPTIONS, type DialogView, type QuestView } from "./quests";
import type { DoneGoal, ProgressionFacts } from "./progression";
import type { PrivateBattle } from "./startingZone";
import { SKELETON_BONES, isBoneKind, type Bone, type BoneBank } from "./solo/bones";
import type { BossScene } from "./solo/scene";
import { isCrewJob, type CrewJobId } from "./crew/jobs";
import { HAMMER_LANES } from "./crew/rules";
import type { CrewScene } from "./crew/scene";
import type { TutorialState } from "./tutorial";

/** State of the movement keys. */
export interface MoveInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export const NO_INPUT: MoveInput = { up: false, down: false, left: false, right: false };

/** At most this many movement steps go in one "steps" message (a second of steps). */
export const MAX_STEPS_PER_MESSAGE = 60;

/** The keys of a step as one number: up 1, down 2, left 4, right 8 (short to send). */
export function encodeKeys(input: MoveInput): number {
  return (input.up ? 1 : 0) | (input.down ? 2 : 0) | (input.left ? 4 : 0) | (input.right ? 8 : 0);
}

/** The keys of a step from encodeKeys. */
export function decodeKeys(keys: number): MoveInput {
  return { up: (keys & 1) !== 0, down: (keys & 2) !== 0, left: (keys & 4) !== 0, right: (keys & 8) !== 0 };
}

/** What the client sees of each ball. */
export interface BallState extends Stats {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Radius of the ball: BALL_RADIUS for players, per type for NPCs. */
  radius: number;
  /** Active element. */
  element: Element;
  /** Combat style: chosen by a player, fixed per kind of NPC. */
  style: CombatStyle;
  /** Only for players: the XP of every element in every combat style. elementXp is then its three styles together. */
  styleXp?: StyleXp;
  isNpc: boolean;
  /** Current health. */
  health: number;
  /** Level per element (computed by the server); for players the highest of its three combat styles. */
  elementLevels: PerElement;
  /** Sum of all levels (computed by the server); for players of all 21. */
  totalLevel: number;
  /** Is this ball frozen (hit by a Yeti: it cannot move or attack)? */
  frozen: boolean;
  /** Only while this ball burns. */
  burning?: boolean;
  /** Only while this ball is poisoned: how many stacks. */
  poisoned?: number;
  /** Only while NPCs that have aggro on this player slow it. */
  slowed?: boolean;
  /** Only for an NPC with bloodlust, while the player it chases is weak enough for it. */
  enraged?: boolean;
  /** Only for an NPC that just stole life: the id of the player it took it from. */
  drains?: string;
  /** Only while this player is doing a recall: how far it is, from 0 to 1 (it turns white). */
  recall?: number;
  /** Only while this player is unlocking a spell at its altar: which, and how far it is, from 0 to 1. */
  unlocking?: { element: Element; progress: number };
  /** Only while this NPC is behind a shield (the Tide Warden): it takes no damage. */
  shielded?: boolean;
  /** Only while this NPC goes home because it was cheesed (see Evading in docs/DESIGN.md): it takes no damage. */
  evading?: boolean;
  /** Only for an NPC that fights in phases (the Tide Warden): which one it is in, from 0. Every phase has a full health bar. */
  phase?: number;
  /** Only for the Eldergrove Ancient on fire: the direction of its weak spot, seen from its middle (radians). */
  weakSpot?: number;
  /** Only for the Eldergrove Ancient: how often it shook the ground; the client shows every next time. */
  shakes?: number;
  /** Only for a player with a pet (see pets.ts): the element of its pet. */
  pet?: Element;
  /** Only for a player in the arena with balanced levels: it fights with BALANCED_LEVEL in everything (styleXp stays its own). */
  balanced?: boolean;
  /** A friendly NPC (the Wizard): it cannot be fought. */
  friendly: boolean;
  /** Only for a player that holds the action key at the place of a solo boss: how far it is, from 0 to 1. */
  holding?: number;
  /** The elemental spells this player can switch to now (unlocked, or all near the Wizard); empty for NPCs. */
  availableSpells: Element[];
  /**
   * For client-side prediction: the number of the last movement step the server ran for this
   * player (0: none yet). Position and velocity are those after that step.
   */
  inputSeq: number;
  /** Velocity in units per second (players accelerate; always 0 for NPCs). */
  vx: number;
  vy: number;
  /** For client-side prediction: the player's speed is MOVE_SPEED times this (slows; 0 while frozen). 1 for NPCs. */
  speedFactor: number;
}

// ---- client -> server ----
export type ClientMessage =
  | BoardRequest
  | AdminRequest
  | FriendRequest
  /** Log in with an existing account. */
  | { type: "login"; name: string; pin: string }
  /** Create an account and start playing with it. */
  | { type: "register"; name: string; pin: string }
  /** Play as a guest: the one this token (from "joined") belongs to, or a new one. */
  | { type: "guest"; token: string | null }
  /** The size of the screen: the server sends only what is near it. Sent when joined and when it changes. */
  | { type: "view"; width: number; height: number }
  /** A player that died comes back, in the starter town. */
  | { type: "respawn" }
  /** Are you there? The server answers with here: it is silent while nothing changes. */
  | { type: "areYouThere" }
  /** A guest chooses a name and a PIN: its character becomes an account. */
  | { type: "claim"; name: string; pin: string }
  /** An account gets another name. */
  | { type: "changeName"; name: string }
  /** An account gets another PIN; `pin` is the current one. */
  | { type: "changePin"; pin: string; newPin: string }
  /**
   * Movement steps (MOVE_STEP_MS each) that follow each other: `seq` is the number of the first, the
   * others have the numbers after it; `keys` the keys held per step (encodeKeys). The numbers count the
   * steps of this connection (1, 2, 3, ...); a step that changes nothing is not sent, so numbers can be
   * skipped. The client sends the steps of a tick together.
   */
  | { type: "steps"; seq: number; keys: number[] }
  | { type: "setElement"; element: Element }
  /** Fight in another combat style. */
  | { type: "setStyle"; style: CombatStyle }
  /** Attack at this point of the world while the mouse button is held: shoot (ranged and magic) or swing (melee); null: stop. */
  | { type: "shoot"; at: { x: number; y: number } | null }
  /** Take the pet of this element (it must be unlocked), or put the pet away (null). */
  | { type: "choosePet"; pet: Element | null }
  /** At the Bone Pit: put these bones together, in any order. */
  | { type: "buildSkeleton"; bones: Bone[] }
  /** Wait for others to do a crew job with, start it with who waits when the player waits already, or start it with a helper of the server (see Crew jobs in docs/DESIGN.md). */
  | { type: "crewJoin"; job: CrewJobId; helper?: true }
  /** Leave the crew job, or stop waiting for one. */
  | { type: "crewLeave" }
  /** Two Hammers: a blow in this lane, at this server time as the player saw it. */
  | { type: "crewHit"; lane: number; at: number }
  | { type: "debugDamage" }
  /** Teleport to the other map (only near a Wizard). */
  | { type: "teleport" }
  /** Start a recall: after RECALL_MS without walking or damage to the spawn of the starter town. */
  | { type: "recall" }
  /** Debug: heal to max health. */
  | { type: "debugHeal" }
  /** Debug: switch walking DEBUG_FAST_FACTOR times faster on or off. */
  | { type: "debugFast" }
  /** Debug: switch dealing DEBUG_STRONG_FACTOR times more damage on or off. */
  | { type: "debugStrong" }
  /** Debug: get DEBUG_COINS coins. */
  | { type: "debugCoins" }
  /** Debug: unlock every elemental spell for good. */
  | { type: "debugSpells" }
  /** Debug: one level up (1) or down (-1) for the active element. */
  | { type: "debugLevel"; change: 1 | -1 }
  /** The action key of jobs (E) was pressed or released. */
  | { type: "jobKey"; pressed: boolean }
  /** Drop (throw away) the item in this inventory slot (Shift + click). */
  | { type: "dropItem"; slot: number }
  /** Move the item in an inventory slot to another slot (dragged there); an item that is there comes in its place. */
  | { type: "moveItem"; from: number; to: number }
  /** A message for the global chat (the server cleans it up and adds the sender). */
  | { type: "chat"; text: string }
  /** Buy one of this article in the Wizard's shop. */
  | { type: "buy"; item: (typeof SHOP_ARTICLES)[number]["item"] }
  /** Use the item in this inventory slot (click: drink a potion, read a teleport scroll, put on a ring). */
  | { type: "useItem"; slot: number }
  /** Take off what is worn in this equipment slot. */
  | { type: "unequip"; slot: EquipmentSlot }
  /** The answer chosen in the open dialog (its place in the list), or null: close it. */
  | { type: "answer"; option: number | null }
  /** Near the Banker, with the bank open: an item from this inventory slot into the bank, all items, or one back from this bank slot. `to`: the bank slot it was dragged to. */
  | { type: "bankDeposit"; slot: number; to?: number }
  | { type: "bankDepositAll" }
  /** Takes one item of the stack, or as many as fit (`all`); `to`: the inventory slot it was dragged to. */
  | { type: "bankWithdraw"; slot: number; to?: number; all?: boolean }
  /** Moves a stack to another slot of the bank. */
  | { type: "bankMove"; from: number; to: number }
  /** Near the Shopkeeper, with the store open: sell the item in this inventory slot, or all armour. */
  | { type: "storeSell"; slot: number }
  | { type: "storeSellAll" }
  /** At the forge: fuse the armour in these inventory slots into `item`, what the window showed. */
  | { type: "fuse"; slots: number[]; item: FusedItem }
  /** Ask the nearest player (or with `to` the player with this id) to trade, or accept its request (see Trading in docs/DESIGN.md). */
  | { type: "tradeAsk"; to?: string }
  /** In a trade: offer the item in this inventory slot, or take it back. */
  | { type: "tradeItem"; slot: number }
  /** In a trade: offer this many coins (in all). */
  | { type: "tradeCoins"; coins: number }
  | { type: "tradeAccept" }
  | { type: "tradeCancel" }
  /** A page of the leaderboard (0 is the first), also from the title screen. */
  | { type: "leaderboard"; page: number; ranking: string }
  /** What the arena board shows, with this page of the match history (0 is the newest). */
  | { type: "arenaAsk"; page: number }
  /** Near the arena board: other settings for the arena. */
  | { type: "arenaSet"; settings: ArenaSettings }
  /** Where the friends are (for a developer: everybody), for the world map. */
  | { type: "mapPlayers" }
  /** What the progression board shows: the own one, or that of the player with this name. */
  | { type: "progressionAsk"; name?: string }
  /** Space: drink a health potion from the inventory, if there is one. */
  | { type: "drinkPotion" }
  /** A developer turns its free camera on or off, or lets it watch something else (nothing: its own map; see Free camera in docs/DESIGN.md). */
  | { type: "freeCamera"; on: boolean; watch?: WatchTarget }
  /** Where the free camera is now (units on the map it watches). */
  | { type: "camera"; x: number; y: number };

/** The map a free camera watches (`private`: a battle on a copy of it), and where it is there (units). */
export interface CameraView {
  mapId: MapId;
  private?: PrivateBattle;
  x: number;
  y: number;
}

/** What a free camera can watch: a map all players share, or the private battle of the player with this id. */
export type WatchTarget = { mapId: MapId } | { battle: string };

// ---- server -> client ----
/** Health the ball `id` lost at server time `at` (ms), when it was in (x, y): shown as "-12" on it. */
export interface DamageDone {
  id: string;
  x: number;
  y: number;
  amount: number;
  at: number;
  /** A shield stopped the whole hit: it did nothing. */
  blocked?: true;
}

export type ServerMessage =
  /**
   * The free camera is on or off now (also when it turned off by itself). On: what it watches, and where it starts. The
   * states after this message are of that map.
   */
  | { type: "freeCamera"; on: false }
  | ({ type: "freeCamera"; on: true } & CameraView)
  | BoardReply
  | AdminReply
  | FriendReply
  | MapPlayersReply
  /**
   * In the game, as the character with this name. Only for a guest: its secret token, and whether it
   * was asked to save already. `debug`: this server allows the debug features. `admin`: this account
   * can use the admin window.
   */
  | { type: "joined"; id: string; name: string; guest?: { token: string; prompted: boolean }; debug?: boolean; admin?: boolean }
  | { type: "joinError"; error: JoinError }
  /** The character is played from another tab or device now: this connection is out of the game and closes. */
  | { type: "takenOver" }
  /** Only to a guest, once: it played GUEST_PROMPT_MS, ask it to choose a name and a PIN. */
  | { type: "guestPrompt" }
  /** Only to a guest: its character is an account with this name now, or why it is not. */
  | { type: "claimed"; name: string }
  | { type: "claimError"; error: JoinError }
  /** Only to the player itself: its account has another name or PIN now, or why not. */
  | { type: "nameChanged"; name: string }
  | { type: "pinChanged" }
  | { type: "accountError"; error: JoinError }
  /**
   * The map of the player after a tick: which map, its server time (ms), the balls near the player's
   * screen (see view.ts), and the
   * fire bullets fired near it and the bullets that hit something during this tick (clients draw the
   * bullets themselves). `private`: a battle in a copy of the map (BATTLE_MAP or STARTING_ZONE_MAP), for this player alone.
   * It has only what is different from the previous state message to this player (see stateDelta.ts):
   * `balls` are those that came near, `changed` what changed on the others, `gone` the ids of those that
   * are not near any more, and `work` is there when it changed. Only sent when something changed; lists that would be
   * empty are left out.
   */
  | { type: "state"; mapId: MapId; time: number; balls?: BallState[]; changed?: BallChange[]; gone?: string[]; shots?: BulletShot[]; hits?: BulletHit[]; projectiles?: ProjectileShot[]; projectileEnds?: ProjectileEnd[]; swings?: MeleeSwing[]; damage?: DamageDone[]; work?: WorkChange; private?: PrivateBattle; scene?: BossScene; crew?: CrewScene }
  /** The player died. It keeps getting the state of the map it died on, until it respawns. */
  | { type: "died" }
  /** The player is back in the game, with a new ball with the same id. */
  | { type: "respawned" }
  /** The answer to areYouThere. */
  | { type: "here" }
  /** Only to the player itself, when they change: its coins, inventory, the job it is doing and its bounty. */
  | ({ type: "you"; job: JobView | null; bounty?: Bounty } & PlayerPossessions)
  /** Only to the player itself, when it changes: what the action key does here ("Press {action} to talk"; the client fills in the key), or null. */
  | { type: "hint"; text: string | null }
  /** Only to the player itself: a message to show for a few seconds (e.g. why a job cannot start). */
  | { type: "notice"; text: string }
  /** Only to the player itself: it drank a potion, and can drink the next one after this time. */
  | { type: "potionCooldown"; ms: number }
  /** Only to the player itself: it goes into or out of a private battle, its screen gets black (SCREEN_FADE_MS). In the state after that `private` changes. */
  | { type: "fade" }
  /** Only to the player itself: a job attempt succeeded and gave this XP (and the job's item). */
  | { type: "jobReward"; job: JobId; xp: number }
  /** Only to the player itself: items were handed in for these coins. */
  | { type: "coins"; coins: number }
  /** Only to the player itself: E at a Wizard opens its shop. */
  | { type: "shop" }
  /** Only to the player itself: the Banker opens its bank. */
  | { type: "bank" }
  /** Only to the player itself: its bones, when it got one, or when E at the Bone Pit opens the window (`open`). */
  | { type: "bonePit"; bones: BoneBank; open: boolean; fits?: boolean }
  /** Only to the player itself: the Shopkeeper opens the store. */
  | { type: "store" }
  /** Only to the player itself: E at the anvil opens the forge. */
  | { type: "forge" }
  /** Only to the player itself, when it changes: the trade it is in, or null, and the name of who asks it to trade, or null. */
  | { type: "trade"; trade: TradeView | null; asked: string | null }
  /** Only to the player itself: E at the arena board opens its window. */
  | { type: "arenaBoard" }
  /** What the arena board shows. */
  | ({ type: "arenaInfo" } & ArenaInfo)
  /** A page of the leaderboard, how many pages there are, and the own row (null outside the game or for a developer). */
  | { type: "leaderboard"; ranking: string; page: number; pages: number; rows: LeaderboardRow[]; own: LeaderboardRow | null }
  /** What a progression board is made of: the own one (name: null), or that of another player; facts: null when there is no such player. */
  | { type: "progression"; name: string | null; element: Element; facts: ProgressionFacts | null }
  /** Only to the player itself: it just reached these goals of its progression board. */
  | { type: "goalsDone"; goals: DoneGoal[] }
  /** Only to the player itself: the job NPC with this ball id says this (a speech bubble above it). */
  | { type: "speech"; npcId: string; text: string }
  /** Only to the player itself: something happened in a quest (a short message). */
  | { type: "questNews"; text: string }
  /** Only to the player itself, when they change: the quests it has. */
  | { type: "quests"; quests: QuestView[] }
  /** Only to the player itself, when it changes: how far it is in the tutorial tasks. */
  | { type: "tutorial"; tutorial: TutorialState }
  /** Only to the player itself, when it changes: the dialog it is in, or null. */
  | { type: "dialog"; dialog: DialogView | null }
  /** The last lines of the global chat, when joining. */
  | { type: "chatHistory"; lines: ChatLine[] }
  /** A new line of the global chat. */
  | { type: "chat"; line: ChatLine };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBankSlot(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < BANK_MAX_SLOTS;
}

function isInventorySlot(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < INVENTORY_SLOTS;
}

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** Parse and validate a message from the client. Invalid -> null. */
export function parseClientMessage(raw: string): ClientMessage | null {
  const msg = safeJson(raw);
  if (!isRecord(msg)) return null;
  switch (msg.type) {
    case "login":
    case "register":
    case "claim":
      return typeof msg.name === "string" && typeof msg.pin === "string" ? { type: msg.type, name: msg.name, pin: msg.pin } : null;
    case "changeName":
      return typeof msg.name === "string" ? { type: "changeName", name: msg.name } : null;
    case "changePin":
      return typeof msg.pin === "string" && typeof msg.newPin === "string" ? { type: "changePin", pin: msg.pin, newPin: msg.newPin } : null;
    case "guest":
      return typeof msg.token === "string" || msg.token === null ? { type: "guest", token: msg.token } : null;
    case "steps": {
      const { seq, keys } = msg;
      const valid =
        Number.isSafeInteger(seq) &&
        (seq as number) >= 0 &&
        Array.isArray(keys) &&
        keys.length > 0 &&
        keys.length <= MAX_STEPS_PER_MESSAGE &&
        keys.every((k) => Number.isInteger(k) && k >= 0 && k <= 15);
      return valid ? { type: "steps", seq: seq as number, keys: [...(keys as number[])] } : null;
    }
    case "setElement":
      return isElement(msg.element) ? { type: "setElement", element: msg.element } : null;
    case "setStyle":
      return isCombatStyle(msg.style) ? { type: "setStyle", style: msg.style } : null;
    case "shoot": {
      const at = msg.at as { x?: unknown; y?: unknown } | null;
      if (at === null) return { type: "shoot", at: null };
      return typeof at === "object" && Number.isFinite(at.x) && Number.isFinite(at.y) ? { type: "shoot", at: { x: at.x as number, y: at.y as number } } : null;
    }
    case "buildSkeleton": {
      if (!Array.isArray(msg.bones) || msg.bones.length !== SKELETON_BONES) return null;
      const bones = msg.bones.flatMap((b: Partial<Bone> | null) => (isBoneKind(b?.kind) && Number.isSafeInteger(b.level) && b.level! > 0 ? [{ kind: b.kind, level: b.level! }] : []));
      return bones.length === SKELETON_BONES ? { type: "buildSkeleton", bones } : null;
    }
    case "choosePet":
      return msg.pet === null || isElement(msg.pet) ? { type: "choosePet", pet: msg.pet } : null;
    case "view": {
      const { width, height } = msg;
      return typeof width === "number" && typeof height === "number" && width > 0 && height > 0 ? { type: "view", width, height } : null;
    }
    case "crewJoin":
      return isCrewJob(msg.job) ? { type: "crewJoin", job: msg.job, ...(msg.helper === true ? { helper: true } : {}) } : null;
    case "crewLeave":
      return { type: "crewLeave" };
    case "crewHit":
      return Number.isInteger(msg.lane) && (msg.lane as number) >= 0 && (msg.lane as number) < HAMMER_LANES && Number.isFinite(msg.at) ? { type: "crewHit", lane: msg.lane as number, at: msg.at as number } : null;
    case "debugDamage":
      return { type: "debugDamage" };
    case "teleport":
      return { type: "teleport" };
    case "recall":
      return { type: "recall" };
    case "respawn":
      return { type: "respawn" };
    case "areYouThere":
      return { type: "areYouThere" };
    case "debugHeal":
      return { type: "debugHeal" };
    case "debugCoins":
      return { type: "debugCoins" };
    case "debugSpells":
      return { type: "debugSpells" };
    case "debugFast":
      return { type: "debugFast" };
    case "debugStrong":
      return { type: "debugStrong" };
    case "debugLevel":
      return msg.change === 1 || msg.change === -1 ? { type: "debugLevel", change: msg.change } : null;
    case "jobKey":
      return typeof msg.pressed === "boolean" ? { type: "jobKey", pressed: msg.pressed } : null;
    case "chat":
      return typeof msg.text === "string" ? { type: "chat", text: msg.text } : null;
    case "buy":
      return SHOP_ARTICLES.some((a) => a.item === msg.item) ? { type: "buy", item: msg.item as (typeof SHOP_ARTICLES)[number]["item"] } : null;
    case "leaderboard":
      return Number.isInteger(msg.page) && (msg.page as number) >= 0 && (msg.page as number) <= 100_000
        ? { type: "leaderboard", page: msg.page as number, ranking: isRankingId(msg.ranking) ? msg.ranking : TOTAL_LEVEL }
        : null;
    case "answer":
      return msg.option === null ||
        (Number.isInteger(msg.option) && (msg.option as number) >= 0 && (msg.option as number) < MAX_DIALOG_OPTIONS)
        ? { type: "answer", option: msg.option as number | null }
        : null;
    case "useItem":
      return Number.isInteger(msg.slot) && (msg.slot as number) >= 0 && (msg.slot as number) < INVENTORY_SLOTS
        ? { type: "useItem", slot: msg.slot as number }
        : null;
    case "unequip":
      return isEquipmentSlot(msg.slot) ? { type: "unequip", slot: msg.slot } : null;
    case "bankDepositAll":
      return { type: "bankDepositAll" };
    case "bankDeposit":
      return isInventorySlot(msg.slot) && (msg.to === undefined || isBankSlot(msg.to)) ? { type: "bankDeposit", slot: msg.slot, ...(msg.to === undefined ? {} : { to: msg.to }) } : null;
    case "storeSellAll":
      return { type: "storeSellAll" };
    case "fuse":
      return Array.isArray(msg.slots) && msg.slots.length <= INVENTORY_SLOTS && msg.slots.every(isInventorySlot) && isFused(msg.item)
        ? { type: "fuse", slots: msg.slots as number[], item: msg.item }
        : null;
    case "storeSell":
      return Number.isInteger(msg.slot) && (msg.slot as number) >= 0 && (msg.slot as number) < INVENTORY_SLOTS ? { type: "storeSell", slot: msg.slot as number } : null;
    case "bankWithdraw":
      return isBankSlot(msg.slot) && (msg.to === undefined || isInventorySlot(msg.to))
        ? { type: "bankWithdraw", slot: msg.slot, ...(msg.to === undefined ? {} : { to: msg.to }), ...(msg.all === true ? { all: true } : {}) }
        : null;
    case "bankMove":
      return isBankSlot(msg.from) && isBankSlot(msg.to) ? { type: "bankMove", from: msg.from, to: msg.to } : null;
    case "dropItem":
      return Number.isInteger(msg.slot) && (msg.slot as number) >= 0 && (msg.slot as number) < INVENTORY_SLOTS
        ? { type: "dropItem", slot: msg.slot as number }
        : null;
    case "moveItem":
      return isInventorySlot(msg.from) && isInventorySlot(msg.to) ? { type: "moveItem", from: msg.from, to: msg.to } : null;
    case "tradeAsk":
      if (msg.to === undefined) return { type: "tradeAsk" };
      return typeof msg.to === "string" && msg.to.length <= 64 ? { type: "tradeAsk", to: msg.to } : null;
    case "tradeAccept":
    case "tradeCancel":
      return { type: msg.type };
    case "tradeItem":
      return isInventorySlot(msg.slot) ? { type: "tradeItem", slot: msg.slot } : null;
    case "tradeCoins":
      return Number.isSafeInteger(msg.coins) && (msg.coins as number) >= 0 ? { type: "tradeCoins", coins: msg.coins as number } : null;
    case "arenaAsk":
      return Number.isInteger(msg.page) && (msg.page as number) >= 0 && (msg.page as number) <= 1_000_000 ? { type: "arenaAsk", page: msg.page as number } : null;
    case "arenaSet": {
      const settings = parseArenaSettings(msg.settings);
      return settings && { type: "arenaSet", settings };
    }
    case "mapPlayers":
      return { type: "mapPlayers" };
    case "progressionAsk":
      if (msg.name === undefined) return { type: "progressionAsk" };
      return isName(msg.name) ? { type: "progressionAsk", name: msg.name } : null;
    case "drinkPotion":
      return { type: "drinkPotion" };
    case "freeCamera": {
      if (typeof msg.on !== "boolean") return null;
      if (msg.watch === undefined) return { type: "freeCamera", on: msg.on };
      const watch = parseWatchTarget(msg.watch);
      return watch && { type: "freeCamera", on: msg.on, watch };
    }
    case "camera":
      return Number.isFinite(msg.x) && Number.isFinite(msg.y) ? { type: "camera", x: msg.x as number, y: msg.y as number } : null;
    default:
      return parseBoardRequest(msg) ?? parseAdminRequest(msg) ?? parseFriendRequest(msg);
  }
}

function parseWatchTarget(value: unknown): WatchTarget | null {
  if (typeof value !== "object" || value === null) return null;
  const { mapId, battle } = value as Record<string, unknown>;
  if (typeof battle === "string") return { battle };
  return (MAP_IDS as readonly unknown[]).includes(mapId) ? { mapId: mapId as MapId } : null;
}

/** Parse a message from the server. Invalid -> null. */
export function parseServerMessage(raw: string): ServerMessage | null {
  const msg = safeJson(raw);
  if (!isRecord(msg)) return null;
  if (
    msg.type === "joined" ||
    msg.type === "joinError" ||
    msg.type === "takenOver" ||
    msg.type === "guestPrompt" ||
    msg.type === "claimed" ||
    msg.type === "claimError" ||
    msg.type === "nameChanged" ||
    msg.type === "pinChanged" ||
    msg.type === "accountError" ||
    msg.type === "state" ||
    msg.type === "died" ||
    msg.type === "fade" ||
    msg.type === "respawned" ||
    msg.type === "here" ||
    msg.type === "you" ||
    msg.type === "notice" ||
    msg.type === "hint" ||
    msg.type === "coins" ||
    msg.type === "speech" ||
    msg.type === "chat" ||
    msg.type === "chatHistory" ||
    msg.type === "quests" ||
    msg.type === "tutorial" ||
    msg.type === "questNews" ||
    msg.type === "dialog" ||
    msg.type === "shop" ||
    msg.type === "bank" ||
    msg.type === "bonePit" ||
    msg.type === "store" ||
    msg.type === "forge" ||
    msg.type === "trade" ||
    msg.type === "arenaBoard" ||
    msg.type === "arenaInfo" ||
    msg.type === "leaderboard" ||
    msg.type === "mapPlayers" ||
    msg.type === "progression" ||
    msg.type === "goalsDone" ||
    (msg.type === "freeCamera" && typeof msg.on === "boolean") ||
    (typeof msg.type === "string" && /^(board|admin|friend)/.test(msg.type)) ||
    (msg.type === "potionCooldown" && typeof msg.ms === "number")
  ) {
    return msg as ServerMessage;
  }
  if (msg.type === "jobReward" && (JOB_IDS as readonly unknown[]).includes(msg.job)) {
    return msg as ServerMessage;
  }
  return null;
}

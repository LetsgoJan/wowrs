import { COMBAT_STYLES, type CombatStyle } from "./combatStyles";
import { BOARD_COMMENT_MAX, BOARD_TABS, BOARD_TEXT_MAX, BOARD_TITLE_MAX, NEWS_TEXT_MAX } from "./board";
import { MAX_NAME_LENGTH, MAX_PIN_LENGTH } from "./constants";
import { FRIEND_MESSAGE_MAX } from "./friends";
import { ELEMENTS, type Element } from "./elements";
import { MAP_IDS } from "./maps";

/**
 * The admin window (see Admin in docs/DESIGN.md): developers look at and change the tables of the
 * database. This describes the tables; the server checks who asks and every value.
 */

export const ADMIN_TABLES = [
  "characters",
  "board_items",
  "board_votes",
  "board_comments",
  "board_deleted_versions",
  "friend_requests",
  "friendships",
  "friend_messages",
  "friend_reads",
  "chat_lines",
  "crew_sessions",
] as const;
export type AdminTable = (typeof ADMIN_TABLES)[number];

/** Tables that can only be looked at and deleted from: what is in them is kept up by the game itself. */
export const ADMIN_VIEW_ONLY: readonly AdminTable[] = ["board_deleted_versions", "friend_reads", "crew_sessions"];

/** The longest version of the patch notes. */
export const ADMIN_VERSION_MAX = 20;
/** The pet of a character: none, or the element of its pet. */
export const PET_CHOICES = ["none", ...ELEMENTS] as const;

/** Rows on one page of a table. */
export const ADMIN_PAGE_SIZE = 25;
/** A value in the list is cut off after this many characters. */
export const ADMIN_CELL_MAX = 80;
export const ADMIN_SEARCH_MAX = 100;
/** The longest JSON that can be filled in, so a message stays small enough for the server. */
export const ADMIN_JSON_MAX = 6000;

export const YES_NO = ["no", "yes"] as const;

/**
 * How a value is filled in. Every value is a text: "flags" are names with a comma between them,
 * "time" is in ms since 1970, "duration" (hours) and "short" (minutes) in ms, "pin" is never sent to the client.
 */
export type AdminFieldKind = "text" | "area" | "json" | "number" | "choice" | "flags" | "pin" | "time" | "duration" | "short";

export interface AdminField {
  name: string;
  label: string;
  kind: AdminFieldKind;
  /** Can be filled in (otherwise it is only shown, and not there for a new row). */
  edit: boolean;
  /** The choices of "choice" and "flags". */
  options?: readonly string[];
  max?: number;
  note?: string;
}

const readOnly = (name: string, label: string, kind: AdminFieldKind = "text"): AdminField => ({ name, label, kind, edit: false });
const editable = (name: string, label: string, kind: AdminFieldKind, more: Partial<AdminField> = {}): AdminField => ({ name, label, kind, edit: true, ...more });

/** The name of the field with the XP of an element in a combat style. */
export function xpField(element: Element, style: CombatStyle): string {
  return `xp_${style}_${element}`;
}

/** The fields of a row of every table, in the order of the form. */
export const ADMIN_FIELDS: Record<AdminTable, readonly AdminField[]> = {
  characters: [
    editable("name", "Name", "text", { max: MAX_NAME_LENGTH }),
    readOnly("kind", "Kind"),
    editable("pin", "New PIN", "pin", { max: MAX_PIN_LENGTH, note: "The PIN itself is not stored and cannot be shown. Empty: it stays the same." }),
    readOnly("created_at", "Created", "time"),
    readOnly("updated_at", "Last saved", "time"),
    readOnly("total_play_ms", "Total play time", "duration"),
    readOnly("last_ip", "Last IP address"),
    editable("coins", "Coins", "number"),
    editable("health", "Health", "number", { note: "Empty: full health." }),
    editable("element", "Active element", "choice", { options: ELEMENTS }),
    editable("style", "Combat style", "choice", { options: COMBAT_STYLES }),
    ...COMBAT_STYLES.flatMap((s) => ELEMENTS.map((e) => editable(xpField(e, s), `XP ${e} ${s}`, "number"))),
    editable("unlocked_spells", "Unlocked spells", "flags", { options: ELEMENTS }),
    editable("map", "Map", "choice", { options: MAP_IDS, note: "On another map without another place: it starts on the player spawn." }),
    editable("x", "Place x", "number", { note: "Empty x and y: the player spawn." }),
    editable("y", "Place y", "number"),
    editable("teleport_unlocked", "Teleporting unlocked", "choice", { options: YES_NO }),
    editable("scroll_bought", "Teleport scroll bought", "choice", { options: YES_NO }),
    editable("inventory", "Inventory", "json", { max: ADMIN_JSON_MAX, note: "A list of items; null is an empty slot." }),
    editable("equipment", "Equipment", "json", { max: ADMIN_JSON_MAX, note: 'What is worn, e.g. {"ring":"giantsRing"}; {}: nothing.' }),
    editable("quests", "Quests", "json", { max: ADMIN_JSON_MAX, note: "{}: no quests." }),
    editable("bank", "Bank", "json", { max: ADMIN_JSON_MAX, note: "Empty: no account. A list of stacks like {\"item\":\"fish\",\"count\":5} (or \"fish\" for one); null is an empty slot; the slots go up to a multiple of 28 (at most 140)." }),
    editable("pet", "Pet", "choice", { options: PET_CHOICES }),
    editable("counts", "Counts", "json", { max: ADMIN_JSON_MAX, note: 'The counters of the leaderboard, e.g. {"kills":3,"kill:Goblin":3}; {}: nothing counted.' }),
    editable("tutorial", "Tutorial", "json", { max: ADMIN_JSON_MAX, note: 'Per job what was made and handed in, e.g. {"fishing":{"made":2,"handedIn":1}}; {}: nothing yet.' }),
    editable("bounty", "Bounty", "json", { max: ADMIN_JSON_MAX, note: 'The bounty of the Captain, e.g. {"npc":"Harpy","difficulty":"normal","spawns":[]}, with the spawns of the ones it defeated; {}: none.' }),
    readOnly("explored", "Explored"),
    editable("reset_explored", "Reset explored", "choice", { options: YES_NO, note: "Yes: it has explored nothing of Frelyord again." }),
  ],
  board_items: [
    readOnly("id", "Id"),
    readOnly("created_at", "Created", "time"),
    editable("tab", "Tab", "choice", { options: BOARD_TABS }),
    editable("author", "Author", "text", { max: MAX_NAME_LENGTH }),
    editable("title", "Title", "text", { max: BOARD_TITLE_MAX }),
    editable("text", "Text", "area", { max: NEWS_TEXT_MAX, note: `At most ${BOARD_TEXT_MAX} characters on the tabs with votes.` }),
    readOnly("implemented_at", "Implemented at", "time"),
    editable("implemented", "Implemented", "choice", { options: YES_NO, note: "Only posts of the dev and community tabs. Yes: it is in the game (from now, when it was not yet)." }),
    editable("version", "Version", "text", { max: ADMIN_VERSION_MAX, note: "Only patch notes: the version they are of. Empty: none." }),
  ],
  board_votes: [
    editable("item_id", "Post id", "number"),
    editable("voter", "Voter", "text", { max: MAX_NAME_LENGTH }),
    editable("vote", "Vote", "choice", { options: ["1", "-1"] }),
    editable("weight", "Counts for", "number", { note: "Becomes the total level of the voter again when it plays." }),
  ],
  board_comments: [
    readOnly("id", "Id"),
    readOnly("created_at", "Created", "time"),
    editable("item_id", "Post id", "number"),
    editable("author", "Author", "text", { max: MAX_NAME_LENGTH }),
    editable("text", "Text", "area", { max: BOARD_COMMENT_MAX }),
  ],
  board_deleted_versions: [readOnly("version", "Version")],
  friend_requests: [
    editable("sender", "Sender", "text", { max: MAX_NAME_LENGTH }),
    editable("receiver", "Receiver", "text", { max: MAX_NAME_LENGTH }),
    readOnly("created_at", "Created", "time"),
  ],
  friendships: [
    editable("a", "Friend", "text", { max: MAX_NAME_LENGTH }),
    editable("b", "Other friend", "text", { max: MAX_NAME_LENGTH }),
    readOnly("created_at", "Created", "time"),
  ],
  friend_messages: [
    readOnly("id", "Id"),
    readOnly("created_at", "Created", "time"),
    editable("sender", "Sender", "text", { max: MAX_NAME_LENGTH }),
    editable("receiver", "Receiver", "text", { max: MAX_NAME_LENGTH }),
    editable("text", "Text", "area", { max: FRIEND_MESSAGE_MAX }),
  ],
  friend_reads: [readOnly("reader", "Reader"), readOnly("friend", "Friend"), readOnly("last_read", "Last read message id")],
  chat_lines: [
    readOnly("id", "Id"),
    editable("line", "Line", "json", {
      max: ADMIN_JSON_MAX,
      note: 'E.g. {"kind":"system","text":"..."} or {"kind":"player","senderId":"...","name":"Alice","element":"fire","text":"..."}. The game shows changes after a restart of the server.',
    }),
  ],
  crew_sessions: [
    readOnly("id", "Id"),
    readOnly("job", "Job"),
    readOnly("started_at", "Began", "time"),
    readOnly("duration_ms", "Took", "short"),
    readOnly("players", "Players"),
    readOnly("helpers", "Helpers of the server"),
    readOnly("average_tempo", "Average tempo"),
    readOnly("top_tempo", "Highest tempo"),
    readOnly("good", "Went well"),
    readOnly("bad", "Went wrong"),
  ],
};

export interface AdminColumn {
  label: string;
  kind?: "time" | "duration" | "short" | "number";
}

/** The columns of the averages per crew job, above the list of crew_sessions. */
export const ADMIN_CREW_AVERAGES: readonly AdminColumn[] = [
  { label: "Job" },
  { label: "Sessions" },
  { label: "Different players" },
  { label: "Average time", kind: "short" },
  { label: "XP per hour", kind: "number" },
  { label: "Best XP per hour", kind: "number" },
  { label: "Average tempo" },
];

/** The columns of the list of every table. */
export const ADMIN_LIST: Record<AdminTable, readonly AdminColumn[]> = {
  characters: [{ label: "Name" }, { label: "Kind" }, { label: "Level" }, { label: "Coins" }, { label: "Map" }, { label: "In the game" }, { label: "Total play time", kind: "duration" }, { label: "Last saved", kind: "time" }],
  board_items: [{ label: "Id" }, { label: "Tab" }, { label: "Author" }, { label: "Title" }, { label: "Created", kind: "time" }],
  board_votes: [{ label: "Post id" }, { label: "Voter" }, { label: "Vote" }, { label: "Counts for" }],
  board_comments: [{ label: "Id" }, { label: "Post id" }, { label: "Author" }, { label: "Text" }, { label: "Created", kind: "time" }],
  board_deleted_versions: [{ label: "Version" }],
  friend_requests: [{ label: "Sender" }, { label: "Receiver" }, { label: "Created", kind: "time" }],
  friendships: [{ label: "Friend" }, { label: "Other friend" }, { label: "Created", kind: "time" }],
  friend_messages: [{ label: "Id" }, { label: "Sender" }, { label: "Receiver" }, { label: "Text" }, { label: "Created", kind: "time" }],
  friend_reads: [{ label: "Reader" }, { label: "Friend" }, { label: "Last read message id" }],
  chat_lines: [{ label: "Id" }, { label: "Kind" }, { label: "Name" }, { label: "Text" }],
  crew_sessions: [
    { label: "Began", kind: "time" },
    { label: "Job" },
    { label: "Players" },
    { label: "Took", kind: "short" },
    { label: "XP per hour", kind: "number" },
    { label: "Tempo" },
    { label: "Well" },
    { label: "Wrong" },
    { label: "Helpers" },
  ],
};

/** The order of a list: by this column of ADMIN_LIST, ascending or descending. Without it: the last saved or newest first. */
export interface AdminSort {
  column: number;
  desc: boolean;
}

/** The values of a row, by the name of the field. */
export type AdminValues = Record<string, string>;

export type AdminRequest =
  /** The own PIN again, once per connection, before anything else. */
  | { type: "adminUnlock"; pin: string }
  | { type: "adminList"; table: AdminTable; search: string; page: number; sort?: AdminSort }
  /** One row; without a key the values a new row starts with. */
  | { type: "adminOpen"; table: AdminTable; key: string | null }
  /** Changes the row with this key (only the values given), or makes a new one. */
  | { type: "adminSave"; table: AdminTable; key: string | null; values: AdminValues }
  | { type: "adminDelete"; table: AdminTable; key: string };

export type AdminReply =
  /** First the own PIN. */
  | { type: "adminLocked" }
  | { type: "adminUnlocked" }
  /** A page of a table: `cells` are the columns of ADMIN_LIST. `total`: how many rows there are. `averages`: only of crew_sessions, see ADMIN_CREW_AVERAGES. */
  | { type: "adminRows"; table: AdminTable; search: string; page: number; sort?: AdminSort; total: number; rows: { key: string; cells: string[] }[]; averages?: string[][] }
  | { type: "adminRow"; table: AdminTable; key: string | null; values: AdminValues }
  | { type: "adminSaved"; table: AdminTable; key: string }
  | { type: "adminDeleted"; table: AdminTable }
  | { type: "adminError"; text: string };

export function isAdminRequest(msg: { type: string }): msg is AdminRequest {
  return msg.type.startsWith("admin");
}

/** Reads an admin message from a client; null when it is not a right one. Values of fields that cannot be changed are refused here. */
export function parseAdminRequest(msg: Record<string, unknown>): AdminRequest | null {
  const { type, pin, search, page, key, values, sort } = msg;
  if (type === "adminUnlock") return typeof pin === "string" ? { type, pin } : null;
  const table = ADMIN_TABLES.find((t) => t === msg.table);
  if (!table) return null;
  switch (type) {
    case "adminList": {
      if (typeof search !== "string" || !Number.isSafeInteger(page) || (page as number) < 0 || (page as number) >= 1e6) return null;
      const order = sort === undefined ? undefined : parseSort(table, sort);
      if (order === null) return null;
      return { type, table, search: search.trim().slice(0, ADMIN_SEARCH_MAX), page: page as number, ...(order ? { sort: order } : {}) };
    }
    case "adminOpen":
      return typeof key === "string" || key === null ? { type, table, key } : null;
    case "adminDelete":
      return typeof key === "string" ? { type, table, key } : null;
    case "adminSave": {
      if (ADMIN_VIEW_ONLY.includes(table)) return null;
      if ((typeof key !== "string" && key !== null) || typeof values !== "object" || values === null || Array.isArray(values)) return null;
      const right = Object.entries(values).every(([name, value]) => typeof value === "string" && ADMIN_FIELDS[table].some((f) => f.name === name && f.edit));
      return right ? { type, table, key, values: values as AdminValues } : null;
    }
    default:
      return null;
  }
}

/** A sort on a column of the list of this table, or null when it is not a right one. */
function parseSort(table: AdminTable, sort: unknown): AdminSort | null {
  if (typeof sort !== "object" || sort === null) return null;
  const { column, desc } = sort as Record<string, unknown>;
  if (!Number.isInteger(column) || (column as number) < 0 || (column as number) >= ADMIN_LIST[table].length || typeof desc !== "boolean") return null;
  return { column: column as number, desc };
}

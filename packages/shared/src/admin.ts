import { COMBAT_STYLES, type CombatStyle } from "./combatStyles";
import { BOARD_COMMENT_MAX, BOARD_TABS, BOARD_TEXT_MAX, BOARD_TITLE_MAX } from "./board";
import { MAX_NAME_LENGTH, MAX_PIN_LENGTH } from "./constants";
import { ELEMENTS, type Element } from "./elements";
import { MAP_IDS } from "./maps";

/**
 * The admin window (see Admin in docs/DESIGN.md): developers look at and change the tables of the
 * database. This describes the tables; the server checks who asks and every value.
 */

export const ADMIN_TABLES = ["characters", "board_items", "board_votes", "board_comments"] as const;
export type AdminTable = (typeof ADMIN_TABLES)[number];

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
 * "time" is in ms since 1970, "duration" in ms, "pin" is never sent to the client.
 */
export type AdminFieldKind = "text" | "area" | "json" | "number" | "choice" | "flags" | "pin" | "time" | "duration";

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
    editable("bank", "Bank", "json", { max: ADMIN_JSON_MAX, note: "Empty: no account. A list of items; null is an empty slot; the slots go up to a multiple of 28 (at most 140)." }),
  ],
  board_items: [
    readOnly("id", "Id"),
    readOnly("created_at", "Created", "time"),
    editable("tab", "Tab", "choice", { options: BOARD_TABS }),
    editable("author", "Author", "text", { max: MAX_NAME_LENGTH }),
    editable("title", "Title", "text", { max: BOARD_TITLE_MAX }),
    editable("text", "Text", "area", { max: BOARD_TEXT_MAX }),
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
};

/** The columns of the list of every table. */
export const ADMIN_LIST: Record<AdminTable, readonly { label: string; kind?: "time" | "duration" }[]> = {
  characters: [{ label: "Name" }, { label: "Kind" }, { label: "Level" }, { label: "Coins" }, { label: "Map" }, { label: "In the game" }, { label: "Total play time", kind: "duration" }, { label: "Last saved", kind: "time" }],
  board_items: [{ label: "Id" }, { label: "Tab" }, { label: "Author" }, { label: "Title" }, { label: "Created", kind: "time" }],
  board_votes: [{ label: "Post id" }, { label: "Voter" }, { label: "Vote" }, { label: "Counts for" }],
  board_comments: [{ label: "Id" }, { label: "Post id" }, { label: "Author" }, { label: "Text" }, { label: "Created", kind: "time" }],
};

/** The values of a row, by the name of the field. */
export type AdminValues = Record<string, string>;

export type AdminRequest =
  /** The own PIN again, once per connection, before anything else. */
  | { type: "adminUnlock"; pin: string }
  | { type: "adminList"; table: AdminTable; search: string; page: number }
  /** One row; without a key the values a new row starts with. */
  | { type: "adminOpen"; table: AdminTable; key: string | null }
  /** Changes the row with this key (only the values given), or makes a new one. */
  | { type: "adminSave"; table: AdminTable; key: string | null; values: AdminValues }
  | { type: "adminDelete"; table: AdminTable; key: string };

export type AdminReply =
  /** First the own PIN. */
  | { type: "adminLocked" }
  | { type: "adminUnlocked" }
  /** A page of a table: `cells` are the columns of ADMIN_LIST. `total`: how many rows there are. */
  | { type: "adminRows"; table: AdminTable; search: string; page: number; total: number; rows: { key: string; cells: string[] }[] }
  | { type: "adminRow"; table: AdminTable; key: string | null; values: AdminValues }
  | { type: "adminSaved"; table: AdminTable; key: string }
  | { type: "adminDeleted"; table: AdminTable }
  | { type: "adminError"; text: string };

export function isAdminRequest(msg: { type: string }): msg is AdminRequest {
  return msg.type.startsWith("admin");
}

/** Reads an admin message from a client; null when it is not a right one. Values of fields that cannot be changed are refused here. */
export function parseAdminRequest(msg: Record<string, unknown>): AdminRequest | null {
  const { type, pin, search, page, key, values } = msg;
  if (type === "adminUnlock") return typeof pin === "string" ? { type, pin } : null;
  const table = ADMIN_TABLES.find((t) => t === msg.table);
  if (!table) return null;
  switch (type) {
    case "adminList":
      return typeof search === "string" && Number.isSafeInteger(page) && (page as number) >= 0 && (page as number) < 1e6
        ? { type, table, search: search.trim().slice(0, ADMIN_SEARCH_MAX), page: page as number }
        : null;
    case "adminOpen":
      return typeof key === "string" || key === null ? { type, table, key } : null;
    case "adminDelete":
      return typeof key === "string" ? { type, table, key } : null;
    case "adminSave": {
      if ((typeof key !== "string" && key !== null) || typeof values !== "object" || values === null || Array.isArray(values)) return null;
      const right = Object.entries(values).every(([name, value]) => typeof value === "string" && ADMIN_FIELDS[table].some((f) => f.name === name && f.edit));
      return right ? { type, table, key, values: values as AdminValues } : null;
    }
    default:
      return null;
  }
}

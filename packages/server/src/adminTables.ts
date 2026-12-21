import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import {
  ADMIN_CELL_MAX,
  ADMIN_FIELDS,
  ADMIN_PAGE_SIZE,
  BOARD_COMMENT_MAX,
  BOARD_TABS,
  BOARD_TEXT_MAX,
  ELEMENTS,
  INVENTORY_SLOTS,
  JOIN_ERROR_TEXT,
  YES_NO,
  cleanBoardText,
  cleanBoardTitle,
  elementLevels,
  emptyInventory,
  isElement,
  isGuestName,
  BANK_MAX_SLOTS,
  isItemType,
  parseBank,
  parseEquipment,
  type Equipment,
  type Bank,
  isMapId,
  totalLevel,
  validateName,
  xpField,
  COMBAT_STYLES,
  cloneStyleXp,
  styleTotalLevel,
  type AdminTable,
  type AdminValues,
  type Element,
  type Inventory,
  type MapId,
} from "@wowrs/shared";
import { parseProgress, serializeProgress, type SavedProgress } from "./progress";
import { parseQuests } from "./quests";

/** More than this is not a number anybody wants, and it stays exact. */
const NUMBER_MAX = 1e12;

/** Why a change is refused, to show to the admin. */
export class AdminError extends Error {}

interface CharacterRow {
  name: string;
  progress: string;
  created_at: number;
  updated_at: number;
  total_play_ms: number;
  guest: number;
}
interface ItemRow {
  id: number;
  tab: string;
  author: string;
  title: string;
  text: string;
  created_at: number;
}
interface VoteRow {
  item_id: number;
  voter: string;
  vote: number;
  weight: number;
}
interface CommentRow {
  id: number;
  item_id: number;
  author: string;
  text: string;
  created_at: number;
}

export interface AdminOptions {
  devAccounts: ReadonlySet<string>;
  fallbackElement(): Element;
  /** Can a player stand here? */
  validPlace(map: MapId, x: number, y: number): boolean;
  isPlaying(name: string): boolean;
  now?: () => number;
}

/** What a change did: the key of the row now, and the posts that look different. */
export interface AdminChange {
  key: string;
  items: number[];
}

/** Not the hashes of the PIN and the token: those never leave the database. */
const CHARACTER_COLUMNS = "name, progress, created_at, updated_at, total_play_ms, guest_token_hash IS NOT NULL AS guest";
/** Where a search looks, and the order of the list. */
const LISTS: Record<AdminTable, { columns: string; search: string[]; order: string }> = {
  characters: { columns: CHARACTER_COLUMNS, search: ["name"], order: "updated_at DESC, name" },
  board_items: { columns: "*", search: ["id", "author", "title", "text"], order: "id DESC" },
  board_votes: { columns: "*", search: ["item_id", "voter"], order: "item_id DESC, voter" },
  board_comments: { columns: "*", search: ["id", "item_id", "author", "text"], order: "id DESC" },
};

/**
 * Looks at and changes the rows of the database for the admin window (see Admin in docs/DESIGN.md).
 * Checks every value; who may ask, and the players that are in the game now, are up to AdminDesk.
 * The tables are made by SqliteCharacterStore and Board, so those come first.
 */
export class AdminTables {
  private db: DatabaseSync;
  private options: AdminOptions;
  private now: () => number;

  constructor(path: string, options: AdminOptions) {
    mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.options = options;
    this.now = options.now ?? Date.now;
  }

  list(table: AdminTable, search: string, page: number): { total: number; rows: { key: string; cells: string[] }[] } {
    const { columns, search: searched, order } = LISTS[table];
    const where = search ? `WHERE ${searched.map((c) => `instr(lower(${c}), lower(?)) > 0`).join(" OR ")}` : "";
    const values = search ? searched.map(() => search) : [];
    const { total } = this.db.prepare(`SELECT COUNT(*) AS total FROM ${table} ${where}`).get(...values) as { total: number };
    const rows = this.db.prepare(`SELECT ${columns} FROM ${table} ${where} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...values, ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE);
    return {
      total,
      rows: rows.map((row) => {
        const { key, cells } = this.listRow(table, row);
        return { key, cells: cells.map((c) => shorten(String(c), ADMIN_CELL_MAX)) };
      }),
    };
  }

  /** The values of one row, or null when it is not there (any more). */
  open(table: AdminTable, key: string): AdminValues | null {
    switch (table) {
      case "characters": {
        const row = this.character(key);
        if (!row) return null;
        return {
          kind: row.guest ? "guest" : "account",
          created_at: String(row.created_at),
          updated_at: String(row.updated_at),
          total_play_ms: String(row.total_play_ms),
          ...characterValues(row.name, this.progressOf(row)),
        };
      }
      case "board_items":
        return asValues(this.item(key));
      case "board_votes":
        return asValues(this.vote(key));
      case "board_comments":
        return asValues(this.comment(key));
    }
  }

  /** What a new row starts with, made by the account `admin`. */
  blank(table: AdminTable, admin: string): AdminValues {
    switch (table) {
      case "characters":
        return characterValues("", parseProgress("{}", this.options.fallbackElement()));
      case "board_items":
        return { tab: "dev", author: admin, title: "", text: "" };
      case "board_votes": {
        const row = this.character(admin);
        return { item_id: "", voter: admin, vote: "1", weight: String(row ? levelOf(this.progressOf(row)) : ELEMENTS.length) };
      }
      case "board_comments":
        return { item_id: "", author: admin, text: "" };
    }
  }

  /** Changes the given values of a row, or makes a new row. `pinHash`: the hash of the new PIN, if there is one. */
  save(table: AdminTable, key: string | null, values: AdminValues, pinHash: string | null = null): AdminChange {
    return this.transaction(() => {
      switch (table) {
        case "characters":
          return this.saveCharacter(key, values, pinHash);
        case "board_items":
          return this.saveItem(key, values);
        case "board_votes":
          return this.saveVote(key, values);
        case "board_comments":
          return this.saveComment(key, values);
      }
    });
  }

  /** Deletes a row; a post goes with its votes and comments. Returns the posts that look different. */
  delete(table: AdminTable, key: string): number[] {
    return this.transaction(() => {
      switch (table) {
        case "characters":
          if (this.options.devAccounts.has(key)) throw new AdminError("The account of a developer cannot be deleted: somebody else could take its name.");
          this.db.prepare("DELETE FROM characters WHERE name = ?").run(key);
          return [];
        case "board_items": {
          const row = this.item(key);
          if (!row) return [];
          this.db.prepare("DELETE FROM board_items WHERE id = ?").run(row.id);
          this.db.prepare("DELETE FROM board_votes WHERE item_id = ?").run(row.id);
          this.db.prepare("DELETE FROM board_comments WHERE item_id = ?").run(row.id);
          return [row.id];
        }
        case "board_votes": {
          const row = this.vote(key);
          if (!row) return [];
          this.db.prepare("DELETE FROM board_votes WHERE item_id = ? AND voter = ?").run(row.item_id, row.voter);
          return [row.item_id];
        }
        case "board_comments": {
          const row = this.comment(key);
          if (!row) return [];
          this.db.prepare("DELETE FROM board_comments WHERE id = ?").run(row.id);
          return [row.item_id];
        }
      }
    });
  }

  close(): void {
    this.db.close();
  }

  private transaction<T>(work: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  private listRow(table: AdminTable, raw: unknown): { key: string; cells: (string | number)[] } {
    switch (table) {
      case "characters": {
        const row = raw as CharacterRow;
        const progress = this.progressOf(row);
        const playing = this.options.isPlaying(row.name) ? "yes" : "";
        return { key: row.name, cells: [row.name, row.guest ? "guest" : "account", levelOf(progress), progress.coins, progress.mapId, playing, row.total_play_ms, row.updated_at] };
      }
      case "board_items": {
        const row = raw as ItemRow;
        return { key: String(row.id), cells: [row.id, row.tab, row.author, row.title, row.created_at] };
      }
      case "board_votes": {
        const row = raw as VoteRow;
        return { key: `${row.item_id}/${row.voter}`, cells: [row.item_id, row.voter, row.vote, row.weight] };
      }
      case "board_comments": {
        const row = raw as CommentRow;
        return { key: String(row.id), cells: [row.id, row.item_id, row.author, row.text, row.created_at] };
      }
    }
  }

  // ---- characters ----

  private character(name: string): CharacterRow | undefined {
    return this.db.prepare(`SELECT ${CHARACTER_COLUMNS} FROM characters WHERE name = ?`).get(name) as CharacterRow | undefined;
  }

  private progressOf(row: CharacterRow): SavedProgress {
    return parseProgress(row.progress, this.options.fallbackElement());
  }

  private saveCharacter(key: string | null, values: AdminValues, pinHash: string | null): AdminChange {
    const row = key === null ? undefined : this.character(key);
    if (key !== null && !row) throw new AdminError("This character is gone.");
    if (row?.guest && pinHash) throw new AdminError("A guest has no PIN: the player chooses one to save its progress.");

    let name = row?.name ?? "";
    if (!row || (values.name !== undefined && values.name.trim() !== row.name)) {
      if (row?.guest) throw new AdminError("A guest keeps its name until the player saves its progress.");
      if (row && this.options.devAccounts.has(row.name)) throw new AdminError(JOIN_ERROR_TEXT["dev-name"]);
      name = this.newName(values.name ?? "");
    }
    if (!row && !pinHash) throw new AdminError("A new account needs a PIN.");

    const before = row ? this.progressOf(row) : parseProgress("{}", this.options.fallbackElement());
    const progress = this.changeProgress(before, values);
    const json = serializeProgress(progress);
    if (!row) {
      const now = this.now();
      this.insert("INSERT INTO characters (name, pin_hash, progress, created_at, updated_at) VALUES (?, ?, ?, ?, ?)", name, pinHash, json, now, now);
      return { key: name, items: [] };
    }
    this.db.prepare("UPDATE characters SET name = ?, progress = ? WHERE name = ?").run(name, json, row.name);
    if (pinHash) this.db.prepare("UPDATE characters SET pin_hash = ? WHERE name = ?").run(pinHash, name);
    if (name !== row.name) {
      // What it wrote and voted goes along. A vote left by a deleted account with this name makes way.
      this.db.prepare("UPDATE board_items SET author = ? WHERE author = ?").run(name, row.name);
      this.db.prepare("UPDATE board_comments SET author = ? WHERE author = ?").run(name, row.name);
      this.db.prepare("UPDATE OR REPLACE board_votes SET voter = ? WHERE voter = ?").run(name, row.name);
    }
    this.db.prepare("UPDATE board_votes SET weight = ? WHERE voter = ?").run(levelOf(progress), name);
    return { key: name, items: [] };
  }

  private newName(raw: string): string {
    const valid = validateName(raw, []);
    if (!valid.ok) throw new AdminError(JOIN_ERROR_TEXT[valid.error]);
    // Whoever has the name of a developer is one.
    if (isGuestName(valid.name) || this.options.devAccounts.has(valid.name)) throw new AdminError(JOIN_ERROR_TEXT.forbidden);
    if (this.character(valid.name)) throw new AdminError(JOIN_ERROR_TEXT.taken);
    return valid.name;
  }

  private changeProgress(before: SavedProgress, values: AdminValues): SavedProgress {
    const given = <T>(field: string, old: T, read: (value: string) => T): T => (values[field] === undefined ? old : read(values[field]));
    const yes = (field: string, old: boolean) => given(field, old, (v) => choice("characters", field, v, YES_NO) === "yes");

    const styleXp = cloneStyleXp(before.styleXp);
    for (const s of COMBAT_STYLES) {
      for (const e of ELEMENTS) styleXp[s][e] = given(xpField(e, s), styleXp[s][e], (v) => number("characters", xpField(e, s), v));
    }
    const style = given("style", before.style ?? "melee", (v) => choice("characters", "style", v, COMBAT_STYLES));
    const { quests: oldQuests, bank: oldBank, equipment: oldEquipment, ...rest } = before;
    const quests = given("quests", oldQuests, readQuests);
    const bank = given("bank", oldBank, readBank);
    const equipment = given("equipment", oldEquipment ?? {}, readEquipment);
    const progress: SavedProgress = {
      ...rest,
      ...(quests ? { quests } : {}),
      ...(bank ? { bank } : {}),
      ...(Object.keys(equipment).length > 0 ? { equipment } : {}),
      ...this.changePlace(before, values),
      styleXp,
      ...(style !== "melee" ? { style } : {}),
      unlockedSpells: given("unlocked_spells", before.unlockedSpells, readSpells),
      element: given("element", before.element, (v) => choice("characters", "element", v, ELEMENTS)),
      health: given("health", before.health, (v) => (v.trim() === "" ? null : number("characters", "health", v, { aboveZero: true }))),
      coins: given("coins", before.coins, (v) => number("characters", "coins", v, { whole: true })),
      inventory: given("inventory", before.inventory, readInventory),
      teleportUnlocked: yes("teleport_unlocked", before.teleportUnlocked),
      scrollBought: yes("scroll_bought", before.scrollBought),
    };
    // Exactly what would be read back later: some items only exist with their quest.
    const read = parseProgress(serializeProgress(progress), progress.element);
    if (JSON.stringify(read.inventory) !== JSON.stringify(progress.inventory)) {
      throw new AdminError("The inventory has an item of Forty Paces, but the character is not at the step of that item. Take it out too, or change the quest.");
    }
    return read;
  }

  private changePlace(before: SavedProgress, values: AdminValues): Pick<SavedProgress, "mapId" | "position"> {
    const mapId = values.map ?? before.mapId;
    if (!isMapId(mapId)) throw new AdminError("Map: this map does not exist.");
    if (values.x === undefined && values.y === undefined) return { mapId, position: mapId === before.mapId ? before.position : null };
    const x = (values.x ?? String(before.position?.x ?? "")).trim();
    const y = (values.y ?? String(before.position?.y ?? "")).trim();
    if (x === "" && y === "") return { mapId, position: null };
    if (x === "" || y === "") throw new AdminError("Fill in both x and y, or neither.");
    const position = { x: number("characters", "x", x), y: number("characters", "y", y) };
    if (!this.options.validPlace(mapId, position.x, position.y)) throw new AdminError("Nobody can stand at this place on this map.");
    return { mapId, position };
  }

  // ---- the dev board ----

  private item(key: string): ItemRow | undefined {
    return this.db.prepare("SELECT * FROM board_items WHERE id = ?").get(rowId(key)) as ItemRow | undefined;
  }

  private vote(key: string): VoteRow | undefined {
    const slash = key.indexOf("/");
    return this.db.prepare("SELECT * FROM board_votes WHERE item_id = ? AND voter = ?").get(rowId(key.slice(0, slash)), key.slice(slash + 1)) as VoteRow | undefined;
  }

  private comment(key: string): CommentRow | undefined {
    return this.db.prepare("SELECT * FROM board_comments WHERE id = ?").get(rowId(key)) as CommentRow | undefined;
  }

  private saveItem(key: string | null, values: AdminValues): AdminChange {
    const row = key === null ? undefined : this.item(key);
    if (key !== null && !row) throw new AdminError("This post is gone.");
    const tab = choice("board_items", "tab", values.tab ?? row?.tab ?? "", BOARD_TABS);
    const author = this.account("Author", values.author, row?.author);
    const title = values.title === undefined && row ? row.title : cleanBoardTitle(values.title ?? "");
    if (!title) throw new AdminError("Give it a title.");
    const text = values.text === undefined && row ? row.text : cleanBoardText(values.text ?? "", BOARD_TEXT_MAX);
    if (row) this.db.prepare("UPDATE board_items SET tab = ?, author = ?, title = ?, text = ? WHERE id = ?").run(tab, author, title, text, row.id);
    const saved = row?.id ?? this.insert("INSERT INTO board_items (tab, author, title, text, created_at) VALUES (?, ?, ?, ?, ?)", tab, author, title, text, this.now());
    return { key: String(saved), items: [saved] };
  }

  private saveVote(key: string | null, values: AdminValues): AdminChange {
    const row = key === null ? undefined : this.vote(key);
    if (key !== null && !row) throw new AdminError("This vote is gone.");
    const itemId = this.postId(values.item_id, row?.item_id);
    const voter = this.account("Voter", values.voter, row?.voter);
    const vote = Number(choice("board_votes", "vote", values.vote ?? String(row?.vote ?? ""), ["1", "-1"]));
    const weight = values.weight === undefined && row ? row.weight : number("board_votes", "weight", values.weight ?? "", { whole: true });
    const newKey = `${itemId}/${voter}`;
    if (newKey !== key && this.vote(newKey)) throw new AdminError("This player already has a vote on this post.");
    if (row) this.db.prepare("DELETE FROM board_votes WHERE item_id = ? AND voter = ?").run(row.item_id, row.voter);
    this.insert("INSERT INTO board_votes (item_id, voter, vote, weight) VALUES (?, ?, ?, ?)", itemId, voter, vote, weight);
    return { key: newKey, items: [...new Set([row?.item_id ?? itemId, itemId])] };
  }

  private saveComment(key: string | null, values: AdminValues): AdminChange {
    const row = key === null ? undefined : this.comment(key);
    if (key !== null && !row) throw new AdminError("This comment is gone.");
    const itemId = this.postId(values.item_id, row?.item_id);
    const author = this.account("Author", values.author, row?.author);
    const text = values.text === undefined && row ? row.text : cleanBoardText(values.text ?? "", BOARD_COMMENT_MAX);
    if (!text) throw new AdminError("A comment needs a text.");
    if (row) this.db.prepare("UPDATE board_comments SET item_id = ?, author = ?, text = ? WHERE id = ?").run(itemId, author, text, row.id);
    const saved = row?.id ?? this.insert("INSERT INTO board_comments (item_id, author, text, created_at) VALUES (?, ?, ?, ?)", itemId, author, text, this.now());
    return { key: String(saved), items: [...new Set([row?.item_id ?? itemId, itemId])] };
  }

  private insert(sql: string, ...values: SQLInputValue[]): number {
    return Number(this.db.prepare(sql).run(...values).lastInsertRowid);
  }

  /** The name of an account that exists. The one that was there already may be of a deleted account. */
  private account(label: string, value: string | undefined, old: string | undefined): string {
    const name = value?.trim() ?? old ?? "";
    if (name === old) return name;
    const row = this.character(name);
    if (!row || row.guest) throw new AdminError(`${label}: there is no account with this name.`);
    return name;
  }

  /** The id of a post that exists. */
  private postId(value: string | undefined, old: number | undefined): number {
    if (value === undefined && old !== undefined) return old;
    const row = this.item((value ?? "").trim());
    if (!row) throw new AdminError("There is no post with this id.");
    return row.id;
  }
}

function levelOf(progress: SavedProgress): number {
  return styleTotalLevel(progress.styleXp);
}

function characterValues(name: string, progress: SavedProgress): AdminValues {
  return {
    name,
    coins: String(progress.coins),
    health: progress.health === null ? "" : String(progress.health),
    element: progress.element,
    style: progress.style ?? "melee",
    ...Object.fromEntries(COMBAT_STYLES.flatMap((s) => ELEMENTS.map((e) => [xpField(e, s), String(progress.styleXp[s][e])]))),
    unlocked_spells: progress.unlockedSpells.join(","),
    map: progress.mapId,
    x: progress.position ? String(progress.position.x) : "",
    y: progress.position ? String(progress.position.y) : "",
    teleport_unlocked: progress.teleportUnlocked ? "yes" : "no",
    scroll_bought: progress.scrollBought ? "yes" : "no",
    inventory: JSON.stringify(progress.inventory),
    equipment: JSON.stringify(progress.equipment ?? {}),
    quests: JSON.stringify(progress.quests ?? {}),
    bank: progress.bank ? JSON.stringify(progress.bank) : "",
  };
}

function shorten(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
}

function asValues(row: object | undefined): AdminValues | null {
  return row ? Object.fromEntries(Object.entries(row).map(([name, value]) => [name, String(value)])) : null;
}

/** An id from a key; 0 (no row has it) when it is not a number. */
function rowId(key: string): number {
  return /^\d{1,15}$/.test(key) ? Number(key) : 0;
}

function labelOf(table: AdminTable, field: string): string {
  return ADMIN_FIELDS[table].find((f) => f.name === field)?.label ?? field;
}

/** Reads a number from 0 (or above it), with or without a fraction. */
function number(table: AdminTable, field: string, value: string, { whole = false, aboveZero = false } = {}): number {
  const n = value.trim() === "" ? NaN : Number(value);
  if (!Number.isFinite(n) || n > NUMBER_MAX || n < 0 || (aboveZero && n === 0) || (whole && !Number.isInteger(n))) {
    throw new AdminError(`${labelOf(table, field)}: fill in a ${whole ? "whole " : ""}number ${aboveZero ? "above 0" : "from 0"}.`);
  }
  return n;
}

function choice<T extends string>(table: AdminTable, field: string, value: string, options: readonly T[]): T {
  const found = options.find((o) => o === value);
  if (!found) throw new AdminError(`${labelOf(table, field)}: choose one of ${options.join(", ")}.`);
  return found;
}

function readSpells(value: string): Element[] {
  const spells = value.split(",").flatMap((s) => s.trim() || []);
  if (!spells.every(isElement)) throw new AdminError("Unlocked spells: there is no such spell.");
  return ELEMENTS.filter((e) => spells.includes(e));
}

function readJson(label: string, value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    throw new AdminError(`${label}: this is not valid JSON.`);
  }
}

function readInventory(value: string): Inventory {
  const items = readJson("Inventory", value);
  if (!Array.isArray(items) || items.length > INVENTORY_SLOTS) throw new AdminError(`Inventory: fill in a list of at most ${INVENTORY_SLOTS} items.`);
  const wrong = items.find((item) => item !== null && !isItemType(item));
  if (wrong !== undefined) throw new AdminError(`Inventory: ${shorten(JSON.stringify(wrong), 40)} is not an item.`);
  return emptyInventory().map((_, i) => (items[i] as Inventory[number] | undefined) ?? null);
}

function readEquipment(value: string): Equipment {
  const raw = readJson("Equipment", value);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new AdminError("Equipment: fill in {} or the item per slot.");
  const equipment = parseEquipment(raw);
  const wrong = Object.keys(raw).find((slot) => !(slot in equipment));
  if (wrong !== undefined) throw new AdminError(`Equipment: this item cannot be worn at ${shorten(JSON.stringify(wrong), 40)}.`);
  return equipment;
}

function readBank(value: string): Bank | undefined {
  if (value.trim() === "") return undefined;
  const items = readJson("Bank", value);
  if (!Array.isArray(items) || items.length > BANK_MAX_SLOTS) throw new AdminError(`Bank: fill in nothing, or a list of at most ${BANK_MAX_SLOTS} items.`);
  const wrong = items.find((item) => item !== null && !isItemType(item));
  if (wrong !== undefined) throw new AdminError(`Bank: ${shorten(JSON.stringify(wrong), 40)} is not an item.`);
  return parseBank(items) ?? undefined;
}

function readQuests(value: string): SavedProgress["quests"] {
  const raw = readJson("Quests", value);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new AdminError("Quests: fill in {} or the state of the quests.");
  if (Object.keys(raw).length === 0) return undefined;
  const quests = parseQuests(raw);
  if (!quests || Object.keys(raw).some((name) => !Object.hasOwn(quests, name))) throw new AdminError("Quests: this is not a valid state of the quests.");
  return quests;
}

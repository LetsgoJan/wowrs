import { JOIN_ERROR_TEXT, validatePin, type AdminReply, type AdminRequest, type AdminTable, type AdminValues } from "@prymoris/shared";
import { AdminError } from "./adminError";
import type { AdminTables } from "./adminTables";
import type { Characters } from "./characters";
import type { PinHasher } from "./pins";

/** A value in the log is cut off after this many characters. */
const LOG_VALUE_MAX = 100;

export interface AdminEvents {
  send(id: string, reply: AdminReply): void;
  /** The character of connection `id` is changed and the player plays on with it; `newName` when it has another name. */
  onChanged(id: string, newName: string | null): void;
  /** The character of connection `id` is deleted: it cannot play on. */
  onDeleted(id: string): void;
  /** Posts on the dev board that look different now. */
  onItems(items: readonly number[]): void;
  log(line: string): void;
}

/**
 * Answers the messages of the admin window (see Admin in docs/DESIGN.md). Only for the accounts of
 * developers, after they gave their PIN again on this connection. A character that is in the game is
 * saved before it is shown or changed, and goes on with the change right away: otherwise the next
 * save would undo it.
 */
export class AdminDesk {
  private tables: AdminTables;
  private characters: Characters;
  private pins: PinHasher;
  private events: AdminEvents;
  /** The connections that gave their PIN. */
  private unlocked = new Set<string>();

  constructor(tables: AdminTables, characters: Characters, pins: PinHasher, events: AdminEvents) {
    this.tables = tables;
    this.characters = characters;
    this.pins = pins;
    this.events = events;
  }

  async handle(id: string, msg: AdminRequest, ip: string): Promise<void> {
    const admin = this.adminOf(id);
    if (admin === null) return;
    const send = (reply: AdminReply) => this.events.send(id, reply);
    if (msg.type === "adminUnlock") {
      const checked = await this.characters.checkPin(id, msg.pin, ip);
      if (!checked) return;
      if (checked.error) {
        send({ type: "adminError", text: JOIN_ERROR_TEXT[checked.error] });
        return;
      }
      this.unlocked.add(id);
      this.events.log(`admin ${admin}: unlocked`);
      send({ type: "adminUnlocked" });
      return;
    }
    if (!this.unlocked.has(id)) {
      send({ type: "adminLocked" });
      return;
    }
    try {
      switch (msg.type) {
        case "adminList":
          send({ type: "adminRows", table: msg.table, search: msg.search, page: msg.page, ...(msg.sort ? { sort: msg.sort } : {}), ...this.tables.list(msg.table, msg.search, msg.page, msg.sort) });
          break;
        case "adminOpen": {
          if (msg.key !== null) this.saveNow(msg.table, msg.key);
          const values = msg.key === null ? this.tables.blank(msg.table, admin) : this.tables.open(msg.table, msg.key);
          if (!values) throw new AdminError("This row is gone.");
          send({ type: "adminRow", table: msg.table, key: msg.key, values });
          break;
        }
        case "adminSave": {
          const { pin, ...values } = msg.values;
          let pinHash: string | null = null;
          if (pin) {
            const error = validatePin(pin);
            if (error) throw new AdminError(JOIN_ERROR_TEXT[error]);
            pinHash = await this.pins.hash(pin);
            if (!this.unlocked.has(id)) return; // it left meanwhile
          }
          const key = this.save(msg.table, msg.key, values, pinHash);
          const what = [...Object.entries(values).map(([field, value]) => `${field}=${logged(value)}`), ...(pinHash ? ["a new PIN"] : [])];
          this.events.log(`admin ${admin}: ${msg.key === null ? "created" : "changed"} ${msg.table} ${logged(msg.key ?? key)}: ${what.join(", ")}`);
          send({ type: "adminSaved", table: msg.table, key });
          break;
        }
        case "adminDelete":
          this.delete(msg.table, msg.key);
          this.events.log(`admin ${admin}: deleted ${msg.table} ${logged(msg.key)}`);
          send({ type: "adminDeleted", table: msg.table });
          break;
      }
    } catch (err) {
      if (!(err instanceof AdminError)) throw err;
      send({ type: "adminError", text: err.message });
    }
  }

  /** The name of the admin that plays on this connection, or null when it is not one. */
  adminOf(id: string): string | null {
    const name = this.characters.accountOf(id);
    return name !== null && this.characters.devAccounts.has(name) ? name : null;
  }

  /** A connection closed. */
  leave(id: string): void {
    this.unlocked.delete(id);
  }

  /** The connection that plays this character now, after saving how it is. */
  private saveNow(table: AdminTable, key: string): string | undefined {
    const player = table === "characters" ? this.characters.connectionOf(key) : undefined;
    if (player !== undefined) this.characters.saveAll([player]);
    return player;
  }

  private save(table: AdminTable, key: string | null, values: AdminValues, pinHash: string | null): string {
    const player = key === null ? undefined : this.saveNow(table, key);
    const change = this.tables.save(table, key, values, pinHash);
    if (player !== undefined) {
      // Only another PIN: the player does not have to notice.
      if (Object.keys(values).length > 0) this.characters.reload(player, change.key);
      this.events.onChanged(player, change.key === key ? null : change.key);
    }
    this.events.onItems(change.items);
    return change.key;
  }

  private delete(table: AdminTable, key: string): void {
    const items = this.tables.delete(table, key);
    const player = table === "characters" ? this.characters.connectionOf(key) : undefined;
    if (player !== undefined) {
      this.characters.remove(player);
      this.events.onDeleted(player);
    }
    this.events.onItems(items);
  }
}

/** A value on one line of the log. */
function logged(value: string): string {
  const text = JSON.stringify(value);
  return text.length <= LOG_VALUE_MAX ? text : `${text.slice(0, LOG_VALUE_MAX)}…`;
}

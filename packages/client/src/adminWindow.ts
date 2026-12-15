import {
  ADMIN_FIELDS,
  ADMIN_LIST,
  ADMIN_SEARCH_MAX,
  MAX_PIN_LENGTH,
  type AdminField,
  type AdminReply,
  type AdminRequest,
  type AdminTable,
  type AdminValues,
} from "@wowrs/shared";
import { cellText, changedValues, hasNextPage, pageText } from "./adminText";
import { button, element } from "./dom";

/**
 * The admin window (see Admin in docs/DESIGN.md), opened from the menu by developers: a tab per table
 * with a list of its rows, and a form to change, create or delete one. The server checks everything.
 */

type View = "unlock" | "list" | "row";

/** Waits this long after typing in the search field before it asks (ms). */
const SEARCH_DELAY_MS = 300;

export class AdminWindow {
  private root = document.querySelector<HTMLElement>("#admin")!;
  private tabs = [...this.root.querySelectorAll<HTMLButtonElement>("[data-admin-table]")];
  private message = this.root.querySelector<HTMLElement>("#admin-message")!;
  private views: Record<View, HTMLElement> = {
    unlock: this.root.querySelector<HTMLElement>("#admin-unlock")!,
    list: this.root.querySelector<HTMLElement>("#admin-list")!,
    row: this.root.querySelector<HTMLElement>("#admin-row")!,
  };
  private pin = this.root.querySelector<HTMLInputElement>("#admin-pin")!;
  private search = this.root.querySelector<HTMLInputElement>("#admin-search")!;
  private rows = this.root.querySelector<HTMLElement>("#admin-rows")!;
  private pages = this.root.querySelector<HTMLElement>("#admin-pages")!;
  private form = this.views.row as HTMLFormElement;
  private fields = this.root.querySelector<HTMLElement>("#admin-fields")!;
  private rowTitle = this.root.querySelector<HTMLElement>("#admin-row-title")!;
  private deleteButton = this.root.querySelector<HTMLButtonElement>("#admin-delete")!;

  private send: (message: AdminRequest) => void;
  private unlocked = false;
  private table: AdminTable = "characters";
  private page = 0;
  private view: View = "unlock";
  /** The row in the form (null: a new one), and its values as the server sent them. */
  private key: string | null = null;
  private original: AdminValues = {};
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(send: (message: AdminRequest) => void) {
    this.send = send;
    this.pin.maxLength = MAX_PIN_LENGTH;
    this.search.maxLength = ADMIN_SEARCH_MAX;
    this.views.unlock.addEventListener("submit", (e) => {
      e.preventDefault();
      this.tell("");
      this.send({ type: "adminUnlock", pin: this.pin.value });
    });
    for (const tab of this.tabs) {
      tab.addEventListener("click", () => {
        this.table = tab.dataset.adminTable as AdminTable;
        this.search.value = "";
        this.showList();
      });
    }
    this.search.addEventListener("input", () => {
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.page = 0;
        this.askList();
      }, SEARCH_DELAY_MS);
    });
    this.root.querySelector("#admin-new")!.addEventListener("click", () => this.openRow(null));
    this.root.querySelector("#admin-back")!.addEventListener("click", () => this.showList(false));
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.save();
    });
    let sure = false;
    this.deleteButton.addEventListener("click", () => {
      if (!sure) {
        sure = true;
        this.deleteButton.textContent = "Delete it for good?";
        return;
      }
      if (this.key !== null) this.send({ type: "adminDelete", table: this.table, key: this.key });
    });
    this.resetDelete = () => {
      sure = false;
      this.deleteButton.textContent = "Delete";
    };
  }

  /** The window was opened from the menu. */
  opened(): void {
    if (!this.unlocked) this.show("unlock");
    else if (this.view === "list") this.askList();
  }

  /** Another player, or none: it asks for the PIN again. */
  reset(): void {
    this.unlocked = false;
    this.pin.value = "";
    this.rows.replaceChildren();
    this.fields.replaceChildren();
    this.show("unlock");
  }

  receive(msg: AdminReply): void {
    switch (msg.type) {
      case "adminLocked":
        this.unlocked = false;
        this.show("unlock");
        break;
      case "adminUnlocked":
        this.unlocked = true;
        this.pin.value = "";
        this.showList();
        break;
      case "adminRows":
        if (this.view === "list" && msg.table === this.table && msg.page === this.page && msg.search === this.search.value.trim()) this.drawList(msg);
        break;
      case "adminRow":
        if (this.view === "row" && msg.table === this.table && msg.key === this.key) this.drawRow(msg.values);
        break;
      case "adminSaved":
        if (msg.table !== this.table) break;
        this.openRow(msg.key);
        this.tell("Saved.", true);
        break;
      case "adminDeleted":
        if (msg.table !== this.table) break;
        this.showList(false);
        this.tell("Deleted.", true);
        break;
      case "adminError":
        this.tell(msg.text);
        break;
    }
  }

  private resetDelete: () => void;

  private tell(text: string, good = false): void {
    this.message.textContent = text;
    this.message.classList.toggle("good", good);
  }

  private show(view: View): void {
    this.view = view;
    this.tell("");
    for (const [name, el] of Object.entries(this.views)) el.hidden = name !== view;
    for (const tab of this.tabs) {
      tab.hidden = view === "unlock";
      tab.setAttribute("aria-selected", String(tab.dataset.adminTable === this.table));
    }
  }

  /** The list of the table: from the first page, or as it was. */
  private showList(fromStart = true): void {
    if (fromStart) {
      this.page = 0;
      this.rows.replaceChildren();
    }
    this.show("list");
    this.askList();
  }

  private askList(): void {
    this.send({ type: "adminList", table: this.table, search: this.search.value.trim(), page: this.page });
  }

  private turnPage(change: 1 | -1): void {
    this.page += change;
    this.askList();
  }

  private drawList({ rows, total }: Extract<AdminReply, { type: "adminRows" }>): void {
    const columns = ADMIN_LIST[this.table];
    const head = element("tr", "", ...columns.map((c) => element("th", "", c.label)));
    const body = rows.map((row) => {
      const tr = element("tr", "", ...row.cells.map((cell, i) => element("td", "", cellText(cell, columns[i]?.kind))));
      tr.tabIndex = 0;
      tr.addEventListener("click", () => this.openRow(row.key));
      tr.addEventListener("keydown", (e) => {
        if (e.key === "Enter") this.openRow(row.key);
      });
      return tr;
    });
    this.rows.replaceChildren(element("table", "", element("thead", "", head), element("tbody", "", ...body)));
    this.pages.replaceChildren(
      ...(this.page > 0 ? [button("help-link", "‹ Previous", () => this.turnPage(-1))] : []),
      element("span", "", pageText(this.page, total)),
      ...(hasNextPage(this.page, total) ? [button("help-link", "Next ›", () => this.turnPage(1))] : []),
    );
  }

  private openRow(key: string | null): void {
    this.show("row");
    this.key = key;
    this.original = {};
    this.fields.replaceChildren();
    this.rowTitle.textContent = key === null ? "New row" : key;
    this.deleteButton.hidden = key === null;
    this.resetDelete();
    this.send({ type: "adminOpen", table: this.table, key });
  }

  private drawRow(values: AdminValues): void {
    this.original = values;
    const fields = ADMIN_FIELDS[this.table].filter((f) => f.edit || this.key !== null);
    this.fields.replaceChildren(...fields.flatMap((field) => this.fieldRow(field, values[field.name] ?? "")));
  }

  /** The label of a field and its input (or its value, when it cannot be changed). */
  private fieldRow(field: AdminField, value: string): HTMLElement[] {
    const id = `admin-field-${field.name}`;
    const label = element("label", "", field.label);
    label.htmlFor = id;
    let input: HTMLElement;
    if (!field.edit) {
      input = element("output", "", cellText(value, field.kind === "time" ? "time" : undefined));
    } else if (field.kind === "choice") {
      const select = element("select", "", ...(field.options ?? []).map((o) => new Option(o, o, false, o === value)));
      input = select;
    } else if (field.kind === "flags") {
      const on = value.split(",");
      input = element(
        "div",
        "admin-flags",
        ...(field.options ?? []).map((o) => {
          const box = element("input");
          box.type = "checkbox";
          box.value = o;
          box.checked = on.includes(o);
          return element("label", "", box, o);
        }),
      );
    } else if (field.kind === "area" || field.kind === "json") {
      const area = element("textarea");
      area.rows = field.kind === "json" ? 3 : 6;
      area.value = value;
      area.spellcheck = field.kind === "area";
      input = area;
    } else {
      const text = element("input");
      text.value = value;
      text.autocomplete = field.kind === "pin" ? "new-password" : "off";
      if (field.kind === "pin") text.type = "password";
      if (field.kind === "number") text.inputMode = "decimal";
      text.spellcheck = false;
      input = text;
    }
    if (field.max !== undefined && (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)) input.maxLength = field.max;
    input.id = id;
    input.dataset.field = field.name;
    const cell = element("div", "", input, ...(field.note ? [element("small", "", field.note)] : []));
    return [label, cell];
  }

  /** The values in the form. */
  private values(): AdminValues {
    const values: AdminValues = {};
    for (const el of this.fields.querySelectorAll<HTMLElement>("[data-field]")) {
      const name = el.dataset.field!;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) values[name] = el.value;
      else if (el.classList.contains("admin-flags")) values[name] = [...el.querySelectorAll<HTMLInputElement>("input:checked")].map((box) => box.value).join(",");
    }
    return values;
  }

  private save(): void {
    const values = this.key === null ? this.values() : changedValues(this.original, this.values());
    if (Object.keys(values).length === 0) {
      this.tell("Nothing is changed.");
      return;
    }
    this.tell("");
    this.send({ type: "adminSave", table: this.table, key: this.key, values });
  }
}

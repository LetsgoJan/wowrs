import {
  ADMIN_CREW_AVERAGES,
  ADMIN_FIELDS,
  ADMIN_LIST,
  ADMIN_SEARCH_MAX,
  ADMIN_VIEW_ONLY,
  MAX_PIN_LENGTH,
  type AdminField,
  type AdminReply,
  type AdminRequest,
  type AdminSort,
  type AdminTable,
  type AdminValues,
} from "@prymoris/shared";
import { cellText, changedValues, hasNextPage, headText, nextSort, pageText, sameSort } from "./adminText";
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
  private averages = this.root.querySelector<HTMLElement>("#admin-averages")!;
  private pages = this.root.querySelector<HTMLElement>("#admin-pages")!;
  private form = this.views.row as HTMLFormElement;
  private fields = this.root.querySelector<HTMLElement>("#admin-fields")!;
  private rowTitle = this.root.querySelector<HTMLElement>("#admin-row-title")!;
  private deleteButton = this.root.querySelector<HTMLButtonElement>("#admin-delete")!;
  private newButton = this.root.querySelector<HTMLButtonElement>("#admin-new")!;
  private saveButton = this.root.querySelector<HTMLButtonElement>("#admin-save")!;

  private send: (message: AdminRequest) => void;
  private unlocked = false;
  private table: AdminTable = "characters";
  private page = 0;
  /** The order of the list; none: the last saved or newest first. */
  private sort: AdminSort | undefined;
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
        this.sort = undefined;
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
    this.newButton.addEventListener("click", () => this.openRow(null));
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
    this.averages.replaceChildren();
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
        if (this.view === "list" && msg.table === this.table && msg.page === this.page && msg.search === this.search.value.trim() && sameSort(msg.sort, this.sort)) {
          this.drawList(msg);
        }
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
    // Some tables can only be looked at and deleted from.
    const viewOnly = ADMIN_VIEW_ONLY.includes(this.table);
    this.newButton.hidden = viewOnly;
    this.saveButton.hidden = viewOnly;
  }

  /** The list of the table: from the first page, or as it was. */
  private showList(fromStart = true): void {
    if (fromStart) {
      this.page = 0;
      this.rows.replaceChildren();
      this.averages.replaceChildren();
    }
    this.show("list");
    this.askList();
  }

  private askList(): void {
    this.send({ type: "adminList", table: this.table, search: this.search.value.trim(), page: this.page, ...(this.sort ? { sort: this.sort } : {}) });
  }

  private turnPage(change: 1 | -1): void {
    this.page += change;
    this.askList();
  }

  private drawList({ rows, total, averages }: Extract<AdminReply, { type: "adminRows" }>): void {
    const columns = ADMIN_LIST[this.table];
    const head = element(
      "tr",
      "",
      ...columns.map((c, i) => {
        const th = element("th", "", button("", headText(c.label, i, this.sort), () => this.sortOn(i)));
        th.setAttribute("aria-sort", this.sort?.column === i ? (this.sort.desc ? "descending" : "ascending") : "none");
        return th;
      }),
    );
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
    this.averages.replaceChildren(...(averages ? this.averagesTable(averages) : []));
    this.pages.replaceChildren(
      ...(this.page > 0 ? [button("help-link", "‹ Previous", () => this.turnPage(-1))] : []),
      element("span", "", pageText(this.page, total)),
      ...(hasNextPage(this.page, total) ? [button("help-link", "Next ›", () => this.turnPage(1))] : []),
    );
  }

  /** The averages per crew job, above the sessions. */
  private averagesTable(averages: string[][]): HTMLElement[] {
    const head = element("tr", "", ...ADMIN_CREW_AVERAGES.map((c) => element("th", "", c.label)));
    const body = averages.map((cells) => element("tr", "", ...cells.map((cell, i) => element("td", "", cellText(cell, ADMIN_CREW_AVERAGES[i]?.kind)))));
    return [
      element("h3", "", "Average per job"),
      element("table", "", element("thead", "", head), element("tbody", "", ...body)),
      element("small", "", "Per player, of all sessions without a helper of the server. Longer sessions count for more. Best: a player that was there for at least a minute."),
      element("h3", "", "Sessions"),
    ];
  }

  /** A click on the head of a column: sort on it, or the other way; from the first page. */
  private sortOn(column: number): void {
    this.sort = nextSort(this.sort, column, ADMIN_LIST[this.table][column]?.kind);
    this.page = 0;
    this.askList();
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
      input = element("output", "", cellText(value, field.kind));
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

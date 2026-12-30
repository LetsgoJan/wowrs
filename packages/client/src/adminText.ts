import { ADMIN_PAGE_SIZE, type AdminColumn, type AdminFieldKind, type AdminSort, type AdminValues } from "@prymoris/shared";

/**
 * What the admin window shows of a value: a time as a date and time of this computer, a duration in hours and minutes, a short one
 * in minutes and seconds, and a number with a comma per thousand.
 */
export function cellText(value: string, kind?: AdminFieldKind): string {
  if (kind !== "time" && kind !== "duration" && kind !== "short" && kind !== "number") return value;
  const ms = Number(value);
  if (value === "" || !Number.isFinite(ms)) return value;
  if (kind === "number") return ms.toLocaleString("en-US");
  if (kind === "short") {
    const seconds = Math.round(ms / 1000);
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  }
  if (kind === "duration") {
    const minutes = Math.floor(ms / 60_000);
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }
  return new Date(ms).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

/** Which rows of how many this page shows, e.g. "26–50 of 312". */
export function pageText(page: number, total: number): string {
  if (total === 0) return "No rows";
  const first = page * ADMIN_PAGE_SIZE + 1;
  const last = Math.min(total, (page + 1) * ADMIN_PAGE_SIZE);
  return `${first}–${last} of ${total.toLocaleString("en-US")}`;
}

/** Is there a page after this one? */
export function hasNextPage(page: number, total: number): boolean {
  return (page + 1) * ADMIN_PAGE_SIZE < total;
}

/** The values that were changed in the form; a PIN only when one is filled in. */
export function changedValues(original: AdminValues, current: AdminValues): AdminValues {
  return Object.fromEntries(Object.entries(current).filter(([name, value]) => (name === "pin" ? value !== "" : value !== (original[name] ?? ""))));
}

/**
 * The order after a click on the head of a column: ascending on a new column (descending for times, durations and numbers:
 * the newest, longest or most first), the other way on the same column.
 */
export function nextSort(current: AdminSort | undefined, column: number, kind?: AdminColumn["kind"]): AdminSort {
  if (current?.column === column) return { column, desc: !current.desc };
  return { column, desc: kind !== undefined };
}

/** The head of a column, with an arrow when the list is sorted on it. */
export function headText(label: string, column: number, sort: AdminSort | undefined): string {
  return sort?.column === column ? `${label} ${sort.desc ? "▼" : "▲"}` : label;
}

/** Are these the same order (both none, or the same column and direction)? */
export function sameSort(a: AdminSort | undefined, b: AdminSort | undefined): boolean {
  return a?.column === b?.column && a?.desc === b?.desc;
}

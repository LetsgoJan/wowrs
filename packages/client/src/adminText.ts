import { ADMIN_PAGE_SIZE, type AdminFieldKind, type AdminValues } from "@wowrs/shared";

/** What the admin window shows of a value: a time as a date and time of this computer, a duration in hours and minutes. */
export function cellText(value: string, kind?: AdminFieldKind): string {
  if (kind !== "time" && kind !== "duration") return value;
  const ms = Number(value);
  if (value === "" || !Number.isFinite(ms)) return value;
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

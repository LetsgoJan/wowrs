/** A choice between yes and no that the browser remembers, such as a check mark in the settings. */

export type ChoiceStorage = Pick<Storage, "getItem" | "setItem">;

export function loadChoice(storage: () => ChoiceStorage, key: string, fallback: boolean): boolean {
  try {
    const saved = storage().getItem(key);
    return saved === null ? fallback : saved === "yes";
  } catch {
    return fallback; // the browser blocks storage
  }
}

export function saveChoice(storage: () => ChoiceStorage, key: string, value: boolean): void {
  try {
    storage().setItem(key, value ? "yes" : "no");
  } catch {
    // The browser blocks storage: it only lasts as long as this visit.
  }
}

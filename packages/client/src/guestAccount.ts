/** The guest this browser played as, so "Play as guest" goes on with the same character. */
export interface SavedGuest {
  name: string;
  /** The secret the server knows the guest by. */
  token: string;
}

const KEY = "prymoris-guest";

type GuestStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function loadGuest(storage: () => GuestStorage): SavedGuest | null {
  try {
    const guest = JSON.parse(storage().getItem(KEY) ?? "null") as Partial<SavedGuest> | null;
    return typeof guest?.name === "string" && typeof guest.token === "string" ? { name: guest.name, token: guest.token } : null;
  } catch {
    return null; // not readable, or the browser blocks storage
  }
}

/** Remembers the guest, or forgets it (null: it is an account now). */
export function saveGuest(storage: () => GuestStorage, guest: SavedGuest | null): void {
  try {
    if (guest) storage().setItem(KEY, JSON.stringify({ name: guest.name, token: guest.token }));
    else storage().removeItem(KEY);
  } catch {
    // The browser blocks storage: the guest only lasts as long as this visit.
  }
}

/** Why a new PIN cannot be sent yet, or null. The server checks everything else. */
export function repeatError(pin: string, repeat: string): string | null {
  return pin === repeat ? null : "The PINs are not the same.";
}

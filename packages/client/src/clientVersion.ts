/**
 * After a deploy the server serves a newer client: a page that is still open then reloads itself
 * (see Hosting in docs/HOSTING.md). A built client is known by the name of its script, which Vite
 * gives a hash of its contents ("/assets/index-CnVIQ2bc.js"); in development there is no such name.
 */

/** The script of the client a page loads, or null when it has none from a build. */
export function clientScript(html: string): string | null {
  return /<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/.exec(html)?.[1] ?? null;
}

/** The script of this client, from its own module URL; null in development. */
export function ownClientScript(moduleUrl: string): string | null {
  try {
    const path = new URL(moduleUrl).pathname;
    return /^\/assets\/[^/]+\.js$/.test(path) ? path : null;
  } catch {
    return null;
  }
}

/** Is the client the server serves another one than this one? Unknown (null) is never outdated. */
export function isOutdated(own: string | null, served: string | null): boolean {
  return own !== null && served !== null && own !== served;
}

/** The script of the client the server serves now: null if it has none, undefined if it cannot be reached. */
export async function servedClientScript(fetchPage: () => Promise<Response>): Promise<string | null | undefined> {
  try {
    const response = await fetchPage();
    return response.ok ? clientScript(await response.text()) : undefined;
  } catch {
    return undefined;
  }
}

const KEY = "prymoris-updated";
type NoteStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** Where the title screen opens after the reload: the menu (guests) or the form to log in. */
export type UpdatedView = "menu" | "login";

/** Notes, before reloading, that the game was updated, so the reloaded page can say so. */
export function noteUpdate(storage: () => NoteStorage, view: UpdatedView): void {
  try {
    storage().setItem(KEY, view);
  } catch {
    // The browser blocks storage: the reloaded page just shows the title screen.
  }
}

/** The note of an update, once (it is forgotten), or null. */
export function takeUpdateNote(storage: () => NoteStorage): UpdatedView | null {
  try {
    const view = storage().getItem(KEY);
    storage().removeItem(KEY);
    return view === "menu" || view === "login" ? view : null;
  } catch {
    return null;
  }
}

export const UPDATED_TEXT = "The game was updated.";

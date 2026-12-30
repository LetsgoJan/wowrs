import { CHAT_HISTORY, CHAT_INTERVAL_MS, CHAT_TOO_FAST, cleanChatText, deathLine, type ChatLine, type Element } from "@prymoris/shared";
import type { ChatStore } from "./chatStore";

/**
 * The global chat (see Interface in docs/DESIGN.md): who is in it, the last lines, and
 * whether a player may send a message now. Sending to the connections is up to the caller.
 */
export class Chat {
  private store: ChatStore;
  /** The last CHAT_HISTORY lines, as they are in the store: it is only read at the start. */
  private lines: ChatLine[];
  /** The players in the game (connection id -> name): they get every line. */
  private members = new Map<string, string>();
  /** When each player last sent a message (ms). */
  private lastSent = new Map<string, number>();
  private now: () => number;

  constructor(store: ChatStore, now: () => number = Date.now) {
    this.store = store;
    this.lines = store.load();
    this.now = now;
  }

  /** A player joined the game: returns the last lines for it, and the line that it joined (for everybody). */
  join(id: string, name: string): { history: ChatLine[]; line: ChatLine } {
    const history = [...this.lines];
    this.members.set(id, name);
    return { history, line: this.add({ kind: "system", text: `${name} joined the game.` }) };
  }

  /** A connection closed: the line that its player left, or null when it was not in the game. */
  leave(id: string): ChatLine | null {
    const name = this.members.get(id);
    this.members.delete(id);
    this.lastSent.delete(id);
    return name === undefined ? null : this.add({ kind: "system", text: `${name} left the game.` });
  }

  /** A player died: the line that tells it, or null when it is not in the game. */
  died(id: string): ChatLine | null {
    const name = this.members.get(id);
    return name === undefined ? null : this.add(deathLine(name));
  }

  /** A guest chose a name: its leaving will be told with that name. */
  rename(id: string, name: string): void {
    if (this.members.has(id)) this.members.set(id, name);
  }

  /** Is this connection a player in the game (so it gets the chat)? */
  isMember(id: string): boolean {
    return this.members.has(id);
  }

  /**
   * A player sends a message: the line for everybody, a notice for the sender when it sends too
   * fast, or nothing (an empty message, or a sender that is not in the game).
   */
  say(sender: { id: string; name: string; element: Element }, raw: string): { line?: ChatLine; notice?: string } {
    if (!this.members.has(sender.id)) return {};
    const text = cleanChatText(raw);
    if (!text) return {};
    const now = this.now();
    const last = this.lastSent.get(sender.id);
    if (last !== undefined && now - last < CHAT_INTERVAL_MS) return { notice: CHAT_TOO_FAST };
    this.lastSent.set(sender.id, now);
    return { line: this.add({ kind: "player", senderId: sender.id, name: sender.name, element: sender.element, text }) };
  }

  private add(news: ChatLine): ChatLine {
    const line = { ...news, at: this.now() };
    this.lines.push(line);
    if (this.lines.length > CHAT_HISTORY) this.lines.shift();
    try {
      this.store.add(line);
    } catch (err) {
      // The chat goes on; this line is only missing after a restart.
      console.log(`saving a chat line failed: ${String(err)}`);
    }
    return line;
  }
}

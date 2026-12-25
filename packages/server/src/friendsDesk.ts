import type { FriendReply, FriendRequest } from "@prymoris/shared";
import type { Friends } from "./friends";

/**
 * Answers the messages about friends (see Friends in docs/DESIGN.md) and keeps the players that are
 * online up to date: their list when something in it changes (a request, a friend coming online, a
 * message), and the messages with the friend they look at.
 */
export class FriendsDesk {
  /** The friend whose messages each connection looks at. */
  private looking = new Map<string, string>();
  /** The name of every connection in the game, as its friends know it. */
  private names = new Map<string, string>();
  /** The connections that look at the players online (the All tab). */
  private watchingOnline = new Set<string>();

  constructor(
    private friends: Friends,
    /** The name of the character that a connection plays, or null. */
    private nameOf: (id: string) => string | null,
    /** The connection that plays the character with this name, or undefined when it is not online. */
    private connectionOf: (name: string) => string | undefined,
    private send: (id: string, reply: FriendReply) => void,
  ) {}

  handle(id: string, msg: FriendRequest): void {
    const name = this.nameOf(id);
    if (name === null) return;
    switch (msg.type) {
      case "friendInvite": {
        const result = this.friends.invite(name, msg.name.trim());
        if ("error" in result) this.send(id, { type: "friendError", text: result.error });
        else this.changed(name, msg.name.trim());
        break;
      }
      case "friendAccept": {
        const result = this.friends.accept(name, msg.name);
        if ("error" in result) this.send(id, { type: "friendError", text: result.error });
        else this.changed(name, msg.name);
        break;
      }
      case "friendDecline":
        if (this.friends.decline(name, msg.name)) this.changed(name, msg.name);
        break;
      case "friendCancel":
        if (this.friends.cancel(name, msg.name)) this.changed(name, msg.name);
        break;
      case "friendRemove":
        if (!this.friends.remove(name, msg.name)) break;
        for (const [looker, friend] of this.looking) {
          if ((looker === id && friend === msg.name) || (friend === name && this.nameOf(looker) === msg.name)) this.looking.delete(looker);
        }
        this.changed(name, msg.name);
        break;
      case "friendOpen":
        if (!this.friends.areFriends(name, msg.name)) break;
        this.looking.set(id, msg.name);
        this.showMessages(id, name, msg.name);
        this.sendList(id, name); // its messages count as read now
        break;
      case "friendClose":
        this.looking.delete(id);
        break;
      case "friendOnline":
        if (msg.watch) {
          this.watchingOnline.add(id);
          this.sendOnline(id);
        } else this.watchingOnline.delete(id);
        break;
      case "friendSend": {
        const result = this.friends.send(name, msg.name, msg.text);
        if ("error" in result) {
          this.send(id, { type: "friendError", text: result.error });
          break;
        }
        if (!result.sent) break;
        for (const who of [name, msg.name]) {
          const other = who === name ? msg.name : name;
          const connection = this.connectionOf(who);
          if (connection === undefined) continue;
          if (this.looking.get(connection) === other) this.showMessages(connection, who, other);
          this.sendList(connection, who);
        }
        break;
      }
    }
  }

  /** A player came into the game: it gets its list, and its friends see it is online. */
  joined(id: string): void {
    const name = this.nameOf(id);
    if (name === null) return;
    this.names.set(id, name);
    this.sendList(id, name);
    this.refreshAll(this.friends.relatedTo(name));
    this.onlineChanged();
  }

  /** A connection closed; its character had this name (null: it was not in the game). Its friends see it is not online. */
  left(id: string, name: string | null): void {
    this.looking.delete(id);
    this.watchingOnline.delete(id);
    const wasInGame = this.names.delete(id);
    if (name !== null) this.refreshAll(this.friends.relatedTo(name));
    if (wasInGame) this.onlineChanged();
  }

  /**
   * The character of connection `id` may have another name now (a new name, a guest that became an
   * account, a change by an admin). Its friends went along with it in the database.
   */
  checkName(id: string): void {
    const before = this.names.get(id);
    const name = this.nameOf(id);
    if (before === undefined || name === null || name === before) return;
    this.names.set(id, name);
    this.renamed(before, name);
  }

  /** Everybody who sees the player gets its new name. */
  private renamed(oldName: string, newName: string): void {
    for (const [looker, friend] of this.looking) if (friend === oldName) this.looking.set(looker, newName);
    this.refreshAll([newName, ...this.friends.relatedTo(newName)]);
    this.onlineChanged();
  }

  /** Who looks at the players online sees the new list. */
  private onlineChanged(): void {
    for (const id of this.watchingOnline) this.sendOnline(id);
  }

  /** The players online, without the own one, by name. */
  private sendOnline(id: string): void {
    const own = this.names.get(id);
    const names = [...this.names.values()].filter((n) => n !== own).sort((a, b) => a.localeCompare(b));
    this.send(id, { type: "friendsOnline", names });
  }

  /** Something between these two players changed: both see their new lists. */
  private changed(a: string, b: string): void {
    this.refreshAll([a, b]);
  }

  private refreshAll(names: readonly string[]): void {
    for (const name of names) {
      const connection = this.connectionOf(name);
      if (connection !== undefined) this.sendList(connection, name);
    }
  }

  private sendList(id: string, name: string): void {
    const list = this.friends.list(name);
    this.send(id, {
      type: "friends",
      friends: list.friends.map((f) => ({ ...f, online: this.connectionOf(f.name) !== undefined })),
      incoming: list.incoming,
      outgoing: list.outgoing,
    });
  }

  private showMessages(id: string, name: string, friend: string): void {
    this.send(id, { type: "friendMessages", name: friend, messages: this.friends.messages(name, friend) });
  }
}

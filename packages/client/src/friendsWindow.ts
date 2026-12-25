import { FRIEND_MESSAGE_MAX, friendNews, type FriendMessage, type FriendReply, type FriendRequest, type FriendRow } from "@prymoris/shared";
import { ageText } from "./boardText";
import { controlText } from "./controlText";
import { button, element } from "./dom";
import { progressionButton } from "./progressionButton";
import { badgeText, messageAuthor, newsArrived, onlineStatus, sortedFriends } from "./friendsText";

/**
 * The friends window (see Friends in docs/DESIGN.md): the friends and the requests on the left, the
 * messages with one friend on the right. It shows what the server sends; the badges on the friends
 * button and the menu button count the unread messages and the requests waiting for an answer. The All tab
 * shows the other players that are online now; the server keeps it up to date while it is shown.
 */

export interface FriendsHandlers {
  send(message: FriendRequest): void;
  /** The progression board of a player is asked for. */
  onProgression(name: string): void;
  /** A message or a request came in. */
  onNews(): void;
}

type FriendList = Extract<FriendReply, { type: "friends" }>;

export class FriendsWindow {
  private root = document.querySelector<HTMLElement>("#friends")!;
  private message = this.root.querySelector<HTMLElement>("#friends-message")!;
  private body = this.root.querySelector<HTMLElement>(".friends-body")!;
  private inviteForm = this.root.querySelector<HTMLFormElement>("#friends-invite")!;
  private inviteName = this.inviteForm.querySelector<HTMLInputElement>("input")!;
  private list = this.root.querySelector<HTMLElement>("#friends-list")!;
  private incoming = this.root.querySelector<HTMLElement>("#friends-incoming")!;
  private outgoing = this.root.querySelector<HTMLElement>("#friends-outgoing")!;
  private talk = this.root.querySelector<HTMLElement>("#friends-talk")!;
  private talkName = this.root.querySelector<HTMLElement>("#friends-with")!;
  private removeButton = this.root.querySelector<HTMLButtonElement>("#friends-remove")!;
  private messages = this.root.querySelector<HTMLElement>("#friends-messages")!;
  private sendForm = this.root.querySelector<HTMLFormElement>("#friends-send")!;
  private sendText = this.sendForm.querySelector<HTMLInputElement>("input")!;
  private badges = [...document.querySelectorAll<HTMLElement>(".friends-badge")];
  private tabs = [...this.root.querySelectorAll<HTMLButtonElement>("#friends-tabs button")];
  private mine = this.root.querySelector<HTMLElement>("#friends-mine")!;
  private all = this.root.querySelector<HTMLElement>("#friends-all")!;
  private onlineList = this.root.querySelector<HTMLElement>("#friends-online")!;

  private handlers: FriendsHandlers;
  private last: FriendList | null = null;
  /** The friend whose messages are shown, or null. */
  private talkingWith: string | null = null;
  private news: number | null = null;
  private open = false;
  /** The remove button was clicked once: the next click removes. */
  private removeArmed = false;
  /** The All tab is shown (the server sends who is online). */
  private watchingOnline = false;
  /** The other players online, as the server last sent them. */
  private online: string[] = [];

  constructor(handlers: FriendsHandlers) {
    this.handlers = handlers;
    this.sendText.maxLength = FRIEND_MESSAGE_MAX;
    this.inviteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = this.inviteName.value.trim();
      if (!name) return;
      this.say("");
      this.handlers.send({ type: "friendInvite", name });
      this.inviteName.value = "";
    });
    this.sendForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = this.sendText.value.trim();
      if (!text || this.talkingWith === null) return;
      this.say("");
      this.handlers.send({ type: "friendSend", name: this.talkingWith, text });
      this.sendText.value = "";
    });
    this.removeButton.addEventListener("click", () => {
      if (this.talkingWith === null) return;
      if (!this.removeArmed) {
        this.removeArmed = true;
        this.removeButton.textContent = controlText("Click again to remove");
        return;
      }
      this.handlers.send({ type: "friendRemove", name: this.talkingWith });
      this.showTalk(null);
    });
    for (const tab of this.tabs) tab.addEventListener("click", () => this.showTab(tab.dataset.tab === "all"));
  }

  /** The window opened. On the title screen there are no friends to show. */
  opened(inGame: boolean): void {
    this.open = true;
    this.body.hidden = !inGame;
    this.say(inGame ? "" : "Join the game to see your friends.");
    this.showTalk(null);
    this.showTab(false);
  }

  /** The window closed: the messages are not looked at any more. */
  closed(): void {
    if (!this.open) return;
    this.open = false;
    this.showTalk(null);
    this.showTab(false);
  }

  receive(reply: FriendReply): void {
    if (reply.type === "friendError") this.say(reply.text);
    else if (reply.type === "friendMessages") this.showMessages(reply.name, reply.messages);
    else if (reply.type === "friendsOnline") this.showOnline(reply.names);
    else this.showList(reply);
  }

  /** Out of the game: nothing is known any more. */
  reset(): void {
    this.last = null;
    this.news = null;
    this.talkingWith = null;
    this.setBadges(0);
    this.list.replaceChildren();
    this.incoming.replaceChildren();
    this.outgoing.replaceChildren();
    this.talk.hidden = true;
    this.watchingOnline = false;
    this.online = [];
    this.onlineList.replaceChildren();
  }

  /** Shows the friends (false) or the players online (true). */
  private showTab(all: boolean): void {
    for (const tab of this.tabs) tab.setAttribute("aria-selected", String((tab.dataset.tab === "all") === all));
    this.mine.hidden = all;
    this.all.hidden = !all;
    if (all === this.watchingOnline) return;
    this.watchingOnline = all;
    if (!all) this.online = [];
    this.onlineList.replaceChildren();
    if (this.last) this.handlers.send({ type: "friendOnline", watch: all }); // only in the game
  }

  private showOnline(names: readonly string[]): void {
    if (!this.watchingOnline) return;
    this.online = [...names];
    const rows = names.map((name) => {
      const status = onlineStatus(name, this.last);
      return element(
        "li",
        "friends-request",
        element("span", "friends-dot online"),
        element("span", "", name),
        status ? element("span", "friends-status", status) : button("plank small", "Add friend", () => this.answer({ type: "friendInvite", name })),
        progressionButton(name, this.handlers.onProgression),
      );
    });
    this.onlineList.replaceChildren(...(rows.length > 0 ? rows : [element("li", "friends-empty", "Nobody else is online.")]));
  }

  private showList(list: FriendList): void {
    this.last = list;
    const news = friendNews(list);
    if (newsArrived(this.news, news)) this.handlers.onNews();
    this.news = news;
    this.setBadges(news);

    // A friend that was removed (also by the other) has no messages to show any more.
    if (this.talkingWith !== null && !list.friends.some((f) => f.name === this.talkingWith)) this.showTalk(null);

    const friends = sortedFriends(list.friends).map((f) => this.friendRow(f));
    this.list.replaceChildren(...(friends.length > 0 ? friends : [element("li", "friends-empty", "No friends yet. Add one by name.")]));
    this.incoming.replaceChildren(
      ...list.incoming.map((name) =>
        element(
          "li",
          "friends-request",
          element("span", "", name),
          button("plank small", "Accept", () => this.answer({ type: "friendAccept", name })),
          button("plank small quiet", "Decline", () => this.answer({ type: "friendDecline", name })),
        ),
      ),
    );
    this.outgoing.replaceChildren(
      ...list.outgoing.map((name) =>
        element("li", "friends-request", element("span", "", name), button("plank small quiet", "Cancel", () => this.answer({ type: "friendCancel", name }))),
      ),
    );
    this.root.querySelector<HTMLElement>("#friends-incoming-title")!.hidden = list.incoming.length === 0;
    this.root.querySelector<HTMLElement>("#friends-outgoing-title")!.hidden = list.outgoing.length === 0;
    if (this.watchingOnline) this.showOnline(this.online); // who is a friend or was asked may have changed
  }

  private friendRow(friend: FriendRow): HTMLElement {
    const row = button(`friends-friend${friend.name === this.talkingWith ? " selected" : ""}`, "", () => this.showTalk(friend.name));
    row.append(
      element("span", `friends-dot${friend.online ? " online" : ""}`),
      element("span", "friends-name", friend.name),
      element("span", "friends-unread", badgeText(friend.unread)),
    );
    row.title = friend.online ? "Online" : "Not online";
    return element("li", "friends-with-button", row, progressionButton(friend.name, this.handlers.onProgression));
  }

  private answer(request: FriendRequest): void {
    this.say("");
    this.handlers.send(request);
  }

  /** Shows the messages with a friend (asked from the server), or none. */
  private showTalk(name: string | null): void {
    if (name === this.talkingWith && name !== null) return;
    if (this.talkingWith !== null) this.handlers.send({ type: "friendClose" });
    this.talkingWith = name;
    this.removeArmed = false;
    this.removeButton.textContent = "Remove friend";
    this.talk.hidden = name === null;
    this.messages.replaceChildren();
    this.talkName.textContent = name ?? "";
    if (name !== null) this.handlers.send({ type: "friendOpen", name });
    if (this.last) this.showList(this.last); // the selected friend
  }

  private showMessages(name: string, messages: readonly FriendMessage[]): void {
    if (name !== this.talkingWith) return;
    this.messages.replaceChildren(
      ...(messages.length > 0
        ? messages.map((m) =>
            element("p", `friends-line${m.mine ? " mine" : ""}`, element("b", "", `${messageAuthor(m.mine, name)}: `), m.text, element("span", "friends-age", ` ${ageText(m.age)}`)),
          )
        : [element("p", "friends-empty", `No messages yet. Write ${name} something.`)]),
    );
    this.messages.scrollTop = this.messages.scrollHeight;
  }

  private setBadges(news: number): void {
    for (const badge of this.badges) badge.textContent = badgeText(news);
  }

  private say(text: string): void {
    this.message.textContent = text;
  }
}

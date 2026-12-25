import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it, expect } from "vitest";
import { CHAT_TOO_FAST, FRIEND_MESSAGE_INTERVAL_MS, FRIEND_MESSAGES_KEPT, MAX_FRIENDS, type FriendReply } from "@prymoris/shared";
import { SqliteCharacterStore } from "./characterStore";
import { Friends } from "./friends";
import { FriendsDesk } from "./friendsDesk";
import { parseProgress } from "./progress";

const folders: string[] = [];
const open: { close(): void }[] = [];
afterEach(() => {
  // Windows does not remove a database that is still open.
  for (const db of open.splice(0)) db.close();
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** Friends in a database of their own, with characters Alice, Bob and Carol (and more when asked). */
function setup(names: readonly string[] = ["Alice", "Bob", "Carol"]) {
  const folder = mkdtempSync(join(tmpdir(), "prymoris-friends-"));
  folders.push(folder);
  const path = join(folder, "characters.db");
  const clock = { now: 1_000_000 };
  const store = new SqliteCharacterStore(path, () => "fire", () => clock.now);
  for (const name of names) store.create(name, "hash", parseProgress("{}", "fire"));
  const friends = new Friends(path, () => clock.now);
  open.push(store, friends);
  return { clock, store, friends };
}

/** Alice and Bob are friends. */
function befriended() {
  const s = setup();
  s.friends.invite("Alice", "Bob");
  s.friends.accept("Bob", "Alice");
  return s;
}

describe("friend requests", () => {
  it("make friends only when accepted", () => {
    const { friends } = setup();
    expect(friends.invite("Alice", "Bob")).toEqual({ friends: false });
    expect(friends.list("Alice")).toEqual({ friends: [], incoming: [], outgoing: ["Bob"] });
    expect(friends.list("Bob")).toEqual({ friends: [], incoming: ["Alice"], outgoing: [] });
    expect(friends.areFriends("Alice", "Bob")).toBe(false);
    expect(friends.accept("Bob", "Alice")).toEqual({ friends: true });
    expect(friends.list("Alice")).toEqual({ friends: [{ name: "Bob", unread: 0 }], incoming: [], outgoing: [] });
    expect(friends.list("Bob")).toEqual({ friends: [{ name: "Alice", unread: 0 }], incoming: [], outgoing: [] });
  });

  it("can be declined or taken back", () => {
    const { friends } = setup();
    friends.invite("Alice", "Bob");
    expect(friends.decline("Bob", "Alice")).toBe(true);
    expect(friends.list("Alice").outgoing).toEqual([]);
    friends.invite("Alice", "Bob");
    expect(friends.cancel("Alice", "Bob")).toBe(true);
    expect(friends.list("Bob").incoming).toEqual([]);
    expect(friends.decline("Bob", "Alice")).toBe(false);
  });

  it("make friends right away when the other asked first", () => {
    const { friends } = setup();
    friends.invite("Alice", "Bob");
    expect(friends.invite("Bob", "Alice")).toEqual({ friends: true });
    expect(friends.list("Alice")).toEqual({ friends: [{ name: "Bob", unread: 0 }], incoming: [], outgoing: [] });
  });

  it("are refused to oneself, to nobody, twice, to a friend, or without being asked", () => {
    const { friends } = setup();
    expect(friends.invite("Alice", "Alice")).toEqual({ error: "You cannot be your own friend." });
    expect(friends.invite("Alice", "Nobody")).toEqual({ error: "There is no player with this name." });
    expect(friends.invite("Alice", "bob")).toEqual({ error: "There is no player with this name." });
    friends.invite("Alice", "Bob");
    expect(friends.invite("Alice", "Bob")).toEqual({ error: "You already asked Bob." });
    friends.accept("Bob", "Alice");
    expect(friends.invite("Bob", "Alice")).toEqual({ error: "You are already friends with Alice." });
    expect(friends.accept("Alice", "Carol")).toEqual({ error: "Carol did not ask you." });
  });

  it("are refused when one of the two has the most friends", () => {
    const names = Array.from({ length: MAX_FRIENDS + 1 }, (_, i) => `Pal ${i}`);
    const { friends } = setup(["Alice", "Bob", ...names]);
    for (const name of names.slice(0, MAX_FRIENDS)) {
      friends.invite("Alice", name);
      friends.accept(name, "Alice");
    }
    expect(friends.invite("Alice", "Bob")).toEqual({ error: `You have ${MAX_FRIENDS} friends already, the most you can have.` });
    expect(friends.invite("Bob", "Alice")).toEqual({ error: `Alice has ${MAX_FRIENDS} friends already, the most anyone can have.` });
  });
});

describe("friend messages", () => {
  it("go only to friends, also when they are not online, and count as unread until opened", () => {
    const { friends, clock } = befriended();
    expect(friends.send("Alice", "Carol", "hi")).toEqual({ error: "You can only send messages to friends." });
    expect(friends.send("Alice", "Bob", "  hello  ")).toEqual({ sent: true });
    clock.now += 60_000;
    expect(friends.send("Bob", "Alice", "hey")).toEqual({ sent: true });
    expect(friends.list("Bob").friends).toEqual([{ name: "Alice", unread: 1 }]);
    expect(friends.messages("Bob", "Alice")).toEqual([
      { mine: false, text: "hello", age: 60_000 },
      { mine: true, text: "hey", age: 0 },
    ]);
    expect(friends.list("Bob").friends).toEqual([{ name: "Alice", unread: 0 }]);
    expect(friends.list("Alice").friends).toEqual([{ name: "Bob", unread: 1 }]);
  });

  it("are at most one per second, not empty, and cut off like chat messages", () => {
    const { friends, clock } = befriended();
    expect(friends.send("Alice", "Bob", "   ")).toEqual({ sent: false });
    friends.send("Alice", "Bob", "one");
    expect(friends.send("Alice", "Bob", "two")).toEqual({ error: CHAT_TOO_FAST });
    clock.now += FRIEND_MESSAGE_INTERVAL_MS;
    friends.send("Alice", "Bob", "x".repeat(200));
    expect(friends.messages("Bob", "Alice").map((m) => m.text.length)).toEqual([3, 120]);
  });

  it("keep only the last ones", () => {
    const { friends, clock } = befriended();
    for (let i = 0; i < FRIEND_MESSAGES_KEPT + 5; i++) {
      clock.now += FRIEND_MESSAGE_INTERVAL_MS;
      friends.send("Alice", "Bob", `m${i}`);
    }
    const messages = friends.messages("Bob", "Alice");
    expect(messages).toHaveLength(FRIEND_MESSAGES_KEPT);
    expect(messages[0].text).toBe("m5");
  });

  it("go when the two stop being friends", () => {
    const { friends } = befriended();
    friends.send("Alice", "Bob", "hi");
    expect(friends.remove("Bob", "Alice")).toBe(true);
    expect(friends.list("Alice")).toEqual({ friends: [], incoming: [], outgoing: [] });
    friends.invite("Alice", "Bob");
    friends.accept("Bob", "Alice");
    expect(friends.messages("Bob", "Alice")).toEqual([]);
    expect(friends.remove("Alice", "Carol")).toBe(false);
  });
});

describe("friends and characters", () => {
  it("go along with a new name, also of a guest that becomes an account", () => {
    const { friends, store } = befriended();
    friends.send("Alice", "Bob", "hi");
    friends.invite("Carol", "Alice");
    store.rename("Alice", "Alicia");
    expect(friends.list("Bob").friends).toEqual([{ name: "Alicia", unread: 1 }]);
    expect(friends.list("Alicia").incoming).toEqual(["Carol"]);
    expect(friends.messages("Bob", "Alicia")).toMatchObject([{ mine: false, text: "hi" }]);

    store.createGuest("Guest 1234", "token", parseProgress("{}", "fire"));
    friends.invite("Guest 1234", "Bob");
    friends.accept("Bob", "Guest 1234");
    store.claimGuest("Guest 1234", "Dave", "hash");
    expect(friends.friendsOf("Bob").sort()).toEqual(["Alicia", "Dave"]);
  });

  it("go when a character is deleted, also a guest that did not play for long", () => {
    const { friends, store, clock } = befriended();
    friends.send("Alice", "Bob", "hi");
    store.createGuest("Guest 1234", "token", parseProgress("{}", "fire"));
    friends.invite("Guest 1234", "Bob");
    clock.now += 1000;
    store.save([{ name: "Alice", progress: parseProgress("{}", "fire") }]);
    store.save([{ name: "Bob", progress: parseProgress("{}", "fire") }]);
    expect(store.removeGuests(clock.now)).toBe(1);
    expect(friends.list("Bob").incoming).toEqual([]);
    // A new character with the name of a deleted one starts without friends.
    const db = (store as unknown as { db: { prepare(sql: string): { run(...v: unknown[]): unknown } } }).db;
    db.prepare("DELETE FROM characters WHERE name = ?").run("Alice");
    store.create("Alice", "hash", parseProgress("{}", "fire"));
    expect(friends.list("Alice")).toEqual({ friends: [], incoming: [], outgoing: [] });
    expect(friends.friendsOf("Bob")).toEqual([]);
  });
});

describe("the friends desk", () => {
  /** Alice and Bob online (connections "a" and "b"), Carol not. */
  function makeDesk() {
    const s = setup();
    const online = new Map([["a", "Alice"], ["b", "Bob"]]);
    const sent: { id: string; reply: FriendReply }[] = [];
    const d = new FriendsDesk(
      s.friends,
      (id) => online.get(id) ?? null,
      (name) => [...online].find(([, n]) => n === name)?.[0],
      (id, reply) => sent.push({ id, reply }),
    );
    const take = () => sent.splice(0);
    return { ...s, online, desk: d, take };
  }

  it("tells both players about a request and about becoming friends, with who is online", () => {
    const { desk, take } = makeDesk();
    desk.handle("a", { type: "friendInvite", name: " Bob " });
    expect(take()).toEqual([
      { id: "a", reply: { type: "friends", friends: [], incoming: [], outgoing: ["Bob"] } },
      { id: "b", reply: { type: "friends", friends: [], incoming: ["Alice"], outgoing: [] } },
    ]);
    desk.handle("b", { type: "friendAccept", name: "Alice" });
    expect(take()).toEqual([
      { id: "b", reply: { type: "friends", friends: [{ name: "Alice", unread: 0, online: true }], incoming: [], outgoing: [] } },
      { id: "a", reply: { type: "friends", friends: [{ name: "Bob", unread: 0, online: true }], incoming: [], outgoing: [] } },
    ]);
  });

  it("sends errors only to the player that asked", () => {
    const { desk, take } = makeDesk();
    desk.handle("a", { type: "friendInvite", name: "Nobody" });
    expect(take()).toEqual([{ id: "a", reply: { type: "friendError", text: "There is no player with this name." } }]);
  });

  it("shows a new message right away to a friend who looks at the messages, and counts it as unread for one who does not", () => {
    const { desk, take, friends, clock } = makeDesk();
    friends.invite("Alice", "Bob");
    friends.accept("Bob", "Alice");
    desk.handle("b", { type: "friendOpen", name: "Alice" });
    take();
    desk.handle("a", { type: "friendSend", name: "Bob", text: "hi" });
    expect(take()).toEqual([
      { id: "a", reply: { type: "friends", friends: [{ name: "Bob", unread: 0, online: true }], incoming: [], outgoing: [] } },
      { id: "b", reply: { type: "friendMessages", name: "Alice", messages: [{ mine: false, text: "hi", age: 0 }] } },
      { id: "b", reply: { type: "friends", friends: [{ name: "Alice", unread: 0, online: true }], incoming: [], outgoing: [] } },
    ]);
    desk.handle("b", { type: "friendClose" });
    clock.now += FRIEND_MESSAGE_INTERVAL_MS;
    desk.handle("a", { type: "friendSend", name: "Bob", text: "there?" });
    expect(take().find((s) => s.id === "b")).toEqual({ id: "b", reply: { type: "friends", friends: [{ name: "Alice", unread: 1, online: true }], incoming: [], outgoing: [] } });
  });

  it("lets friends see a new name of a player", () => {
    const { desk, take, friends, online, store } = makeDesk();
    friends.invite("Alice", "Bob");
    friends.accept("Bob", "Alice");
    desk.joined("a");
    desk.checkName("a"); // the same name: nothing to tell
    take();
    store.rename("Alice", "Alicia");
    online.set("a", "Alicia");
    desk.checkName("a");
    expect(take()).toEqual([
      { id: "a", reply: { type: "friends", friends: [{ name: "Bob", unread: 0, online: true }], incoming: [], outgoing: [] } },
      { id: "b", reply: { type: "friends", friends: [{ name: "Alicia", unread: 0, online: true }], incoming: [], outgoing: [] } },
    ]);
  });

  it("lets friends see when a player comes online and goes", () => {
    const { desk, take, friends, online } = makeDesk();
    friends.invite("Alice", "Carol");
    friends.accept("Carol", "Alice");
    online.set("c", "Carol");
    desk.joined("c");
    expect(take()).toEqual([
      { id: "c", reply: { type: "friends", friends: [{ name: "Alice", unread: 0, online: true }], incoming: [], outgoing: [] } },
      { id: "a", reply: { type: "friends", friends: [{ name: "Carol", unread: 0, online: true }], incoming: [], outgoing: [] } },
    ]);
    online.delete("c");
    desk.left("c", "Carol");
    expect(take()).toEqual([{ id: "a", reply: { type: "friends", friends: [{ name: "Carol", unread: 0, online: false }], incoming: [], outgoing: [] } }]);
  });

  it("shows the other players online to who looks at them, also when someone comes, goes or gets a new name", () => {
    const { desk, take, online } = makeDesk();
    desk.joined("a");
    desk.joined("b");
    take();
    const onlineFor = (id: string) => take().filter((s) => s.id === id && s.reply.type === "friendsOnline").map((s) => s.reply);
    desk.handle("a", { type: "friendOnline", watch: true });
    expect(onlineFor("a")).toEqual([{ type: "friendsOnline", names: ["Bob"] }]);
    online.set("c", "Carol");
    desk.joined("c");
    expect(onlineFor("a")).toEqual([{ type: "friendsOnline", names: ["Bob", "Carol"] }]);
    online.set("b", "Ben");
    desk.checkName("b");
    expect(onlineFor("a")).toEqual([{ type: "friendsOnline", names: ["Ben", "Carol"] }]);
    online.delete("c");
    desk.left("c", "Carol");
    expect(onlineFor("a")).toEqual([{ type: "friendsOnline", names: ["Ben"] }]);
    desk.handle("a", { type: "friendOnline", watch: false });
    desk.left("b", "Ben");
    expect(onlineFor("a")).toEqual([]);
  });
});

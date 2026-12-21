import { describe, it, expect } from "vitest";
import { friendNews, parseClientMessage, parseServerMessage } from "./index";

describe("friend messages from a client", () => {
  it("are read with a name, and a text to send", () => {
    expect(parseClientMessage('{"type":"friendInvite","name":"Bob"}')).toEqual({ type: "friendInvite", name: "Bob" });
    expect(parseClientMessage('{"type":"friendSend","name":"Bob","text":"hi","x":1}')).toEqual({ type: "friendSend", name: "Bob", text: "hi" });
    expect(parseClientMessage('{"type":"friendClose"}')).toEqual({ type: "friendClose" });
    expect(parseClientMessage('{"type":"friendOnline","watch":true}')).toEqual({ type: "friendOnline", watch: true });
    expect(parseClientMessage('{"type":"friendOnline"}')).toBeNull();
  });

  it("are refused without a name, with a name that is too long, or of an unknown kind", () => {
    expect(parseClientMessage('{"type":"friendAccept"}')).toBeNull();
    expect(parseClientMessage(`{"type":"friendOpen","name":"${"a".repeat(41)}"}`)).toBeNull();
    expect(parseClientMessage('{"type":"friendSend","name":"Bob"}')).toBeNull();
    expect(parseClientMessage('{"type":"friendBlock","name":"Bob"}')).toBeNull();
  });
});

describe("friend replies", () => {
  it("are read by the client", () => {
    const list = { type: "friends", friends: [], incoming: ["Ann"], outgoing: [] };
    expect(parseServerMessage(JSON.stringify(list))).toEqual(list);
    const online = { type: "friendsOnline", names: ["Ann", "Bob"] };
    expect(parseServerMessage(JSON.stringify(online))).toEqual(online);
  });

  it("count unread messages and waiting requests for the button", () => {
    expect(friendNews({ friends: [{ name: "A", online: true, unread: 2 }, { name: "B", online: false, unread: 1 }], incoming: ["C"] })).toBe(4);
  });
});

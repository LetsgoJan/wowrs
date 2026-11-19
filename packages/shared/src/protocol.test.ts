import { describe, it, expect } from "vitest";
import {
  parseClientMessage,
} from "./index";

describe("parseClientMessage", () => {
  it("parses valid messages", () => {
    expect(parseClientMessage('{"type":"join","name":"Alice"}')).toEqual({ type: "join", name: "Alice" });
    expect(
      parseClientMessage('{"type":"input","up":true,"down":false,"left":false,"right":true}'),
    ).toEqual({ type: "input", up: true, down: false, left: false, right: true });
    expect(parseClientMessage('{"type":"setElement","element":"ice"}')).toEqual({
      type: "setElement",
      element: "ice",
    });
  });

  it("parses debugDamage", () => {
    expect(parseClientMessage('{"type":"debugDamage"}')).toEqual({ type: "debugDamage" });
  });

  it("rejects invalid messages", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parseClientMessage("null")).toBeNull();
    expect(parseClientMessage('{"type":"unknown"}')).toBeNull();
    expect(parseClientMessage('{"type":"join","name":5}')).toBeNull();
    expect(parseClientMessage('{"type":"input","up":true}')).toBeNull();
    expect(parseClientMessage('{"type":"setElement","element":"air"}')).toBeNull();
  });

  it("does not copy extra fields", () => {
    expect(parseClientMessage('{"type":"join","name":"Alice","x":5}')).toEqual({ type: "join", name: "Alice" });
  });
});

import { describe, it, expect } from "vitest";
import { parseAdminRequest } from "./admin";
import { parseClientMessage } from "./protocol";

describe("admin messages", () => {
  it("reads the right ones", () => {
    const messages = [
      { type: "adminUnlock", pin: "1234" },
      { type: "adminList", table: "characters", search: "al", page: 0 },
      { type: "adminOpen", table: "board_items", key: null },
      { type: "adminSave", table: "characters", key: "Alice", values: { coins: "5" } },
      { type: "adminDelete", table: "board_votes", key: "1/Alice" },
    ];
    for (const msg of messages) expect(parseClientMessage(JSON.stringify(msg))).toEqual(msg);
  });

  it("refuses other tables, fields that cannot be changed and wrong values", () => {
    for (const msg of [
      { type: "adminList", table: "sqlite_master", search: "", page: 0 },
      { type: "adminList", table: "characters", search: "", page: -1 },
      { type: "adminOpen", table: "characters" },
      { type: "adminSave", table: "characters", key: "Alice", values: { pin_hash: "x" } },
      { type: "adminSave", table: "characters", key: "Alice", values: { kind: "account" } },
      { type: "adminSave", table: "characters", key: "Alice", values: { coins: 5 } },
      { type: "adminDelete", table: "characters", key: null },
    ]) {
      expect(parseAdminRequest(msg)).toBeNull();
    }
  });
});

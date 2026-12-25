import { describe, it, expect } from "vitest";
import { loadGuest, movedGuest, repeatError, saveGuest } from "./guestAccount";

function fakeStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
}

describe("the guest of this browser", () => {
  it("is remembered until it is forgotten", () => {
    const storage = fakeStorage();
    expect(loadGuest(() => storage)).toBeNull();
    saveGuest(() => storage, { name: "Guest 1234", token: "secret" });
    expect(loadGuest(() => storage)).toEqual({ name: "Guest 1234", token: "secret" });
    saveGuest(() => storage, null);
    expect(loadGuest(() => storage)).toBeNull();
  });

  it("broken or blocked storage means no guest", () => {
    const storage = fakeStorage();
    saveGuest(() => storage, { name: "Guest 1234", token: "secret" });
    for (const key of storage.items.keys()) storage.items.set(key, "{oops");
    expect(loadGuest(() => storage)).toBeNull();
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadGuest(blocked)).toBeNull();
    expect(() => saveGuest(blocked, null)).not.toThrow();
  });

  it("comes along from the old address", () => {
    const link = (guest: unknown) => `#guest=${encodeURIComponent(JSON.stringify(guest))}`;
    expect(movedGuest(link({ name: "Guest 1234", token: "secret" }))).toEqual({ name: "Guest 1234", token: "secret" });
    for (const wrong of ["", "#other", "#guest=", "#guest=%", "#guest={oops", link(null), link({ name: "Guest 1234" })]) {
      expect(movedGuest(wrong)).toBeNull();
    }
    expect(movedGuest(link({ name: "Merlin", token: "secret" }))).toBeNull();
    expect(movedGuest(link({ name: "Guest 1234", token: "" }))).toBeNull();
  });

  it("a new PIN must be typed twice the same", () => {
    expect(repeatError("1234", "1234")).toBeNull();
    expect(repeatError("1234", "1243")).toBe("The PINs are not the same.");
  });
});

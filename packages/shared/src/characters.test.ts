import { describe, it, expect } from "vitest";
import { JOIN_ERROR_TEXT, MAX_PIN_LENGTH, MIN_PIN_LENGTH, validatePin } from "./index";

describe("PINs", () => {
  it("accepts 4 to 20 characters", () => {
    expect(MIN_PIN_LENGTH).toBe(4);
    expect(MAX_PIN_LENGTH).toBe(20);
    expect(validatePin("1234")).toBeNull();
    expect(validatePin("a".repeat(20))).toBeNull();
  });

  it("rejects a PIN that is too short or too long", () => {
    expect(validatePin("")).toBe("pin-too-short");
    expect(validatePin("123")).toBe("pin-too-short");
    expect(validatePin("a".repeat(21))).toBe("pin-too-long");
  });

  it("allows letters, digits and special characters", () => {
    expect(validatePin("aB3$%^&*")).toBeNull();
    expect(validatePin("pässwörd!")).toBeNull();
  });

  it("does not trim whitespace: spaces count as characters", () => {
    expect(validatePin("  12")).toBeNull();
    expect(validatePin(" 12")).toBe("pin-too-short");
  });

  it("counts characters, not UTF-16 units", () => {
    expect(validatePin("🙂🙂🙂🙂")).toBeNull();
    expect(validatePin("🙂".repeat(20))).toBeNull();
  });

  it("has a text for every join error", () => {
    expect(JOIN_ERROR_TEXT["wrong-pin"]).toBe("Wrong PIN.");
    expect(JOIN_ERROR_TEXT.taken).toBe("This name is already taken.");
    expect(JOIN_ERROR_TEXT["too-many-attempts"]).toBe("Too many wrong PINs. Try again later.");
  });
});

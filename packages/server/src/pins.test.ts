import { describe, it, expect } from "vitest";
import { hashPin, verifyPin } from "./pins";

describe("PIN hashing", () => {
  it("verifies the right PIN and rejects others", async () => {
    const hash = await hashPin("s3cr3t!");
    expect(hash).not.toContain("s3cr3t!");
    expect(await verifyPin("s3cr3t!", hash)).toBe(true);
    expect(await verifyPin("S3cr3t!", hash)).toBe(false);
    expect(await verifyPin("s3cr3t! ", hash)).toBe(false);
  });

  it("uses a random salt: the same PIN gives different hashes", async () => {
    const [a, b] = await Promise.all([hashPin("1234"), hashPin("1234")]);
    expect(a).not.toBe(b);
    expect(await verifyPin("1234", a)).toBe(true);
    expect(await verifyPin("1234", b)).toBe(true);
  });

  it("rejects a malformed hash", async () => {
    expect(await verifyPin("1234", "")).toBe(false);
    expect(await verifyPin("1234", "plain$1234")).toBe(false);
  });
});

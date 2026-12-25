import { describe, expect, it } from "vitest";
import { clientScript, isOutdated, noteUpdate, ownClientScript, servedClientScript, takeUpdateNote } from "./clientVersion";

const BUILT = `<head>
    <script type="module" crossorigin src="/assets/index-CnVIQ2bc.js"></script>
    <link rel="stylesheet" crossorigin href="/assets/index-DmSEKGbh.css">
  </head>`;

describe("knowing a newer client", () => {
  it("finds the script of a built page, not of one in development", () => {
    expect(clientScript(BUILT)).toBe("/assets/index-CnVIQ2bc.js");
    expect(clientScript('<script type="module" src="/src/main.ts"></script>')).toBeNull();
    expect(clientScript("Not found")).toBeNull();
  });

  it("knows its own script only when it is built", () => {
    expect(ownClientScript("https://prymoris.fly.dev/assets/index-CnVIQ2bc.js")).toBe("/assets/index-CnVIQ2bc.js");
    expect(ownClientScript("http://localhost:5173/src/main.ts")).toBeNull();
    expect(ownClientScript("not a url")).toBeNull();
  });

  it("is outdated only when both are known and differ", () => {
    expect(isOutdated("/assets/index-a.js", "/assets/index-b.js")).toBe(true);
    expect(isOutdated("/assets/index-a.js", "/assets/index-a.js")).toBe(false);
    expect([isOutdated(null, "/assets/index-b.js"), isOutdated("/assets/index-a.js", null)]).toEqual([false, false]);
  });

  it("asks the server for its page; an error or no answer is unknown", async () => {
    expect(await servedClientScript(async () => new Response(BUILT))).toBe("/assets/index-CnVIQ2bc.js");
    expect(await servedClientScript(async () => new Response("down", { status: 502 }))).toBeUndefined();
    expect(
      await servedClientScript(async () => {
        throw new TypeError("Failed to fetch");
      }),
    ).toBeUndefined();
  });

  it("remembers over the reload that the game was updated, once", () => {
    const items = new Map<string, string>();
    const storage = () => ({
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    });
    expect(takeUpdateNote(storage)).toBeNull();
    noteUpdate(storage, "login");
    expect([takeUpdateNote(storage), takeUpdateNote(storage)]).toEqual(["login", null]);
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(() => noteUpdate(blocked, "menu")).not.toThrow();
    expect(takeUpdateNote(blocked)).toBeNull();
  });
});

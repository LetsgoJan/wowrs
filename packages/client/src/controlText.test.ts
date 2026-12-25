import { afterEach, describe, expect, it } from "vitest";
import { JOB_IDS, JOB_NPCS, SHOP_ARTICLES, SHOP_NOTICES, TRIANGLE_TEXT } from "@prymoris/shared";
import { controlText, touchText } from "./controlText";
import { HELP_TOPICS, helpTopic } from "./helpText";
import { touchMode } from "./touchMode";

/** Words that make no sense without a keyboard and a mouse. */
const KEYBOARD = /[{}]|\b([Pp]ress(es)?|[Cc]lick(s|ing)?|[Kk]eys?|[Mm]ouse|Shift|Escape|Enter)\b/;

describe("texts about the controls", () => {
  afterEach(() => void (touchMode.on = false));

  it("name the key, or on a touch screen the button", () => {
    expect(controlText("Press {action} to talk")).toBe("Press E to talk");
    touchMode.on = true;
    expect(controlText("Press {action} to talk")).toBe("Tap the round button to talk");
    expect(controlText("(Press {questLog} to open your quest log.)")).toBe("(Tap the book to open your quest log.)");
    expect(controlText("(Click it in your inventory.)")).toBe("(Tap it in your inventory.)");
  });

  it("leave names alone", () => {
    expect(touchText("Click joined. Click has left.")).toBe("Click joined. Click has left.");
  });

  it("name no keys on a touch screen: not what people say, the shop, or the help", () => {
    for (const id of JOB_IDS) expect(touchText(JOB_NPCS[id].speech)).not.toMatch(KEYBOARD);
    for (const { description } of SHOP_ARTICLES) expect(touchText(description)).not.toMatch(KEYBOARD);
    for (const text of [TRIANGLE_TEXT, SHOP_NOTICES.scrollUnused]) expect(touchText(text)).not.toMatch(KEYBOARD);
    touchMode.on = true;
    HELP_TOPICS.forEach((_, i) => {
      const { title, blocks } = helpTopic(i);
      for (const b of blocks) {
        const texts = typeof b === "string" ? [b] : "heading" in b ? [b.heading] : [b.table.head, ...b.table.rows].flat().map((c) => (typeof c === "string" ? c : c.text));
        for (const text of [title, ...texts]) expect(controlText(text), title).not.toMatch(KEYBOARD);
      }
    });
  });

  it("the help names the keys when there are keys", () => {
    expect(helpTopic(0).title).toBe("Keys");
    expect(JSON.stringify(HELP_TOPICS.map((_, i) => helpTopic(i)))).toContain("Hold the left mouse button".toLowerCase().slice(5));
  });
});

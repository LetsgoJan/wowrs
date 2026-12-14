import { creaturePicture, elementWheel, iconPicture, summaryPicture } from "./helpPictures";
import { HELP_TOPICS, SUMMARY_FACTS, SUMMARY_KEYS, SUMMARY_LOOP, SUMMARY_PLACES, type HelpBlock, type HelpTable } from "./helpText";

/**
 * The help window (see Menu in docs/DESIGN.md), with two tabs: the summary shows the game at one glance, and
 * the details start with a list of topics. A click on a topic shows it, with a button to go back.
 */

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", ...content: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...content);
  return el;
}

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const el = element("button", className, text);
  el.type = "button";
  el.addEventListener("click", onClick);
  return el;
}

/** "Shift + click" as keys of a keyboard. */
function keycaps(keys: string): HTMLElement {
  const parts = keys.split(" + ").flatMap((key, i) => (i > 0 ? [" + ", element("kbd", "", key)] : [element("kbd", "", key)]));
  return element("dt", "", ...parts);
}

function summary(): HTMLElement[] {
  const loop = element(
    "ol",
    "help-loop",
    ...SUMMARY_LOOP.map(({ picture, title, text }) => element("li", "", summaryPicture(picture, 84, 60), element("b", "", title), element("span", "", text))),
  );
  const keys = element("dl", "help-keys", ...SUMMARY_KEYS.flatMap(({ keys, does }) => [keycaps(keys), element("dd", "", does)]));
  const places = element(
    "ol",
    "help-places",
    ...SUMMARY_PLACES.map(({ level, place, npc }) => element("li", "", creaturePicture(npc, 40, 2), element("div", "", element("b", "", level), element("span", "", place)))),
  );
  const facts = element("ul", "help-facts", ...SUMMARY_FACTS.map(({ picture, text }) => element("li", "", summaryPicture(picture, 30, 30), text)));
  return [
    loop,
    element("div", "help-middle", elementWheel(190), keys),
    element("h3", "", "Where to go, by average level"),
    places,
    facts,
  ];
}

function table({ head, rows }: HelpTable): HTMLElement {
  const cells = rows.map((row) =>
    element(
      "tr",
      "",
      ...row.map((cell) => {
        if (typeof cell === "string") return element("td", "", cell);
        return element("td", "", element("span", "help-cell", ...(cell.icon ? [iconPicture(cell.icon)] : []), cell.text));
      }),
    ),
  );
  return element("table", "", element("thead", "", element("tr", "", ...head.map((h) => element("th", "", h)))), element("tbody", "", ...cells));
}

function block(b: HelpBlock): HTMLElement {
  if (typeof b === "string") return element("p", "", b);
  return "heading" in b ? element("h4", "", b.heading) : table(b.table);
}

export class HelpWindow {
  private tabs = [...document.querySelectorAll<HTMLButtonElement>("[data-help-tab]")];
  private panels = [...document.querySelectorAll<HTMLElement>("[data-help-panel]")];
  private details = document.querySelector<HTMLElement>("#help-details")!;

  constructor() {
    document.querySelector("#help-summary")!.append(...summary());
    this.showContents();
    for (const tab of this.tabs) {
      tab.addEventListener("click", () => {
        // A click on the open tab of the details goes back to the list of topics.
        if (tab.dataset.helpTab === "details" && tab.ariaSelected === "true") this.showContents();
        for (const t of this.tabs) t.setAttribute("aria-selected", String(t === tab));
        for (const panel of this.panels) panel.hidden = panel.dataset.helpPanel !== tab.dataset.helpTab;
      });
    }
  }

  private showContents(): void {
    const topics = HELP_TOPICS.map((_, i) => element("li", "", button("", HELP_TOPICS[i].title, () => this.showTopic(i))));
    this.details.replaceChildren(element("ol", "help-contents", ...topics));
    this.details.scrollTop = 0;
  }

  private showTopic(index: number): void {
    const { title, blocks } = HELP_TOPICS[index];
    const next = HELP_TOPICS.at(index + 1);
    this.details.replaceChildren(
      button("help-link", "‹ All topics", () => this.showContents()),
      element("h3", "", title),
      ...blocks.map(block),
      ...(next ? [button("help-link", `Next: ${next.title} ›`, () => this.showTopic(index + 1))] : []),
    );
    this.details.scrollTop = 0;
  }
}

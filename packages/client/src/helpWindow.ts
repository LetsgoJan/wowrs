import { button, element } from "./dom";
import { controlText } from "./controlText";
import { keys } from "./keyBindings";
import { creaturePicture, elementRows, elementWheel, iconPicture, styleTriangle } from "./helpPictures";
import { HELP_TOPICS, SUMMARY_PLACES, helpTopic, type HelpBlock, type HelpTable } from "./helpText";

/**
 * The help window (see Menu in docs/DESIGN.md), with two tabs: the summary shows the damage bonuses and where
 * to go, and the details start with a list of topics. A click on a topic shows it, with a button to go back.
 */

function summary(): HTMLElement[] {
  const places = element(
    "ol",
    "help-places",
    ...SUMMARY_PLACES.map(({ level, place, npc }) => element("li", "", creaturePicture(npc, 40, 2), element("div", "", element("b", "", level), element("span", "", place)))),
  );
  return [
    element("div", "help-bonuses", elementWheel(210), elementRows(190, 214), styleTriangle(210)),
    element("h3", "", "Where to go, by average level"),
    places,
  ];
}

function table({ head, rows }: HelpTable): HTMLElement {
  const cells = rows.map((row) =>
    element(
      "tr",
      "",
      ...row.map((cell) => {
        if (typeof cell === "string") return element("td", "", controlText(cell));
        return element("td", "", element("span", "help-cell", ...(cell.icon ? [iconPicture(cell.icon)] : []), controlText(cell.text)));
      }),
    ),
  );
  return element("table", "", element("thead", "", element("tr", "", ...head.map((h) => element("th", "", h)))), element("tbody", "", ...cells));
}

function block(b: HelpBlock): HTMLElement {
  if (typeof b === "string") return element("p", "", controlText(b));
  return "heading" in b ? element("h4", "", b.heading) : table(b.table);
}

export class HelpWindow {
  private tabs = [...document.querySelectorAll<HTMLButtonElement>("[data-help-tab]")];
  private panels = [...document.querySelectorAll<HTMLElement>("[data-help-panel]")];
  private details = document.querySelector<HTMLElement>("#help-details")!;

  constructor() {
    document.querySelector("#help-summary")!.append(...summary());
    this.showContents();
    keys.onChange(() => this.showContents()); // a topic that is open names the old keys
    for (const tab of this.tabs) {
      tab.addEventListener("click", () => {
        // A click on the open tab of the details goes back to the list of topics.
        if (tab.dataset.helpTab === "details" && tab.ariaSelected === "true") this.showContents();
        for (const t of this.tabs) t.setAttribute("aria-selected", String(t === tab));
        for (const panel of this.panels) panel.hidden = panel.dataset.helpPanel !== tab.dataset.helpTab;
      });
    }
  }

  /** The list of topics; also when the player goes on with fingers or with keys. */
  showContents(): void {
    const topics = HELP_TOPICS.map((_, i) => element("li", "", button("", helpTopic(i).title, () => this.showTopic(i))));
    this.details.replaceChildren(element("ol", "help-contents", ...topics));
    this.details.scrollTop = 0;
  }

  private showTopic(index: number): void {
    const { title, blocks } = helpTopic(index);
    const next = index + 1 < HELP_TOPICS.length ? helpTopic(index + 1) : null;
    this.details.replaceChildren(
      button("help-link", "‹ All topics", () => this.showContents()),
      element("h3", "", title),
      ...blocks.map(block),
      ...(next ? [button("help-link", `Next: ${next.title} ›`, () => this.showTopic(index + 1))] : []),
    );
    this.details.scrollTop = 0;
  }
}

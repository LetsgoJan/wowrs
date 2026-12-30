import { SKELETON_NAMES, PROGRESSION_BRANCHES, progressionCount, progressionTree, type Element, type ProgressionNode, type ProgressionState, type ServerMessage } from "@prymoris/shared";
import { button, element } from "./dom";
import { BRANCH_COLORS, BoardDrawing, colorOf, type BoardView } from "./progressionDrawing";
import { drawProgressionIcon } from "./progressionIcons";
import { progressionLayout, type PlacedBoard, type PlacedNode } from "./progressionLayout";
import { branchView, keepOnBoard, nodeAt, wholeBoard, zoomAt } from "./progressionView";

/**
 * The progression window (see Progression in docs/DESIGN.md): a board with everything there is to do in the game, and
 * how far the player is. Drag to move over it, zoom with the wheel or two fingers, and choose a node to read about it.
 */

const ZOOM_STEP = 1.35;
/** A press that moves further than this (pixels) is a drag. */
const DRAG_PIXELS = 6;
/** How long moving to a branch takes (ms). */
const FLY_MS = 350;
const STATE_TEXT: Record<ProgressionState, string> = { done: "Done", busy: "Busy with it", open: "Not begun", locked: "First finish what comes before it", secret: "A secret" };

/** The title in the details: a step says of what ("Kills: 100"), and what has no name is called after what it belongs to. */
export function detailTitle({ node, parent }: Pick<PlacedNode, "node" | "parent">): string {
  let named = parent;
  while (named && (named.node.kind === "step" || named.node.name === "")) named = named.parent;
  if (node.kind === "step") return named ? `${named.node.name}: ${node.name}` : node.name;
  return node.name || (named?.node.name ?? "");
}

/** How far a node is, in words. */
export function progressText(node: ProgressionNode): string {
  if (node.goal === 0 || node.kind === "sub") {
    const { done, all } = progressionCount(node);
    return `${done} of ${all} done`;
  }
  if (node.state === "busy" || (node.state !== "secret" && node.goal > 1)) return `${node.now.toLocaleString("en-US")} / ${node.goal.toLocaleString("en-US")}`;
  return STATE_TEXT[node.state];
}

export class ProgressionWindow {
  private root = document.querySelector<HTMLElement>("#progression")!;
  private canvas = document.querySelector<HTMLCanvasElement>("#progression-board")!;
  private tabs = document.querySelector<HTMLElement>("#progression-tabs")!;
  private detail = document.querySelector<HTMLElement>("#progression-detail")!;
  private note = document.querySelector<HTMLElement>("#progression-note")!;
  private board: PlacedBoard | null = null;
  private drawing: BoardDrawing | null = null;
  private view: BoardView | null = null;
  private selected: PlacedNode | null = null;
  private own: Element = "earth";
  private pointers = new Map<number, { x: number; y: number }>();
  private dragged = false;
  private frame = 0;
  /** Whose board it is: the name of another player, or null for the own one. */
  private whose: string | null = null;
  private title = document.querySelector<HTMLElement>("#progression-title")!;
  private name = document.querySelector<HTMLElement>("#progression-name")!;
  private ask: (name: string | null) => void;
  private flight: { from: BoardView; to: BoardView; start: number } | null = null;

  /** `ask` asks the server how far the player with this name is (null: the own one). */
  constructor(ask: (name: string | null) => void) {
    this.ask = ask;
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const at = this.pointOf(e);
      this.zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.04 : 0.0013)), at.x, at.y);
    }, { passive: false });
    this.canvas.addEventListener("pointerdown", (e) => this.press(e));
    this.canvas.addEventListener("pointermove", (e) => this.move(e));
    this.canvas.addEventListener("pointerup", (e) => this.release(e, true));
    this.canvas.addEventListener("pointercancel", (e) => this.release(e, false));
    const middle = (factor: number) => () => this.zoom(factor, this.size.width / 2, this.size.height / 2);
    document.querySelector("#progression-in")!.addEventListener("click", middle(ZOOM_STEP));
    document.querySelector("#progression-out")!.addEventListener("click", middle(1 / ZOOM_STEP));
    document.querySelector("#progression-all")!.addEventListener("click", () => this.board && this.fly(wholeBoard(this.board, this.size)));
    // Also when the window opens: the canvas gets its size then.
    new ResizeObserver(() => this.redraw()).observe(this.canvas);
  }

  /** The window opened, for the board of this player (null: the own one); outside the game there is nothing to show. */
  opened(inGame: boolean, whose: string | null): void {
    if (whose !== this.whose) this.reset();
    this.whose = whose;
    this.root.classList.toggle("other", whose !== null);
    this.title.textContent = whose === null ? "Progression" : "Progression of";
    this.name.textContent = whose ?? "";
    this.note.textContent = inGame ? "" : "Join the game to see your progress.";
    if (!inGame) this.reset();
    else this.ask(whose);
  }

  /** How far a player is, from the server. */
  receive({ name, element: own, facts }: Extract<ServerMessage, { type: "progression" }>): void {
    if (name !== this.whose) return; // an answer for a board that is no longer looked at
    if (!facts) {
      this.reset();
      this.note.textContent = "There is no player with this name.";
      return;
    }
    this.own = own;
    const tree = progressionTree(facts);
    this.board = progressionLayout(tree);
    this.drawing = new BoardDrawing(this.board, this.own);
    // The same one stays chosen.
    const id = this.selected?.node.id;
    this.select(this.board.nodes.find((n) => n.node.id === id) ?? null);
    this.tabs.replaceChildren(
      ...PROGRESSION_BRANCHES.map((name) => {
        const { done, all } = progressionCount(tree.kids.find((k) => k.name === name)!);
        const tab = button("progression-tab", "", () => this.board && this.fly(branchView(this.board, name, this.size)));
        tab.style.setProperty("--branch", BRANCH_COLORS[name]);
        tab.append(element("b", "", name), element("span", "", `${done} / ${all}`));
        return tab;
      }),
    );
    this.redraw();
  }

  /** Another character may come: nothing of this one stays. */
  reset(): void {
    this.board = this.drawing = this.view = this.flight = null;
    this.select(null);
    this.tabs.replaceChildren();
    this.redraw();
  }

  private get size() {
    return { width: this.canvas.clientWidth, height: this.canvas.clientHeight };
  }

  private pointOf(e: MouseEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private press(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    if (this.pointers.size === 0) this.dragged = false;
    else this.dragged = true; // two fingers choose nothing
    this.pointers.set(e.pointerId, this.pointOf(e));
    this.flight = null;
  }

  private move(e: PointerEvent): void {
    const before = this.pointers.get(e.pointerId);
    const now = this.pointOf(e);
    if (!this.board || !this.view) return;
    if (!before) {
      const over = e.pointerType !== "touch" && nodeAt(this.board, this.view, now.x, now.y, this.size, false);
      this.canvas.style.cursor = over ? "pointer" : "";
      return;
    }
    if (!this.dragged && Math.hypot(now.x - before.x, now.y - before.y) < DRAG_PIXELS) return;
    this.dragged = true;
    const other = [...this.pointers].find(([id]) => id !== e.pointerId)?.[1];
    this.pointers.set(e.pointerId, now);
    let { view } = this;
    // With two fingers the board follows the point between them, and gets as much larger as they go apart.
    const share = other ? 0.5 : 1;
    view = { ...view, x: view.x - ((now.x - before.x) * share) / view.zoom, y: view.y - ((now.y - before.y) * share) / view.zoom };
    if (other) {
      const apart = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
      view = zoomAt(view, apart, (now.x + other.x) / 2, (now.y + other.y) / 2, this.board, this.size);
    }
    this.view = keepOnBoard(view, this.board, this.size);
    this.redraw();
  }

  private release(e: PointerEvent, choose: boolean): void {
    if (!this.pointers.delete(e.pointerId) || !choose || this.dragged || !this.board || !this.view) return;
    const { x, y } = this.pointOf(e);
    this.select(nodeAt(this.board, this.view, x, y, this.size, e.pointerType === "touch"));
    this.redraw();
  }

  private zoom(factor: number, x: number, y: number): void {
    if (!this.board || !this.view) return;
    this.flight = null;
    this.view = zoomAt(this.view, factor, x, y, this.board, this.size);
    this.redraw();
  }

  private fly(to: BoardView): void {
    if (!this.board) return;
    this.flight = { from: this.view ?? wholeBoard(this.board, this.size), to, start: performance.now() };
    this.redraw();
  }

  /** Draws the board in the next frame, once. */
  private redraw(): void {
    if (this.frame === 0) this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      this.draw(now);
    });
  }

  private draw(now: number): void {
    const { size, canvas } = this;
    if (this.root.hidden || size.width === 0 || size.height === 0) return;
    const ratio = window.devicePixelRatio || 1;
    const [width, height] = [Math.round(size.width * ratio), Math.round(size.height * ratio)];
    if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!this.board || !this.drawing) {
      ctx.clearRect(0, 0, size.width, size.height);
      return;
    }
    if (this.flight) {
      const { from, to, start } = this.flight;
      const t = Math.min(1, Math.max(0, (now - start) / FLY_MS));
      const s = t * t * (3 - 2 * t);
      this.view = { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, zoom: from.zoom * (to.zoom / from.zoom) ** s };
      if (t < 1) this.redraw();
      else this.flight = null;
    }
    this.view = keepOnBoard(this.view ?? wholeBoard(this.board, size), this.board, size);
    this.drawing.draw(ctx, size.width, size.height, this.view, this.selected);
  }

  /** Shows what a node is about, or nothing. */
  private select(placed: PlacedNode | null): void {
    this.selected = placed;
    this.detail.hidden = placed === null;
    if (!placed) return;
    const { node } = placed;
    this.detail.style.setProperty("--branch", colorOf(placed));
    const close = button("progression-detail-close", "×", () => {
      this.select(null);
      this.redraw();
    });
    close.ariaLabel = "Close the details";
    const done = node.goal > 0 && node.kind !== "sub" ? node.now / node.goal : (({ done, all }) => (all ? done / all : 0))(progressionCount(node));
    const bar = element("div", "progression-bar", element("i"));
    bar.style.setProperty("--done", `${done * 100}%`);
    const parts: (HTMLElement | null)[] = [
      close,
      node.icon ? iconCanvas(node.icon, 56, this.own) : null,
      element("h3", "", detailTitle(placed)),
      element("p", "", node.text),
      node.state === "secret" ? null : bar,
      element("p", "progression-far", progressText(node)),
      node.npcs ? npcList(node.npcs, this.own) : null,
      node.places ? placeList(node.places) : null,
    ];
    this.detail.replaceChildren(...parts.filter((p) => p !== null));
    this.detail.scrollTop = 0;
  }
}

/** The kinds of monsters, with how often the player defeated each. */
function npcList(npcs: readonly { name: string; kills: number }[], own: Element): HTMLElement {
  const list = element("ul", "progression-npcs");
  for (const { name, kills } of npcs) {
    list.append(element("li", kills > 0 ? "defeated" : "", iconCanvas((SKELETON_NAMES as readonly string[]).includes(name) ? "pic:bones" : `npc:${name}`, 30, own), element("span", "", name), element("small", "", kills > 0 ? `✓ ${kills.toLocaleString("en-US")}` : "Not yet")));
  }
  return list;
}

/** The places of a land, and which of them the player found. */
function placeList(places: readonly { name: string; found: boolean }[]): HTMLElement {
  return element("ul", "progression-npcs", ...places.map(({ name, found }) => element("li", found ? "defeated" : "", element("span", "", name), element("small", "", found ? "✓ Found" : "Not yet"))));
}

export function iconCanvas(icon: string, size: number, own: Element): HTMLCanvasElement {
  const canvas = element("canvas");
  canvas.width = canvas.height = size * 2;
  canvas.style.width = canvas.style.height = `${size}px`;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(size, size);
  ctx.scale(size / 22, size / 22);
  drawProgressionIcon(ctx, icon, own);
  return canvas;
}

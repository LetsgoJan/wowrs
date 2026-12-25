import { MAPS, STARTER_MAP, emptyInventory, perElement, xpForLevel, type Element, type Inventory, type QuestPlace } from "@prymoris/shared";
import { allStyles } from "@prymoris/shared";
import type { FortyPacesState } from "./fortyPacesState";
import type { Game } from "./game";
import { World, type Random } from "./world";

/** Shared setup for the tests of the quests: the town with the people of the quests, without other NPCs. */

export interface QuestPlayer {
  id: string;
  /** The state of the quest (saved progress: a copy). */
  state(): FortyPacesState | undefined;
  view(): ReturnType<NonNullable<ReturnType<World["ownState"]>>["quests"]["at"]>;
  dialog(): { speaker: string; text: string; options: string[] } | null;
  hint(): string | null;
  /** Presses E. */
  act(): void;
  choose(answer: number | string): void;
  /** Goes through pages with one answer until a choice or the end; returns all texts. */
  read(): string;
  inventory(): Inventory;
}

/** Puts a player right next to a place (its edge), with this state of the quest. Another call for the same id moves it. */
export function questPlayer(
  world: World | Game,
  place: Pick<QuestPlace, "x" | "y">,
  options: { id?: string; state?: FortyPacesState; inventory?: Inventory; level?: number; element?: Element; coins?: number; health?: number } = {},
): QuestPlayer {
  const id = options.id ?? "a";
  const before = world.progress(id);
  world.removePlayer(id);
  world.addPlayer(id, `Player ${id}`, {
    progress: {
      styleXp: before?.styleXp ?? allStyles(perElement(xpForLevel(options.level ?? 22))),
      unlockedSpells: ["fire", "earth"],
      element: options.element ?? before?.element ?? "fire",
      mapId: STARTER_MAP,
      position: { x: place.x, y: place.y },
      health: options.health ?? before?.health ?? null,
      coins: options.coins ?? before?.coins ?? 0,
      inventory: options.inventory ?? before?.inventory ?? emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
      quests: options.state ? { fortyPaces: options.state } : before?.quests,
    },
  });
  const own = () => world.ownState(id)!;
  const dialog = () => own().dialog;
  const choose = (answer: number | string) => {
    const i = typeof answer === "number" ? answer : dialog()!.options.findIndex((o) => o.includes(answer));
    if (i < 0) throw new Error(`No answer "${answer}" in ${JSON.stringify(dialog())}`);
    world.answer(id, i);
  };
  return {
    id,
    state: () => world.progress(id)?.quests?.fortyPaces,
    view: () => own().quests.at(0),
    dialog,
    hint: () => own().hint,
    act: () => {
      world.jobKey(id, true);
      world.jobKey(id, false);
    },
    choose,
    read: () => {
      const texts: string[] = [];
      while (dialog()) {
        texts.push(dialog()!.text);
        if (dialog()!.options.length > 1) break;
        choose(0);
      }
      return texts.join("\n");
    },
    inventory: () => world.possessions(id)!.inventory,
  };
}

/** The town with only the Wizard and the people of the quests and of the jobs. */
export function questWorld(random: Random = () => 0.5): World {
  const world = new World(random, MAPS.town, "town");
  world.spawnWizards();
  world.spawnJobNpcs();
  world.spawnQuestNpcs();
  return world;
}

/** A spot where a player stands near a place, not on blocking terrain: `dx`, `dy` units from its center. */
export function beside(place: Pick<QuestPlace, "x" | "y">, dx: number, dy: number): { x: number; y: number } {
  return { x: place.x + dx, y: place.y + dy };
}


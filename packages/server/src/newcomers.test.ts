import { describe, it, expect } from "vitest";
import {
  COMBAT_STYLES,
  ELEMENTS,
  NEWCOMER_RECALL_NOTICE,
  NEWCOMER_WIZARD_PLACE,
  NO_INPUT,
  RECALL_MS,
  SCREEN_FADE_MS,
  STARTING_ZONE,
  STARTING_ZONE_MAP,
  STAY_SPEECH,
  TOWN_MAP,
  TOWN_WIZARD_PLACE,
  WIZARD_NAME,
  playerSpawnPoint,
  spawnPointFor,
  type CombatStyle,
  type Element,
  type MoveInput,
} from "@wowrs/shared";
import { Game } from "./game";
import { parseProgress, type SavedProgress } from "./progress";
import { holdKeys } from "./testKeys";
import { STYLE_MS, WizardTrial } from "./wizardTrial";
import { World } from "./world";

const newGame = () => new Game(() => 0.5);
const START = spawnPointFor(TOWN_MAP, "trial");
const run = (game: Game, ms: number) => {
  for (let t = 0; t < ms; t += 50) game.tick(50);
};
const cross = (game: Game) => run(game, 2 * SCREEN_FADE_MS + 200);
const ball = (game: Game, id = "a") => game.worldOf(id)!.player(id)!;
const wizards = (game: Game, id = "a") => game.worldOf(id)!.snapshot().filter((b) => b.name === WIZARD_NAME && !game.hiddenFrom(id).has(b.id));
const opponent = (game: Game) => wizards(game).find((b) => !b.friendly);
const inBattle = (game: Game) => game.hasBall("a") && game.worldOf("a") !== game.worlds.town;
const step = (game: Game) => ball(game).tutorial?.newcomer;
const dialog = (game: Game) => game.ownState("a")?.dialog;

function newcomer(at?: { x: number; y: number }, change?: (progress: SavedProgress) => void, game = newGame()) {
  game.addPlayer("a", "Alice", { newcomer: true });
  if (change) {
    const progress = game.progress("a")!;
    change(progress);
    game.removePlayer("a");
    game.addPlayer("a", "Alice", { progress });
  }
  if (at) Object.assign(ball(game), at);
  return game;
}
/** Holds only these keys for this long. */
function walkFor(game: Game, keys: Partial<MoveInput>, ms: number) {
  holdKeys(game, "a", { ...NO_INPUT, ...keys });
  run(game, ms);
  holdKeys(game, "a", NO_INPUT);
}
const nextTo = (place: { x: number; y: number }) => ({ x: place.x, y: place.y - 30 });
const press = (game: Game) => {
  game.jobKey("a", true);
  game.jobKey("a", false);
};
function startFight(game = newcomer(nextTo(NEWCOMER_WIZARD_PLACE))) {
  press(game);
  game.answer("a", 0);
  game.answer("a", 0);
  cross(game);
  return game;
}
function win(game: Game) {
  game.damage(opponent(game)!.id, 1e6);
  game.worldOf("a")!.damage(opponent(game)?.id ?? "", 1e6);
  game.tick(50);
}

describe("the starting zone", () => {
  it("is where a new character begins; who has progress from before there was one is done with it", () => {
    const game = newcomer();
    expect(ball(game)).toMatchObject(START);
    expect(step(game)).toBe("trial");
    expect(ball(game).element).toBe("earth");
    game.addPlayer("b", "Bob");
    expect(ball(game, "b")).toMatchObject(playerSpawnPoint(TOWN_MAP));
    expect(ball(game, "b").tutorial).toEqual({});
  });

  it("cannot be left before the Wizard is defeated: a wall stops the player, and he calls it back once each time", () => {
    const game = newcomer({ x: 5900, y: STARTING_ZONE.bottom - 150 });
    const heard: string[] = [];
    const listen = () => heard.push(...game.ownState("a")!.events.flatMap((e) => (e.type === "speech" ? [e.text] : [])));
    game.tick(50);
    listen();
    expect(heard).toEqual([]);
    const walk = (keys: Partial<MoveInput>, ms: number) => {
      walkFor(game, keys, ms);
      listen();
    };
    walk({ down: true }, 4000);
    expect(ball(game).y).toBeCloseTo(STARTING_ZONE.bottom - ball(game).radius);
    expect(heard).toEqual([STAY_SPEECH]);
    walk({ up: true }, 1000);
    walk({ down: true }, 2000);
    expect(heard).toEqual([STAY_SPEECH, STAY_SPEECH]);
  });

  it("is open for who defeated the Wizard, and he is gone from there", () => {
    const game = newcomer({ x: 5900, y: STARTING_ZONE.bottom - 50 }, (p) => (p.tutorial = { newcomer: "road" }));
    walkFor(game, { down: true }, 1500);
    expect(ball(game).y).toBeGreaterThan(STARTING_ZONE.bottom);
    expect(wizards(game)).toHaveLength(1);
    expect(wizards(game)[0]).toMatchObject({ x: TOWN_WIZARD_PLACE.x, y: TOWN_WIZARD_PLACE.y });
  });

  it("is where a player in its first steps comes back when it dies, and it cannot recall or change its element", () => {
    for (const newcomerStep of ["trial", "road"] as const) {
      const game = newcomer(undefined, (p) => (p.tutorial = { newcomer: newcomerStep }));
      const element = ball(game).element;
      game.setElement("a", ELEMENTS.find((e) => e !== element)!);
      expect(ball(game).element).toBe(element);
      game.startRecall("a");
      expect(game.ownState("a")!.events).toContainEqual({ type: "notice", text: NEWCOMER_RECALL_NOTICE });
      run(game, RECALL_MS + 100);
      expect(ball(game)).toMatchObject(START);
      Object.assign(ball(game), { x: START.x + 50 });
      game.damage("a", 1e6);
      const [death] = game.takePlayerDeaths();
      game.addPlayer("a", "Alice", { progress: parseProgress(JSON.stringify(death.progress), "fire") });
      expect(ball(game)).toMatchObject(START);
      expect(step(game)).toBe(newcomerStep);
    }
  });
});

describe("the battle with the Wizard", () => {
  it("begins after his welcome, in a copy of the starting zone; a player can also say no", () => {
    const game = newcomer(nextTo(NEWCOMER_WIZARD_PLACE));
    press(game);
    expect(dialog(game)?.text).toMatch(/Fresh blood/);
    game.answer("a", 0);
    game.answer("a", 1);
    cross(game);
    expect(inBattle(game)).toBe(false);
    startFight(game);
    expect(inBattle(game)).toBe(true);
    expect([...game.takeBattleStates().values()][0].private).toBe("trial");
    expect(wizards(game)).toHaveLength(1);
    expect(opponent(game)).toMatchObject({ element: "fire" });
    expect(opponent(game)!.elementLevels.fire).toBe(10);
  });

  it("he changes his combat style every 6 seconds, and goes round all three", () => {
    const game = startFight();
    const seen: CombatStyle[] = [opponent(game)!.style];
    expect(STYLE_MS).toBe(6000);
    for (let i = 0; i < 3; i++) {
      for (let t = 0; t < STYLE_MS; t += 1000) {
        ball(game).health = ball(game).maxHealth;
        run(game, 1000);
      }
      seen.push(opponent(game)!.style);
    }
    expect(new Set(seen.slice(0, 3))).toEqual(new Set(COMBAT_STYLES));
    expect(seen[3]).toBe(seen[0]);
  });

  it("gives 3 times the XP of another NPC for the same damage", () => {
    let trial!: WizardTrial;
    const world = new World(() => 0.5, STARTING_ZONE_MAP, "town", (quests) => [(trial = new WizardTrial(quests, "a"))]);
    world.addPlayer("a", "Alice", { newcomer: true });
    const p = world.player("a")!;
    Object.assign(p, nextTo(NEWCOMER_WIZARD_PLACE));
    trial.start();
    const xp = () => Object.values(p.elementXp).reduce((sum, v) => sum + v, 0);
    const before = xp();
    const wizard = () => world.snapshot().find((b) => b.name === WIZARD_NAME)!;
    world.setStyle("a", "ranged");
    for (let t = 0; t < 3000; t += 50) {
      world.aim("a", wizard());
      world.tick(50);
    }
    const damage = wizard().maxHealth - wizard().health;
    expect(damage).toBeGreaterThan(0);
    expect(xp() - before).toBeCloseTo(3 * damage);
  });

  it("won: he tells the way, and is gone when the player is back", () => {
    const game = startFight();
    win(game);
    expect(step(game)).toBe("road");
    expect(inBattle(game)).toBe(true);
    game.answer("a", 0);
    expect(dialog(game)?.text).toMatch(/Driftmoor/);
    game.answer("a", 0);
    cross(game);
    expect(inBattle(game)).toBe(false);
    expect(wizards(game)).toHaveLength(1);
  });

  it("lost: the player starts again in the starting zone, and can try again", () => {
    const game = startFight();
    game.worldOf("a")!.damage("a", 1e6);
    const [death] = game.takePlayerDeaths();
    game.tick(50);
    game.addPlayer("a", "Alice", { progress: death.progress });
    expect([step(game), inBattle(game)]).toEqual(["trial", false]);
    Object.assign(ball(game), nextTo(NEWCOMER_WIZARD_PLACE));
    startFight(game);
    expect(opponent(game)).toBeDefined();
  });

  /**
   * A new character fights the Wizard: from where it stands, or in melee walking up to him. All fights are in one world without
   * other NPCs (making a whole game for each takes long). Returns whether the player won.
   */
  function fights(list: readonly { element: Element; style: CombatStyle; attacks: boolean }[]): boolean[] {
    let trial!: WizardTrial;
    const world = new World(() => 0.5, STARTING_ZONE_MAP, "town", (quests) => [(trial = new WizardTrial(quests, "a"))]);
    return list.map(({ element, style, attacks }) => {
      world.addPlayer("a", "Alice", { newcomer: true });
      const p = world.player("a")!;
      p.element = element;
      world.setStyle("a", style);
      Object.assign(p, nextTo(NEWCOMER_WIZARD_PLACE));
      trial.start();
      for (let t = 0; t < 60_000 && world.hasBall("a") && p.tutorial?.newcomer === "trial"; t += 50) {
        const wizard = world.snapshot().find((b) => b.name === WIZARD_NAME)!;
        const far = style === "melee" && attacks && Math.hypot(wizard.x - p.x, wizard.y - p.y) > 45;
        if (attacks) world.aim("a", { x: wizard.x, y: wizard.y });
        holdKeys(world, "a", { left: far && wizard.x < p.x - 5, right: far && wizard.x > p.x + 5, up: far && wizard.y < p.y - 5, down: far && wizard.y > p.y + 5 });
        world.tick(50);
      }
      const won = world.hasBall("a") && p.tutorial?.newcomer === "road";
      world.answer("a", null);
      world.removePlayer("a");
      world.tick(50);
      for (const b of world.snapshot()) world.damage(b.id, 1e6);
      world.tick(50);
      return won;
    });
  }

  it("can be won by every new character that keeps attacking, whatever its element and style", () => {
    const list = ELEMENTS.flatMap((element) => COMBAT_STYLES.map((style) => ({ element, style, attacks: true })));
    const won = fights(list);
    expect(list.filter((_, i) => !won[i])).toEqual([]);
  });

  it("is lost by who does nothing", () => {
    expect(fights([{ element: "water", style: "melee", attacks: false }])).toEqual([false]);
  });
});

describe("the first talk with the Wizard in Driftmoor", () => {
  it("gives the elemental spells and ends the first steps; before it he has no shop", () => {
    const game = newcomer(nextTo(TOWN_WIZARD_PLACE), (p) => (p.tutorial = { newcomer: "road" }));
    Object.assign(ball(game), { tutorial: { newcomer: "road" }, ...nextTo(TOWN_WIZARD_PLACE) });
    const spells = () => game.worldOf("a")!.stateOf("a").availableSpells;
    expect(spells()).toEqual([]);
    press(game);
    expect(game.ownState("a")!.events.some((e) => e.type === "shop")).toBe(false);
    game.answer("a", 0);
    expect(dialog(game)?.text).toMatch(/element/);
    expect(step(game)).toBeUndefined();
    expect(spells()).toEqual([...ELEMENTS]);
    game.answer("a", null);
    press(game);
    expect(game.ownState("a")!.events.some((e) => e.type === "shop")).toBe(true);
    game.damage("a", 1e6);
    const [death] = game.takePlayerDeaths();
    game.addPlayer("a", "Alice", { progress: death.progress });
    expect(ball(game)).toMatchObject(playerSpawnPoint(TOWN_MAP));
  });
});

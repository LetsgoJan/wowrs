import { BALL_RADIUS, ELEMENT_CIRCLE_TEXT, ELEMENT_ROWS_TEXT, NEWCOMER_WIZARD_PLACE, STARTING_ZONE, STAY_SPEECH, TALK_HINT, TOWN_WIZARD_PLACE, TRIANGLE_TEXT, WALL_SIGHT, WIZARD_NAME } from "@prymoris/shared";
import type { Ball } from "./ball";
import { say, type Dialog, type Quest, type QuestAction, type QuestWorld, type Viewer } from "./quests";

/**
 * The first steps of a new character on the shared map of the town (see Start of the game in docs/DESIGN.md): the Wizard
 * of the starting zone, that is only there for who did not defeat him yet, and the first talk with the Wizard in
 * Driftmoor. The battle itself is in wizardTrial.ts.
 */
export class Newcomers implements Quest {
  private wizardId: string | null = null;
  /** The players near the wall that the Wizard already called back. */
  private called = new Set<string>();

  constructor(private world: QuestWorld) {}

  spawnNpcs(): void {
    this.wizardId = this.world.spawnFriendly(WIZARD_NAME, NEWCOMER_WIZARD_PLACE.x, NEWCOMER_WIZARD_PLACE.y);
  }

  hidden(viewer: Viewer): string[] {
    return this.wizardId !== null && viewer.tutorial?.newcomer !== "trial" ? [this.wizardId] : [];
  }

  actions(player: Ball): QuestAction[] {
    const step = player.tutorial?.newcomer;
    if (step === "trial") return [{ place: NEWCOMER_WIZARD_PLACE, hint: TALK_HINT, act: () => this.welcome(player) }];
    if (step === "road") return [{ place: TOWN_WIZARD_PLACE, hint: TALK_HINT, act: () => arrived(player) }];
    return [];
  }

  private welcome(player: Ball): Dialog {
    return say(WIZARD_NAME, "Ahh! Fresh blood. Welcome to Prymoris! A world full of wonder, but also full of danger.", "Go on", () => ({
      ...say(WIZARD_NAME, `Before anything else, learn the combat triangle! ${TRIANGLE_TEXT}`, "Got it", () => this.challenge(player)),
      picture: "combatTriangle",
    }));
  }

  private challenge(player: Ball): Dialog {
    return {
      speaker: WIZARD_NAME,
      text: "I can't let you go just yet. First prove that you can stand on your own two feet: defeat me!",
      options: [{ text: "I am ready. Fight me!", choose: () => this.world.enterBattle(player.id) }, { text: "Not yet." }],
    };
  }

  defeated(): void {}

  /** Who comes near enough to see the wall is called back, once every time. */
  tick(): void {
    if (this.wizardId === null) return;
    const near = this.world
      .playersNear(NEWCOMER_WIZARD_PLACE, Infinity)
      .filter((p) => p.tutorial?.newcomer === "trial" && STARTING_ZONE.bottom - p.y - BALL_RADIUS < WALL_SIGHT);
    for (const p of near) {
      if (!this.called.has(p.id)) this.world.tell(p.id, { type: "speech", npcId: this.wizardId, text: STAY_SPEECH });
    }
    this.called = new Set(near.map((p) => p.id));
  }
}

/** The Wizard in Driftmoor explains the elements. After that the player has its elemental spells, and the first steps are done. */
function arrived(player: Ball): Dialog {
  return say(WIZARD_NAME, "There you are! Welcome to Driftmoor. You fought me with the element you were born with, but there are seven of them.", "Seven?", () => ({
    ...say(WIZARD_NAME, ELEMENT_CIRCLE_TEXT, "Go on", () => ({
      ...say(WIZARD_NAME, ELEMENT_ROWS_TEXT, "I understand", () => changeElements(player)),
      picture: "elementRows",
    })),
    picture: "elementCircle",
  }));
}

function changeElements(player: Ball): Dialog {
  delete player.tutorial?.newcomer;
  return say(
    WIZARD_NAME,
    "So pick the right element for every fight. Close to me you can change yours whenever you like. To change it anywhere else, find the altar of an element and unlock it there.",
    "I will",
    () => say(WIZARD_NAME, "Now go and explore the world! The people of Driftmoor can teach you their jobs. And should you fall, you will wake up here on the square.", "Thank you!"),
  );
}

import { SPELL_LOCKED_NOTICE, emptyStyleXp, styleLevels, type CombatStyle, ELEMENTS, petUnlocked, type Element } from "@prymoris/shared";
import { updatePlayerStats, type Ball } from "./ball";
import type { World } from "./world";

/** What players choose to fight with: the combat style, the elemental spell, the pet, and where they aim. */
export class PlayerChoices {
  constructor(
    private balls: ReadonlyMap<string, Ball>,
    private world: Pick<World, "isNearWizard" | "tell">,
  ) {}

  /** The elemental spells a player can switch to now. Empty for NPCs. */
  availableSpells(ball: Ball): Element[] {
    if (ball.isNpc) return [];
    if (ball.balanced) return [...ELEMENTS];
    if (this.world.isNearWizard(ball.id)) return [...ELEMENTS];
    return ELEMENTS.filter((e) => ball.unlockedSpells.has(e));
  }

  /** A player fights in another combat style. */
  setStyle(id: string, style: CombatStyle): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    ball.style = style;
    updatePlayerStats(ball); // attack follows the active style
  }

  /** A player holds the mouse button down to shoot or swing at this point, or lets it go (null). */
  aim(id: string, at: { x: number; y: number } | null): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (!at) {
      delete ball.aim;
      return;
    }
    if (!ball.aim) ball.clicked = { x: at.x, y: at.y };
    ball.aim = { x: at.x, y: at.y };
  }

  /**
   * Switches the active element (elemental spell) of a player, but only to a spell that is
   * available: unlocked at its altar, or any while near the Wizard. Trying a locked one tells the
   * player SPELL_LOCKED_NOTICE. In its first steps a player has no elemental spells yet.
   */
  setElement(id: string, element: Element): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc || ball.tutorial?.newcomer || element === ball.element) return;
    if (!this.availableSpells(ball).includes(element)) {
      this.world.tell(id, SPELL_LOCKED_NOTICE);
      return;
    }
    ball.element = element;
    updatePlayerStats(ball); // attack follows the active element
  }

  /** A player takes the pet of an element, if it is unlocked, or puts its pet away (null). */
  choosePet(id: string, pet: Element | null): void {
    const ball = this.balls.get(id);
    if (!ball || ball.isNpc) return;
    if (pet === null) delete ball.pet;
    else if (petUnlocked(styleLevels(ball.styleXp ?? emptyStyleXp()), pet)) ball.pet = pet;
  }
}

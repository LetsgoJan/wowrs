# Game specification

## World and view
- Top-down camera, like agar.io.
- The camera always follows the player.
- Every character is a ball with a radius of 10.
- The world is 2000 x 2000. A ball cannot cross the edge: it stops against it.
- The server runs at 20 ticks per second (50 ms per tick).

## Elements (7 kinds of characters)
| Key | Element | Color |
|---|---|---|
| 1 | fire | red |
| 2 | lava | dark red |
| 3 | earth | brown |
| 4 | nature | green |
| 5 | ice | light blue |
| 6 | water | blue |
| 7 | steam | grey |

## Player or NPC
- Border of the ball: black = player, grey = NPC.

## NPCs
| NPC | Max health | Health regen | Armour | Attack | Element (level) | Total level | Count at start |
|---|---|---|---|---|---|---|---|
| Goblin | 50 | 5% | 0 | 5 | earth (1), other elements 0 | 1 | 10 |

- All NPCs have 5% health regen by default.
- NPCs spawn when the server starts, at random positions, but never within a radius
  of 200 from the center of the world.
- NPCs stand still (for now).

## Start of the game
1. The player sees a screen where they enter their name.
2. After clicking Start they appear in the world.
3. They start with a random element, always in the center of the world.

## Names
- A name cannot be empty (leading and trailing whitespace does not count).
- A name is at most 16 characters.
- NPC names (see NPCs) are forbidden as player names, in any capitalization
  (so "goblin" and "GOBLIN" are not allowed either).
- Duplicate names are not allowed. The check is case-sensitive: "Alice" and "alice" are both allowed.

## Stats
Every ball (player and NPC) has:
- **Max health** and **current health**
- **Health regen**: percentage of max health gained per second (see Health)
- **Armour**
- **Attack**
- **Active element**
- **Element level** for each of the 7 elements
- **Total level**: the sum of all element levels

Default values for players: max health 100, health regen 5%, armour 0, attack 10,
every element at level 1 (so total level 7). NPC values are listed under NPCs.
Armour and attack do nothing yet; they are only displayed.

## Health
- Every ball has health and a max health. You start with full health.
- Max health is 100 by default. Later it will depend on level, among other things.
- Health 0: the player dies, is removed from the world and returns to the start screen
  with the message "You died.". They may start again right away, also with the same name.
- Regeneration: after 3 seconds without damage, the health regen percentage (5% by default)
  of max health is gradually restored per second, up to the maximum. New damage restarts
  the 3 seconds.
- Health bar: below the ball. When health has been at max for 3 seconds, the bar fades
  out in 0.5 seconds and is then invisible. As soon as health drops below max, it is
  visible again immediately.
- Debug feature: U deals 20 damage to yourself. This does not work when the server runs
  with NODE_ENV=production.

## Combat
- Players cannot move through NPCs. A player moving into an NPC stops against it and
  does not slide around it. Moving away is always possible.
- A player and an NPC that touch each other are fighting. The fight lasts as long as they
  touch; it ends when the player moves away or one of them dies.
- While fighting, both lose health continuously at the speed of the opponent's attack:
  10 attack = 10 damage per second.
- Someone fighting several opponents splits their attack equally among them
  (e.g. 10 attack against 2 Goblins = 5 damage per second to each).
- Armour does nothing yet.
- Damage from combat restarts the 3-second regeneration delay, so nobody regenerates while fighting.
- A dead NPC is removed from the world. There are no respawns for now.
- Players pass through each other and do not fight each other (for now).
- Fighting balls shake by at most 1 unit. The shaking is visual only and does not change their actual position.

## Interface
- Element bar: at the bottom center of the screen, the 7 elements are shown as balls with
  a radius of 50, in their own color with their key number inside. They have a white
  border; the active element has a wider white border. A thin black outline surrounds
  the white border.
- Stats panel: top left, on a dark semi-transparent background. From top to bottom:
  1. Health bar with the exact value inside in black, e.g. "50/100" (current rounded up).
  2. Health regen in green, in exact HP per second (e.g. "+2.5 HP/s").
  3. Armour in blue.
  4. Attack in red.
  5. Active element in the element's color, followed by its element level, e.g. "Water (1)".
  6. Total level in white.

## Controls
- Move with W, A, S, D.
- Movement speed is fixed: 200 units per second. Diagonal is as fast as straight.
- Switch element with keys 1 to 7.

## Open questions (not decided yet, do not fill in yourself)
- Do elements do anything besides their color? If so, what?
- What do NPCs do? Do they move, and if so, how?
- Do NPCs come back (respawn) when they die? If so, where and after how long? (No respawns for now.)
- Do players collide with or fight each other?
- XP and level system: what do players get for defeating an NPC? (Will be implemented later.)

import type { PatchNote } from "./patchNotes";

/**
 * The patch notes of every version, the oldest first (see News board in docs/DESIGN.md). Made by `npm run deploy`
 * (packages/shared/scripts/deploy.ts) just before every deploy: do not change them here, but on the news board.
 */
export const PATCH_NOTES: readonly PatchNote[] = [
  {
    "version": "0.0.1",
    "date": "2026-12-21",
    "text": "- The chat box is text on the page, so its lines can be selected and copied\n- An NPC that respawns on a player standing still does not fight it until it moves\n- Leaderboard: a Tide Wardens ranking, how often a player beat the Tide Warden\n- An NPC stuck on its way home for a second is gone, and back at home right away\n- Elemental armour: five pieces per element, 1% defence each against its element, dropped by NPCs by level\n- The news board with announcements and patch notes, which developers can change\n- The news board on the square, its window with announcements and patch notes, and the version on the title screen\n- Hosting: deploy with npm run deploy, which writes the patch notes first\n- The gold bars in the bank stand with their wide foot down"
  },
  {
    "version": "0.0.2",
    "date": "2026-12-21",
    "text": "- Levels per element in melee, ranged and magic: 21 levels, attack and health from them\n- Ranged and magic shoot projectiles; NPCs fight in their combat style\n- Combat styles (Shift+1/2/3 and buttons), shooting with the mouse, projectiles, skills per style\n- Name label: a player's level of its active element in its active combat style"
  },
  {
    "version": "0.0.3",
    "date": "2026-12-21",
    "text": "- The Dragon is ranged: its breath shoots a projectile at each player that fights it"
  },
  {
    "version": "0.0.4",
    "date": "2026-12-21",
    "text": "- Projectiles do not leave the terrain of their shooter: no more safe spots\n- Projectiles only hit who stands on the terrain of their shooter, also at the edge"
  },
  {
    "version": "0.0.5",
    "date": "2026-12-21",
    "text": "- Pets: level 99 in an element in all three combat styles unlocks its pet\n- The Dragon shoots over the lava of its nest, and twice as far"
  },
  {
    "version": "0.0.6",
    "date": "2026-12-21",
    "text": "- Players explore Frelyord, and what they explored is saved\n- The world map reply has the friends in Frelyord at their place, and what the player explored\n- World map: a Frelyord tab that shows only what the player explored\n- NPCs evade when they are cheesed"
  },
  {
    "version": "0.0.7",
    "date": "2026-12-21",
    "text": "- Tutorial tasks per job (find the NPC, make 5, hand in 5), saved and sent to the player\n- Tutorial task list \"Explore the world\" below the menu, and its rules in the design\n- Tutorial tasks: collapsible, \"Start your first quest\" after the 7 job tasks, and gone once a quest is started\n- Switching to a locked spell tells the player to change element at the Wizard\n- A job with the wrong element tells which element it needs and to change it at the Wizard\n- A job with the wrong element always tells to change it at the Wizard, also when the level is too low\n- Players that have a quest never see the tutorial tasks"
  },
  {
    "version": "0.0.8",
    "date": "2026-12-21",
    "text": "- The leaderboard shows which players are online\n- Fix the type of the leaderboard characters (online)\n- The friends window has an All tab with the players online now\n- Projectiles fly over and hit on every terrain, not only the terrain of their shooter\n- Shooting NPCs only stand still and shoot with a clear shot; else they come closer\n- The town gates keep out NPCs and projectiles; a player in the town never hurts an NPC outside\n- NPCs walk on every terrain a player can walk on, not only the terrain they spawned on"
  },
  {
    "version": "0.0.9",
    "date": "2026-12-21",
    "text": "- A shooting NPC that misses because the player dodged does not evade\n- Repeat XP: half the XP from a spawn the player killed or reset in the last 5 minutes\n- Bosses: the Dragon and the Tide Warden always give full XP, and have their own leaderboard group"
  },
  {
    "version": "0.0.10",
    "date": "2026-12-21",
    "text": "- Admin: every table and every saved value, and lists sorted on any column (server)\n- Admin window: tabs for every table, lists sorted by a click on a column head\n- Fishing: always 4 free bubble spots, a new one right away when one is taken or runs out\n- General Store: the inside of the L-shaped house west of the square, its furniture, and the rules for selling armour (shared)\n- General Store: the Shopkeeper opens the store, where a player sells armour for 30 coins a piece (server)\n- General Store: the store window, the Shopkeeper and the new furniture drawn (client), and the rules in DESIGN.md\n- First start: the arrow points at the i wherever it is in the menu, and the Discord link is dimmed and inert too"
  },
  {
    "version": "0.0.11",
    "date": "2026-12-22",
    "text": "- The mouse wheel zooms the camera, from the normal view to 2 times closer; inside a house the zoom is fixed\n- The mouse wheel zooms in to 3 times closer instead of 2; the zoom test's clock only goes forward\n- Items in the inventory can be dragged to another slot; two items swap places\n- Barracks: the inside of the big L-shaped house in the north-west of the town, with the Captain\n- Arena: a hexagon of sand behind the barracks, reached through its back door; the town wall bends around it\n- Arena: players fight each other there, with protection on coming in and no leaving right after a hit\n- Bounties: the Captain pays for defeating 10 of a kind of monster; the progress stands in the stats panel\n- Town wall: no bump in the bend around the arena\n- Eldergrove Ancient: a boss in three phases that three Ancient Ents keep asleep, in a larger grove; it can leave a Nature Talisman\n- Eldergrove Ancient: its element also shows as a symbol, and its rules are in the design\n- Bounties: 10 different NPCs of six mountain kinds, with extra XP, a window in the menu and a ranking\n- World map: developers see where the Ancient Ents are\n- Ancient Ents change to another element every 7 seconds, shown by a symbol above their name\n- Eldergrove Ancient: the arena is a bit larger than the light grass; debug feature for 10 times more damage\n- Eldergrove Ancient changes its element every 7 seconds; the Ancient Ents keep theirs\n- Eldergrove: small changes to the map in the south-west"
  },
  {
    "version": "0.0.12",
    "date": "2026-12-22",
    "text": "- Eldergrove Ancient: the creatures in the fight come half as often"
  },
  {
    "version": "0.0.13",
    "date": "2026-12-23",
    "text": "- Melee: swings of a sword instead of damage by touching\n- NPCs: passive animals, hunters that notice you sooner, no crow nests; a hurt herd animal calls its herd\n- Popups for damage on who takes it, and for XP above the own name\n- Chat settings: hide who joins and leaves, apart for players and guests\n- Crow and Baby Crow: leash range 300 instead of 800, now that no nest calls them\n- The Eldergrove Ancient has its own boss music, for who is in its grove while it is awake\n- Steam is called air everywhere; characters saved with steam keep it as air\n- The arena has no name above it in the world anymore\n- Name labels never cover each other"
  },
  {
    "version": "0.0.14",
    "date": "2026-12-23",
    "text": "- Damage popups show diagonally above the right end of the health bar; the XP popup is a bit higher\n- How to play: the summary only shows the damage bonuses, with the combat triangle, and where to go, up to the final boss\n- The keys are bindings that the browser remembers; melee, ranged and magic are on Z, X and C\n- Settings: a tab to choose every key; the game names the keys the player chose\n- Arena: swings reach twice as far, and nobody heals (no regeneration, no health potions)\n- Chat: news when a player dies, that can be turned off in the chat settings\n- The spell buttons are 20% smaller; the combat style buttons are a column left of them\n- Inspect mode: the stats panel no longer lists the levels of the elements"
  },
  {
    "version": "0.0.15",
    "date": "2026-12-23",
    "text": "- The settings window is twice as wide\n- Arena board in the barracks: free for all, duels and ranked matches, with a match history\n- The Water Talisman drops 1 in 80 times (was 200), the Nature Talisman 1 in 5 (was 80)\n- The spell buttons are lower, exactly next to the button for ranged\n- Items stack in the bank without a limit, and can be dragged in it and to and from the inventory\n- A kill that counts for your bounty ends the 50% XP of repeat kills, for all creatures\n- The 50% XP of repeat kills lasts 2 minutes (was 5)\n- A sword swing does less to each target the more it hits: 85% for two, 70% for three, 60% for four or more"
  },
  {
    "version": "0.0.16",
    "date": "2026-12-23",
    "text": "- The Dragon switches between fire and lava every 3 seconds\n- New players start in a starting zone, where they first have to defeat the Wizard\n- The arena of the Eldergrove Ancient follows the shape of the light grass, 50 units larger"
  },
  {
    "version": "0.0.17",
    "date": "2026-12-23",
    "text": "- New players start as earth; the Wizard of the starting zone gives 3 times the XP and changes style every 6 seconds\n- The inventory is open when you come into the game; Tab still closes it\n- Jobs have no level requirement anymore, and give 20% less XP and 50% less coins\n- How to play: a topic Equipment with all talismans and elemental armour and their drop rates\n- Decoration: where plants, stones and trees are on the maps\n- Decoration on both maps: flowers, shrubs, stones and more to walk over, and trees on rock, mountains and volcanoes"
  },
  {
    "version": "0.0.18",
    "date": "2026-12-23",
    "text": "- The Wizard of the starting zone has 600 health and 8 attack: a new character has to dodge to win"
  },
  {
    "version": "0.0.19",
    "date": "2026-12-23",
    "text": "- The Wizard of the starting zone has 6 attack instead of 8\n- The baby NPCs around the town always give full XP, also when you kill the same one again\n- The battle with the Wizard of the starting zone begins with the player further away from him\n- The Wizard of the starting zone explains the combat triangle, also after he defeats you; until you defeat him you heal 3 times as fast, but not in the battle\n- The Wizard in Driftmoor explains the elements with pictures, before the elemental spells appear"
  },
  {
    "version": "0.0.20",
    "date": "2026-12-23",
    "text": "- The starting zone has a road from where you begin to the Wizard, a pond and some trees\n- A small house next to the spawn in the starting zone, only as decoration\n- The house in the starting zone is further north, and the road begins at its door"
  },
  {
    "version": "0.0.21",
    "date": "2026-12-24",
    "text": "- A new name takes the place of a vote that a deleted account with that name left\n- The server survives an error in one message, and saves everyone before it stops on any other error\n- The admin window: deleted patch notes stay away, long news stays whole, and a new name takes the arena matches along\n- Nobody can take the name of the Banker, the Shopkeeper or the Captain any more\n- Coming back to the tab no longer plays all the sounds you missed at once\n- Long news with many special characters no longer breaks the connection\n- At most 20 new characters per hour from one address\n- An NPC that is home again after a fight forgets who fought it: only who fights it after that gets the kill and the drop\n- The stats panel no longer shows armour, which did nothing\n- The game loads faster: its files are sent compressed, about a third of the size"
  },
  {
    "version": "0.0.22",
    "date": "2026-12-24",
    "text": "- The ground stays sharp and smooth on very large screens; the map of Frelyord forgets the previous player\n- No more thin lines in the ground, and a smoother game on screens with Windows scaling\n- A quick click shoots with ranged and magic too, like it swings with melee\n- Trading: the rules, the messages and the swap itself\n- The Discord button opens the new invite\n- Trading: two players swap items and coins, in a window that both have to accept\n- A page for itch.io that shows the live game\n- Trading: the window leaves the inventory free, also on a narrow screen"
  },
  {
    "version": "0.0.23",
    "date": "2026-12-24",
    "text": "- Claude checks types and tests before every commit, and cannot read the generated map data\n- World is smaller: saving players, unlocking at altars and what clients see of a ball have their own files\n- World is smaller again: moving, travelling, the choices of players, their items and the debug actions are their own parts\n- The Wizard of the starting zone is easier: 500 health, 5 attack and no regeneration\n- Who dies on the way to Driftmoor is told to stay on the road\n- The free camera can watch other maps and private battles (server)\n- The free camera can watch other maps and private battles (client)\n- Developers choose in the map window what their free camera watches"
  },
  {
    "version": "0.0.24",
    "date": "2026-12-25",
    "text": "- The game is now called Prymoris"
  },
  {
    "version": "0.0.25",
    "date": "2026-12-25",
    "text": "- The game has a new address: prymoris.fly.dev"
  },
  {
    "version": "0.0.26",
    "date": "2026-12-25",
    "text": "- Guests take their character along from the old address"
  },
  {
    "version": "0.0.27",
    "date": "2026-12-25",
    "title": "Play on your phone",
    "text": "You can now play Prymoris on your phone. Hold it sideways and use both thumbs.\n\nControls\n- Your left thumb walks, your right thumb attacks.\n- Tap on the right side to attack the closest enemy.\n- Zoom in and out with two fingers.\n- Buttons on the screen do what the keys do on a computer, like talking, fishing or drinking a health potion.\n\nInventory and shops\n- The inventory, the shops, the bank and all other windows fit on a small screen.\n- Hold your finger on an item to see what it does and what you can do with it.\n\nGood to know\n- Add the game to your home screen to open it like an app."
  },
  {
    "version": "0.0.28",
    "date": "2026-12-25",
    "title": "See how far you are",
    "text": "There is a new progression board. It shows everything there is to do in the game, and how far you are. Open it from the menu: it is the button with three dots around a middle one.\n\nThe four branches\n- Explorer: find places, meet people, unlock altars and defeat every kind of monster.\n- Disciple: raise your levels, work at your jobs and hunt monsters.\n- Collector: get high on the leaderboard, find armour and treasures, and earn coins.\n- Gladiator: fight other players in the arena.\n\nHow it works\n- Drag to look around, and zoom in to see more. On a phone you do this with your fingers.\n- Click or tap on a goal to see what to do for it.\n- In the Bestiary you see which monsters you have defeated, and which you still have to find.\n\nGood to know\n- Your levels, kills, jobs and coins from before count too.\n- Places you visit, your best places on the leaderboard and wins in free for alls count from now on."
  },
  {
    "version": "0.0.29",
    "date": "2026-12-25",
    "title": "Look at the progress of others",
    "text": "Progression boards are now public. You can see how far every other player is, and they can see how far you are.\n\nWhere to find a board\n- Click or tap on a player.\n- Use the button with the three dots next to a name in the friends window or on the leaderboard.\n- It also works for players who are not in the game now.\n- Secrets that you did not find yourself stay secret.\n\nClicking a player\n- A small window opens. There you can ask that player to trade, or open the progression board.\n- In the arena a click is still an attack.\n\nAlso new\n- The progression board now fills the whole screen."
  },
  {
    "version": "0.0.30",
    "date": "2026-12-26",
    "title": "A world twice as big",
    "text": "The world\n- The world around Driftmoor is twice as big. Driftmoor now lies in the middle of it, by a lake, with roads to every side.\n- There are five new lands: the Great Plain, the Delta Marsh, the Rocky Shore, the Fire Lands and the Lava Lands.\n- One long river runs from the snow of Frostpeak through the forest to the sea.\n- There are dozens of new places to find, such as a windmill, a stone circle, a burnt village and a sunken temple.\n- A road goes north through the mountains to the gate of a new city. The gate is still closed.\n- New players now have a short, safe road from where they begin to the south gate of Driftmoor.\n- If you were somewhere that no longer exists, you begin in Driftmoor.\n\nThe Driftmoor Coast\n- The land by the sea looks completely new, with dunes, pebble beaches, white cliffs, purple-brown heath, a salt marsh and fields of grain.\n- You walk slower in the bog on the heath and in the mud by the sunken harbour. Stay on the road if you are in a hurry.\n\nCreatures\n- 28 new creatures live in the wild, from the Cave Bear to the Volcano Colossus. Most of them are for strong players.\n- The strongest live alone, at the end of a trail or at a special place.\n- Many attacks with an effect, such as burning, freezing and stealing life, are stronger. You can now see on a character what is wrong with it.\n- The level of a creature now tells better how hard it is to defeat.\n\nAlso new\n- The new lands are on the map and on the Progression board.\n- Projectiles hit more precisely when you walk.\n- Extra bank slots cost more: every next set costs twice as much as the one before."
  },
  {
    "version": "0.0.31",
    "date": "2026-12-26",
    "title": "Easy, normal and hard bounties",
    "text": "Bounties\n- The Captain in the barracks now has easy, normal and hard bounties. You choose how hard it may be.\n- Bounties can now be about 61 kinds of creatures from all over the world, instead of 6. There are easy ones for new players too.\n- For a hard bounty you get twice as many coins.\n- Some strong creatures are rare. You only have to defeat 5 of those, and the same one counts again when it comes back.\n- You cannot skip a bounty any more. Is it too hard? Then swap it for an easier one. An easy bounty cannot be swapped.\n- The Progression board has new goals: finish your first easy, normal and hard bounty.\n\nExperience\n- Defeating the same creature again and again now gives 10% less XP every time, instead of half the XP at once. After 10 times it gives nothing.\n- Leave it alone for 2 minutes and it gives full XP again."
  },
  {
    "version": "0.0.32",
    "date": "2026-12-26",
    "title": "A new Eldergrove",
    "text": "Eldergrove\n- The great forest looks completely new, with different woods in every part of it.\n- Walk through light birch woods near Driftmoor, dark pine woods by the mountains, and burnt woods on plains of ash by the Fire Lands.\n- Around the ancient tree stands a very old wood, with huge trees on soft moss. There are also wide fields of ferns.\n- The forest is more open than before. Roads, special places and creatures are where they were.\n- The world map shows the new woods in their own colors.\n\nCreatures\n- Weak creatures now come back sooner after you defeat them, the weakest after 5 seconds.\n- Strong creatures take longer to come back, up to a minute.\n- The Dragon still comes back quickly, so you can keep trying for its treasure."
  },
  {
    "version": "0.0.33",
    "date": "2026-12-26",
    "title": "The whole world looks new",
    "text": "The lands\n- After Eldergrove, all the other lands around Driftmoor look new too. Each has its own kinds of land, in big areas that flow into each other.\n- The Delta Marsh has reeds, swamp woods and pools full of duckweed. A new footbridge in the south helps you across the river.\n- The Great Plain goes from dry steppe in the north to tall grass and fields of flowers.\n- The Fire Lands and the Lava Lands have fields of cinders, yellow sulfur, black glass and columns of basalt.\n- Frostpeak has snowy pines, frozen waterfalls and open tundra between the snow and the green lands.\n- Stonecrown has mountain meadows, slopes of loose stones and cliffs in layers. The Rocky Shore has a wide moor and beaches of pebbles.\n- The world map shows all of this in new colors.\n\nAround Driftmoor\n- The lake outside the west gate is bigger. You can fish along the whole new pier.\n- Mountains now stand around the camp of the Frost Archers, so you do not walk in by accident.\n\nRoads\n- Roads have no more gaps or odd loose ends, and the roads at the town gates fit.\n- More trails now lead somewhere, such as to the mountain lake.\n\nCreatures\n- The Dragon has left the snow. Its new nest is somewhere much hotter."
  },
  {
    "version": "0.0.34",
    "date": "2026-12-27",
    "title": "Special places built anew",
    "text": "Special places\n- Almost every special place in the world looks new: villages, camps, ruins, caves, altars and many more.\n- Each place has its own objects now, such as huts, statues, skeletons, crystals and thrones.\n- Shipwrecks look like ships that really broke in two.\n- Some things move: the sails of the windmill turn, fires burn and hot springs steam.\n- Roads now fit the bridges and gates they lead to.\n\nGood to know\n- Most big objects now stop you, creatures and shots. Use them as cover in a fight.\n- Small things, such as flowers and bones, do not stop you.\n\nQuest: Forty Paces\n- The Grey Gull is a whole new shipwreck. Search her where she broke in two: her hold is open there."
  },
  {
    "version": "0.0.35",
    "date": "2026-12-28",
    "title": "Bosses to fight alone",
    "text": "New bosses\n- There are new bosses that you fight alone, each in its own arena.\n- The Tide Hermit (level 50) waits under the boat at the whale bones on the beach.\n- The Living Wire (level 90) comes to who dares to touch the iron rod near Thunder Peak.\n- Another one, level 100, is well hidden. Listen for the ticking.\n- Look at what a boss is weak to at the top of the screen, and change your element and combat style often.\n- You hardly heal by yourself in these fights, so bring health potions.\n\nBones\n- Creatures sometimes leave a bone. It goes to your own bone bank and takes no room in your inventory.\n- Take your bones to the Bone Pit in the quarry, and find out what you can do with them.\n\nAlso new\n- The elements have a new order, so keys 1 to 7 changed. Each element is now strong against the next one in the row.\n- Fishing bubbles no longer appear on top of the boats at the pier."
  },
  {
    "version": "0.0.36",
    "date": "2026-12-28",
    "title": "Fuse your armour at the forge",
    "text": "The forge\n- Bring spare armour to the anvil in the smithy of Driftmoor. There you fuse pieces of the same kind, such as boots with boots, into one stronger piece.\n- A fused piece can protect you against more than one element. Three elements in one piece works best.\n- Fusing is free and never fails, and you see the result before you do it.\n- You can wear, trade, store and sell what you made.\n\nArmour\n- Armour now works in points. More points always help, and there is no maximum.\n- The equipment window shows how well you are protected against each element.\n\nBosses\n- The Living Wire now sleeps while you lay your first web, so take your time. When the web is ready, hit the boss 10 times to wake it.\n- Close to every boss you fight alone stands a board. Tell us there what you think of that boss, and vote on what others wrote."
  },
  {
    "version": "0.0.37",
    "date": "2026-12-28",
    "title": "See what is in your fused armour",
    "text": "- The forge now shows how many pieces of each element are in your armour, and what they give. Choose one fused item to see what is in it.\n- Armour with more than three elements now needs more pieces before it protects you. Before, one piece of every element was enough to protect you against everything.\n- Did you already fuse four or more elements into one item? Then it may protect you less now. All pieces are still in it, and they count when you fuse it again.\n- When you point at fused armour, you now only see how well it protects you."
  },
  {
    "version": "0.0.38",
    "date": "2026-12-29",
    "title": "Special items from bosses, and a wiki",
    "text": "Bosses and talismans\n- With some luck, a boss now leaves a special item with a power of its own. The Dragon, for example, can leave a book that makes your fire and lava attacks burn.\n- There is now a talisman for every element. Each makes your attacks with that element stronger.\n- You now get talismans from the Captain in the barracks, when you finish a bounty. The harder the bounty, the better your chance. Bosses no longer leave them.\n\nWiki\n- How to play now has a wiki, in the place of the tab Detailed. It tells more: your first steps, the bank, the General Store, bosses to fight alone, friends and the menu.\n- The wiki shows the combat style of every creature, so you can pick yours before a fight.\n- Some mistakes are gone, such as the wrong way to the pier and the woodcutter.\n\nJobs\n- Cooking: the meat is no longer ready at the same moment every time, so keep an eye on it.\n- Woodcutting: the rings come at random moments, and a miss means you start the tree over. You get more XP and coins for each log.\n\nLeaderboard and progression\n- There are new rankings for the bosses you fight alone, and for easy, normal and hard bounties. The rankings for normal creatures are gone.\n- On the progression board a land is now done when you found all its special places. Choose a land to see which ones you still miss."
  },
  {
    "version": "0.0.39",
    "date": "2026-12-29",
    "title": "Choose your own adventure",
    "text": "- New players: after your first talk with the Wizard in Driftmoor, the progression board now opens by itself. It shows everything there is to do in the game, so you can pick what you want to do first.\n- The button of the progression board is now a medal.\n- The flower beds on the square of Driftmoor are gone, so there is more room to walk.\n- A vegetable garden in the starting zone no longer stands in the trees."
  },
  {
    "version": "0.0.40",
    "date": "2026-12-29",
    "title": "New music everywhere",
    "text": "Music\n- Every land now has its own music, on both maps: a sailor's song on the Rocky Shore, deep voices in the Lava Lands, sneaky goblin music in The Thornwood, and many more.\n\nPlaying\n- Press M to open and close the map. You can choose another key in the settings.\n- You now see a message every time you reach a goal of the progression board.\n- The Captain never gives you a bounty for the same creature twice in a row.\n- You can now walk around every rock in the quarry, so they are all easy to mine.\n\nNew players\n- The tutorial is shorter. It ends after your talk with the Wizard in Driftmoor, when the progression board opens. From there you choose what to do."
  },
  {
    "version": "0.0.41",
    "date": "2026-12-30",
    "title": "Seven new jobs to do together",
    "text": "Crew jobs\n- There are seven new jobs for two to four players, one for every element. You find their names on the map.\n- Go to the place with the right element active and press E to wait for others. When there are at least two of you, press E again to begin.\n- They are hard, and playing well pays: the better your crew works together, the faster it goes and the more XP you all get.\n- Mistakes slow your crew down, but you cannot die there. When you leave, you keep the XP you earned.\n\nThe jobs\n- The Long Net (water): catch the right fish with one net that you hold together.\n- Tusker (nature): lure a charging boar through dead trees, and save each other in time.\n- Two Waves (earth): split the rock with two blasts that meet exactly on the ore.\n- Two Hammers (lava): strike the notes in time. What the first smith hits, the next one has to play.\n- The Backburn (fire): burn a dry field as fast as you can, but not the huts.\n- The Whip (ice): swing each other around on a rope to saw blocks out of the ice.\n- Lantern Keepers (air): keep lanterns in the air while the wind keeps turning.\n\nThe world\n- There are two new places to find: The Firebreak in The Great Plain and The Black Pond in Frostpeak. They also count for the progression board.\n- You can now walk into the tunnel of the abandoned mine."
  },
  {
    "version": "0.0.42",
    "date": "2026-12-30",
    "title": "See how everybody fights",
    "text": "Fighting\n- Every player now holds a weapon that shows how they fight: a sword for melee, a bow for ranged and a staff for magic.\n- You see the element in the weapon too: in the glow of the sword, the tip of the arrow and the orb of the staff.\n- Players now look in the direction they shoot.\n\nProgression board\n- There are new goals for the solo bosses, for the jobs you do together and for the special items of bosses.\n- Some of the new goals ask for a crew that works really well together. Everybody in the crew gets them.\n\nWiki\n- The wiki now names all solo bosses, and tells which special item each boss can leave."
  },
  {
    "version": "0.0.43",
    "date": "2026-12-30",
    "title": "A cape for The Stopped Hour",
    "text": "- The Stopped Hour, the clock boss, now wears a cape in the color of its element: light blue for ice, dark blue for water.\n- When it changes its element, the new color runs over the cape and a ring in that color goes out from it. So you see at once which element works best against it."
  },
  {
    "version": "0.0.44",
    "date": "2026-12-30",
    "title": "The sea pushes back",
    "text": "The Tide Hermit\n- You can no longer walk into the sea in this fight. When the sea comes up, it pushes you up the beach.\n- You can only damage the house that the crab is wearing. Your attacks fly through the empty ones.\n\nThe game\n- Are you still in the game on another tab or device? Just log in: your character moves over, and the other one stops.\n- The chat now shows the time of every message."
  },
  {
    "version": "0.0.45",
    "date": "2026-12-31",
    "title": "An easier first boss",
    "text": "The Wizard you fight at the start of the game hits less hard, so new players have more time to learn how to dodge him."
  },
  {
    "version": "0.0.46",
    "date": "2026-12-31",
    "title": "Less loot from the same creature",
    "text": "- Every time you defeat the same creature again, you get less XP from it. Now the chance of loot gets smaller by just as much, down to nothing.\n- Leave it alone for 2 minutes, or defeat a creature that counts for your bounty, and you get everything again.\n- Bosses and most baby creatures always give full XP and loot."
  },
  {
    "version": "0.0.47",
    "date": "2026-12-31",
    "title": "Turn off the goal popups",
    "text": "- Do the \"Goal reached!\" popups get in your way? You can now turn them off, together with their sound. Open the settings and choose the new tab Game.\n- Your goals still count on the progression board."
  },
  {
    "version": "0.0.48",
    "date": "2027-01-02",
    "title": "Trees hang over the huts",
    "text": "- Trees now always hang over huts, piles of logs and other lower things, never the other way around. The world has more depth.\n- The trees of a forest also hang over what stands at its edge.\n- Some objects moved a little, because they stood on a roof or right through each other."
  }
];

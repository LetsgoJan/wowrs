# Game specification

## World and view
- Top-down camera, like agar.io.
- The camera always follows the player.
- The mouse wheel zooms the camera: up zooms in to at most 3 times, down zooms out again, never further than the
  normal view (1 time). About eight notches go all the way, and the view glides to the new zoom. A player starts at the
  normal view; the zoom stays the same between the big maps until the page is reloaded.
- On a small screen (a phone) the normal view is zoomed out, so far that the player sees at least 540 units both in width and
  height: a bit further than it can shoot. The zoom levels above and the 2 times inside a house count from there. On a
  touch screen two fingers zoom (see Controls).
- Inside a house (see Insides of houses) the camera zooms in 2 times: the world is drawn twice as big, so a player
  sees a part half as wide and half as high. The mouse wheel does nothing there; outside again the player has the zoom
  from before. However far the camera is zoomed in, the texts above the balls (names, what E does, speech, coins) and the
  interface keep their normal size.
- Every character is a ball. A player has a radius of 10; every NPC type has its own radius (see NPCs),
  small for small creatures and large for large ones. Two balls touch when the distance between their
  centers is at most the sum of their radii. Characters are drawn as what they are (see Player or NPC),
  about as big as their ball, but for the game rules they are balls.
- There are two big maps, Frelyord (8000 x 8000) and the starter town (see Starter town), and the insides of the
  smithy, the kitchen and the bank (see Insides of houses), each a small map of its own. Every ball
  is on one map; a player only sees the balls on its own map. A ball cannot cross the edge of its
  map: it stops against it. Players go from one big map to the other by teleporting at a Wizard (see
  Elemental spells), and into and out of those houses through their doors.
- Beyond the edge of the map the screen is black.
- The server runs at 20 ticks per second (50 ms per tick). After every tick it sends each player only
  what is near it: the balls and the work objects (fishing bubbles, stumps, ore rocks) on its screen and
  up to 300 units outside it (on every side), and the fire bullets that can fly into that. A dead player gets what is near the place where it died. The
  client tells how many units its screen shows in the normal view (1920 x 1080 until then, at most 5120 x 2880).
  To save data, a message has only what changed since the previous one to that player: a ball is sent whole
  when it comes near, after that only its values that changed, and nothing while it stays the same.
  A work object is sent when it comes near or changes. When nothing changed for a player at a tick, it gets no message at all. Places and speeds are sent to
  1/100 of a unit. Messages to the clients are compressed (permessage-deflate).
- The client moves the own ball in steps of 1/3 tick and sends the steps of a tick together in one
  message. A step that changes nothing (no keys held and standing still) is not sent: a player that
  stands still sends nothing.

## Map
- No passage on the town map is narrower than a ball (2 tiles): a ball can walk to every NPC, job and place.
- Every map is built from an image: Frelyord from docs/frelyord.png (800 x 800 pixels), the starter
  town from docs/town.png. Every pixel is one tile of 10 x 10 units. After changing an image, run
  `npm run generate:map -w @prymoris/shared`. The colors below hold for both maps. The image of Frelyord is not drawn
  by hand: a script (packages/shared/scripts/generateFrelyord.ts) draws it, always the same from the same seed
  (`npm run generate:frelyord -w @prymoris/shared` draws it and generates the map). The image of the town is made the same way:
  packages/shared/scripts/drawTown.cjs draws the land, starting from the map as it was before it grew (town-before.png), and
  townMarkers.cjs puts the special points and the creatures on it, and coastTerrain.cjs gives the coast its dunes, shingle, cliffs, heath, bog, mudflat, salt marsh and grain fields, and eldergroveTerrain.cjs lays out the woods and floors of Eldergrove, marshTerrain.cjs those of the Delta Marsh, plainTerrain.cjs those of the Great Plain, fireTerrain.cjs those of the Fire Lands and the Lava Lands, frostTerrain.cjs those of Frostpeak, stoneTerrain.cjs those of Stonecrown, rockyTerrain.cjs those of the Rocky Shore, and townLandTerrain.cjs the land, the roads and the lake around the town, and at last mendRoads.cjs mends the roads (`npm run generate:town -w @prymoris/shared`). It also draws
  docs/sketches/map-update.svg: the map with a number and a name for every place.
- Pixel colors:

  | Color | Meaning | Walkable |
  |---|---|---|
  | #0072ff | water | no |
  | #745e24 | ground | yes |
  | #484746 | stone | yes |
  | #000000 | rock | no |
  | #093916 | dark grass | yes |
  | #14e70f | light grass | yes |
  | #21a81e | grass | yes |
  | #4e4a07 | forest | no |
  | #3b0511 | hot floor | yes |
  | #840823 | super hot floor | yes (hurts, see Hazards) |
  | #1f090e | inactive volcano | no |
  | #843c26 | active volcano | no |
  | #f17611 | lava | no |
  | #818181 | snowy mountain | no |
  | #ffffff | snow | yes (slows players, see Hazards) |
  | #e0e0e0 | snowy ground | yes |
  | #fffb00 | sand | yes |
  | #d9b85c | dune | yes |
  | #a39c92 | shingle | yes |
  | #f4f0e4 | chalk cliff | no |
  | #96628f | heath | yes |
  | #3a2d22 | bog | yes (slows players, see Hazards) |
  | #85745e | mudflat | yes (slows players, see Hazards) |
  | #8b8f5a | salt marsh | yes |
  | #e2ba50 | grain field | yes |
  | #7d7a3a | birch wood | no |
  | #1c4a3f | pine wood | no |
  | #2d3b12 | ancient wood | no |
  | #1a1614 | charred wood | no |
  | #6b7430 | moss | yes |
  | #2f7d52 | field of ferns | yes |
  | #8e8882 | ash ground | yes |
  | #35483f | swamp wood | no |
  | #a3a03c | reed bed | yes |
  | #7ea24a | duckweed water | yes |
  | #5e6a2a | thorn scrub | no |
  | #b3a14e | tall grass | yes |
  | #c9ac74 | dry steppe | yes |
  | #8fb04a | flower meadow | yes |
  | #6f6d75 | basalt columns | no |
  | #574b47 | cinder field | yes |
  | #c4b13c | sulfur ground | yes |
  | #2b2b36 | lava crust | yes |
  | #4b3f78 | obsidian field | yes |
  | #9c8466 | tundra | yes |
  | #5b8a80 | snowy pine wood | no |
  | #5a9fc4 | icefall | no |
  | #b8a68e | scree slope | yes |
  | #86a860 | mountain meadow | yes |
  | #7a5c48 | layered rock | no |
  | #5f5d62 | masonry | no |
  | #8a867c | flagstones | yes |
  | #5c4028 | ploughed field | yes |
  | #4cc8b5 | shallow water | yes |
  | #d900ff | nature altar | yes |
  | #991fb1 | air altar | yes |
  | #bb2cb6 | lava altar | yes |
  | #bd5dbe | fire altar | yes |
  | #d063d4 | ice altar | yes |
  | #bc18e5 | water altar | yes |
  | #9513d9 | earth altar | yes |
  | #564714 | Goblin spawn | yes |
  | #bff4b3 | Frog spawn | yes |
  | #acd4a2 | Ent spawn | yes |
  | #bca3c1 | Crow spawn | yes |
  | #982d92 | Wolf spawn | yes |
  | #5f2f69 | Gollum spawn | yes |
  | #921893 | Lava Gollum spawn | yes |
  | #b880ce | Baby Giant spawn | yes |
  | #4c0c63 | Giant spawn | yes |
  | #c8e6f0 | Snow Fox spawn | yes |
  | #9ec9ff | Frost Wraith spawn | yes |
  | #6a8fa8 | Yeti spawn | yes |
  | #5c4a3d | Mammoth spawn | yes |
  | #ac2bb8 | Crab spawn | yes |
  | #a318b0 | Turtle spawn | yes |
  | #af38cc | Water Spirit spawn | yes |
  | #a91ecc | Sea Lion spawn | yes |
  | #b012d7 | Shark spawn | yes |
  | #8a1dc2 | Mosquito spawn | yes |
  | #9e43cc | Leech spawn | yes |
  | #a325e4 | Swamp Toad spawn | yes |
  | #b348eb | Bog Troll spawn | yes |
  | #7e14b4 | Hydra spawn | yes |
  | #f1e311 | fire spitter (see Hazards) | as the terrain around it (an active volcano) |
  | #e879d6 | player spawn | yes |
  | #6a1b9a | wizard spawn (see Elemental spells) | yes (the Wizard stands on it) |
  | #d65fc4 | newcomer spawn (see The starting zone) | yes |
  | #7b2fb0 | newcomer wizard spawn (see The starting zone) | yes (the Wizard of the starting zone stands on it) |
  | #a0522d | house | no |
  | #5d3a1a | wooden wall | no |
  | #c19a6b | pier | yes |
  | #6b4226 | ship | no |
  | #7b3f00 | door (closed) | no |
  | #a5f2f3 | frozen lake | yes |
  | #2e7d32 | choppable tree (see Jobs) | no (a round tree stands on it) |
  | #8c6239 | ore rock (see Jobs) | no (a round rock lies on it) |
  | #66d9ff | ice spot (see Jobs) | yes |
  | #ff5a00 | furnace (see Jobs) | no |
  | #ff9a3c | fireplace (see Jobs) | no |
  | #b87333 | brewing kettle (see Jobs) | no |
  | #c8a165 | fish basket (see Jobs) | no |
  | #8b5a2b | woodpile (see Jobs) | no |
  | #707070 | ore cart (see Jobs) | no |
  | #9c7a54 | ore crate (see Jobs) | no |
  | #556b7d | bar rack (see Jobs) | no |
  | #a0413c | meat barrel (see Jobs) | no |
  | #d2b48c | serving table (see Jobs) | no |
  | #b0e0ff | ice sled (see Jobs) | no |
  | #e6c98a | malt sacks (see Jobs) | no |
  | #7a4b2a | ale cart (see Jobs) | no |
  | #f5a3c7 | Fisher spawn (see Jobs) | yes (the job NPC stands on it) |
  | #f7b2d0 | Woodcutter spawn (see Jobs) | yes (the job NPC stands on it) |
  | #e89ac0 | Miner spawn (see Jobs) | yes (the job NPC stands on it) |
  | #f0a0b8 | Smith spawn (see Jobs) | yes (the job NPC stands on it) |
  | #fbc0d8 | Cook spawn (see Jobs) | yes (the job NPC stands on it) |
  | #e6a8d8 | Ice Sawyer spawn (see Jobs) | yes (the job NPC stands on it) |
  | #f2b8c8 | Brewer spawn (see Jobs) | yes (the job NPC stands on it) |
  | #66561a | Baby Goblin spawn (see NPCs) | yes |
  | #c9b3cd | Baby Crow spawn | yes |
  | #d6eef6 | Baby Snow Fox spawn | yes |
  | #b83fc4 | Baby Crab spawn | yes |
  | #9a32cf | Baby Mosquito spawn | yes |
  | #1e5b2a | ancient tree (see Eldergrove); it is a ball of the server, not terrain | yes |
  | #cdb89a | Mountain Goat spawn | yes |
  | #a04a7d | Harpy spawn | yes |
  | #8fa3c4 | Snow Leopard spawn | yes |
  | #5a4fd0 | Storm Spirit spawn | yes |
  | #3f7052 | Mountain Troll spawn | yes |
  | #93877a | Stone Golem spawn | yes |
  | #c1121f | Dragon spawn | yes |
  | #ff7043 | Fire Imp spawn (see NPCs) | yes |
  | #ff3d00 | Fire Elemental spawn | yes |
  | #bf360c | Magma Golem spawn | yes |
  | #33691e | Elder Ent spawn | yes |
  | #9e9e9e | Granite Golem spawn | yes |
  | #8f6910 | high lamp (see Quests) | no (the lamp) |
  | #c49832 | low lamp (see Quests) | yes |
  | #104081 | Salamander spawn | yes |
  | #3587b6 | Lava Serpent spawn | yes |
  | #5aceeb | Cave Bear spawn | yes |
  | #7f61a8 | Dire Boar spawn | yes |
  | #a4a8dd | Frost Archer spawn | yes |
  | #c9ef9a | Marsh Crocodile spawn | yes |
  | #2682cf | Griffin spawn | yes |
  | #4bc98c | Hellhound spawn | yes |
  | #705cc1 | Obsidian Knight spawn | yes |
  | #95a3f6 | Basilisk spawn | yes |
  | #baeab3 | Giant Spider spawn | yes |
  | #177de8 | Ice Golem spawn | yes |
  | #3cc4a5 | Siren spawn | yes |
  | #6157da | Djinn spawn | yes |
  | #869e97 | Phoenix spawn | yes |
  | #abe5cc | Ember Wyrm spawn | yes |
  | #d07889 | Burrower spawn | yes |
  | #2dbfbe | Forest Guardian spawn | yes |
  | #5252f3 | Sabertooth spawn | yes |
  | #7799b0 | Sea Serpent spawn | yes |
  | #9ce0e5 | Thunderbird spawn | yes |
  | #c173a2 | Inferno Titan spawn | yes |
  | #1ebad7 | Volcano Colossus spawn | yes |
  | #434d94 | Mountain King spawn | yes |
  | #6894c9 | Wyvern spawn | yes |
  | #8ddb86 | Frost Giant spawn | yes |
  | #b26ebb | Kraken spawn | yes |
  | #d7b5f0 | Tempest Lord spawn | yes |

- No terrain is drawn in its legend color: every terrain has its own texture, described below. The grass is drawn in calmer greens
  (dark grass #2e5a2b, grass #4c8b3a, light grass #8cc152) with a texture of small color
  variations and scattered tufts of grass. Where two grass types meet, a thin dark line marks the border
  (NPCs cannot cross it). The forest is drawn as a dark green floor (#1f2e1a), almost completely covered by round
  tree crowns seen from above, lit from the upper left and casting a shadow to the lower right.
  Along the edge of the forest extra trees stand, and crowns hang over the terrain around the
  forest, so the edge looks natural instead of following the tiles. This is only
  visual, the forest tiles themselves are what blocks. The rock is drawn light grey (#8a8580)
  with soft blotches, as a raised mass: it rises from its edge inwards, with gentle bumps on top,
  lit from the upper left. It has cracks and loose boulders, and casts a shadow to the lower
  right. Boulders along its edge stick out over the terrain next to it, so that edge does not
  follow the tiles either; again only the rock tiles themselves block. The stone ground is drawn as a
  pavement of irregular flat stones (#5b5852, each stone its own shade) with dark joints and
  bevelled edges lit from the upper left; it is walkable, so it stays flat. The water is light blue
  (#3fa7d6) at the shore and turns deep blue (#0e4f99) gradually, over about 30 tiles from the shore, with soft ripples and a
  line of foam along the shore, which follows the diagonal edges described below; this is only
  visual, the water tiles themselves are what blocks. Apart from blocking, terrain has
  no effect, except the super hot floor, snow, bog and mudflat (see Hazards).
- Balls cannot move through water, rock, chalk cliffs, forest and the other woods (birch, pine, snowy pine, ancient, charred and swamp wood), thorn scrub, basalt columns, icefalls, layered rock, walls of masonry, the volcanoes (inactive and active), lava or snowy mountains (see Collisions).
- The ground is drawn earthy brown (#7a6236) with soft patches, a fine grain and small light and
  dark pebbles. The hot floor is dark charred rock (#2e2220) with a network of thin, dimly glowing
  dark red cracks. The super hot floor is warmer rock (#3d1d15) with a network of wide, bright
  orange glowing cracks with a soft glow around them, and scattered glowing embers, so it is
  clearly more dangerous than the hot floor. Lava is flowing molten rock, from deep orange-red to
  orange-yellow, with bright pale yellow veins and floating dark crust plates with a glowing rim;
  it seems to flow towards the lower right. These four are drawn flat.
- The volcanoes are drawn like the rock, as raised masses lit from the upper left (rising over 5
  tiles from their edge, with ridges of several sizes), with a shadow to the lower right and
  boulders along their edge that stick out over the terrain next to them; only the volcano tiles
  themselves block. The inactive volcano is dark basalt (#3a302b) with grey ash on its highest
  parts. The active volcano is red-brown rock (#4a2620) with glowing orange lava veins running
  through some parts of it.
- The snowy biome is not drawn in its legend colors either. Snow is drawn almost white (#eef2f7)
  with soft drifts lit from the upper left, slightly blue in their hollows, faint diagonal wind
  ripples and scattered glittering crystals. Snowy ground is drawn as trodden grey-white snow
  (#d3d8dd) with patches of bare brown earth and small pebbles. Both are walkable, so they stay
  flat. The snowy mountain is drawn like the rock, as a raised mass
  lit from the upper left, but higher (rising over 6 tiles from its edge) and with ridges and
  valleys of several sizes: grey-blue stone (#6f747d) at its foot, in the valleys and on steep
  slopes, and snow (#e4e9f0) on the high, gentle parts. It casts a shadow to the lower right, and
  stone boulders along its edge stick out over the terrain next to it; only the mountain tiles
  themselves block.
- Sand and shallow water are not drawn in their legend colors either. Sand is warm sand (#e2cd92)
  with a fine grain, soft wavy wind ripples and a few shells and pebbles; up to about 16 units
  from water (deep or shallow) it turns darker, as wet sand (#ad9058), with a wavering edge.
  Shallow water is clear turquoise water (#4fc6bf) over a sandy bottom that shows through more in
  some places than in others, with a network of thin, bright, wavering light lines (caustics).
  Both are walkable, so they stay flat.
- Dunes are pale sand (#dcc88f) in soft hills, lit from the upper left, with patches of marram grass. Shingle is a beach of small
  round pebbles in greys and browns, darker (wet) close to the water. Both are walkable, so they stay flat, and have no effect.
  A chalk cliff is a white wall (#ece8dc) that drops from the land to the beach: a thin edge of grass at the top, layers that run along it,
  grey cracks that run down, white boulders at its foot (which stick out over the beach) and a shadow to the lower right.
- Heath is dark soil under low, soft cushions of heather in muted purple, grey-green and brown. Bog is dark peat with green and brown-red moss, black pools and white cotton
  grass, so it is clear that it is wet. Both are walkable. The cushions have a faint shadow only, so they do not look like something that blocks.
- A mudflat is brown mud with a wet shine and gullies. A salt marsh has low plants in grey-green, yellow-green and brown, a little sea lavender,
  and winding creeks. A grain field has rows of ripe grain, with stubble where it is cut. All are walkable and drawn flat, also the gullies and creeks.
- The woods of Eldergrove block like the forest, and are drawn the same way: a floor, almost covered by trees that hang a little over the edge. Birch wood has light,
  yellow-green crowns with white trunks that stick out below them. Pine wood has dark blue-green, star-shaped crowns on brown needles. Ancient wood has
  crowns of two to three times the ordinary size, with thick roots and bits of moss, and young trees between them. Charred wood has bare black trees on dark ash; here and there a trunk still glows.
- Moss is soft green cushions with bare earth here and there. A field of ferns is covered with ferns. Ash ground is grey ash with burnt branches and young
  green shoots. All are walkable, drawn flat and have no effect.
- Swamp wood blocks like the other woods: grey-green crowns with strands of hanging moss, and roots that stand in dark water. A reed bed is wet ground full of
  reeds, with a cattail here and there. Duckweed water is still, dark water, mostly covered by green duckweed, with lily pads where it is open.
  Reeds and duckweed water are walkable and have no effect.
- Thorn scrub blocks: dense, low bushes in grey-green and yellow with thorny branches and a few pale blossoms. Tall grass is straw-colored and bends in waves, as in
  the wind. Dry steppe is cracked earth, partly under dry grass. A flower meadow is grass with small poppies, buttercups, daisies and lavender, each in its own part.
  Tall grass, steppe and flower meadows are walkable and have no effect.
- Basalt columns block: grey six-sided pillars of different heights, seen a little from the front, higher further from the edge. They hang a little over what
  is behind them. A cinder field is dark cinders in soft ripples, with red bits and lumps of lava on it. Sulfur ground is grey clay with yellow sulfur around dark vents,
  some with a plume of steam. Lava crust is cooled lava in dark ropes, broken into slabs that here and there still glow in between: less than the super hot floor. An obsidian
  field is plates of black glass that catch the light, with splinters. These four are walkable and have no effect, also the glow of the crust.
- Tundra is low moss and heather in dull green and red-brown, with patches of old snow, small stones and berries. It is walkable and has no effect: the old snow slows nobody.
  Snowy pine wood is pine wood with snow on its branches. An icefall is a wall of broken glacier ice: pale blue blocks with deep blue cracks, partly under snow, that throws a shadow. Both block.
- A scree slope is loose, sharp stones of two sizes, lighter than the floor of stone. A mountain meadow is short, pale grass with bare stone, small stones and small flowers.
  Both are walkable and have no effect. Layered rock is brown rock in steps, with a flat, cracked top; it blocks and throws a shadow.
- The edges between terrains do not follow the square tiles: tiles are connected diagonally
  where possible. A corner of a tile is cut off when the two tiles beside that corner (e.g. the
  one above and the one to the right) have the same other terrain and the tile diagonally across
  that corner does not have the tile's own terrain. The triangle from the middle of the one side
  to the middle of the other then shows the terrain of those two neighbours. So a staircase of
  tiles becomes one straight diagonal line, and a single tile becomes a diamond. A checkerboard
  (two terrains that only touch diagonally) and the edge of the map are left square. Everything
  drawn along an edge follows this shape: the shore and its foam, the border lines between grass
  types, the tufts of grass and the shadows of the rock, the volcanoes and the snowy mountains.
  The game rules use the same shape: what blocks a ball, the borders of NPCs, and the floor under the center of a
  ball (super hot floor, snow, the frozen lake of ice sawing, the floor of an NPC). Filled corners are only in
  inner corners, where a ball does not fit anyway, so no passage gets narrower than in the tiles.
- Spawns, altars and fire spitters are special tiles (markers). They look like (and are) the most common terrain
  of the 8 tiles around them.
- Altars do nothing yet. An altar is a round stone of radius 18 on the center of its tile: players
  and NPCs cannot move through it (they slide around it, like around a ball). It is drawn as a big
  round grey stone seen from above (lit from the upper left, with a shadow to the lower right), with the symbol
  of its element in the middle: fire a flame, lava a glowing pool of molten rock, earth a mountain,
  nature a leaf, ice a snowflake, water a drop, air three white rising plumes.
- Every map built from an image has exactly one player spawn and exactly one wizard spawn; the map of the town also has
  one newcomer spawn and one newcomer wizard spawn (see The starting zone). The inside of a house
  (see Insides of houses) has a player spawn and no Wizard.
- Houses, doors, the wooden wall, the pier and ships (used in the starter town) are drawn flat, seen
  from above. Every house (a group of connected house tiles) gets its own roof, chosen from the
  position of the house so it is the same for everyone:
  - Shape: a hip roof (every edge slopes up, with hips at outer corners and valleys at inner
    corners) or a gable roof (every rectangular part has a ridge along its long side; parts of an L
    or T cross each other). There are no flat roofs (it is a medieval world).
    The faces of a pitched roof are lit from the upper left; ridges and hips have a cap, valleys
    are dark, and a dark eaves line runs along the outside of the house.
  - Material: red clay tiles, grey-blue slate, wooden shingles or straw thatch,
    each in a few shades, laid in rows along the slope (shingles with dark joints, every other row
    shifted; thatch as straws in thick layers).
  - Details: 1 or 2 brick or stone chimneys with a dark flue, sometimes a round turret with a cone
    roof and a golden finial in a corner, dormers (small gable roofs on a slope), small skylights
    with a cross frame and patches of moss. Details cast a short shadow to the lower right.
  - A door is part of its house: over the door tiles an entrance roof (a small gable roof in the
    material of the house, its ridge pointing away from the house) sticks out of the roof of the
    house. At the front of the door tiles the door itself shows from above: wooden planks in a dark
    frame with a brass knob, and a grey stone step in front of it.

  The wooden wall is drawn as a row of dark brown (#5d3a1a) round posts, the pier as light brown
  planks (#c19a6b) with thin dark seams across, and a ship tile as brown wood (#6b4226) with a
  lighter deck. Masonry is the top of a wall of cut blocks, with a lit edge and a shadow; snow lies on it in the snow, and soot in the ash.
  Flagstones are a floor of cut stone, and a ploughed field has furrows with sprouts.

### Decoration
- Both big maps have some simple decoration, only to look at: it blocks nothing, does nothing and cannot be used. It is
  derived from the position (packages/client/src/decorations.ts), so it is the same for everyone.
- Low decoration lies where one can walk; characters walk over it. It is about as big as a player at most, in muted
  colors and without outlines, so it does not look like a character or an obstacle:

  | Terrain | Decoration |
  |---|---|
  | grass, light grass | flowers (white, yellow or blue), low shrubs, stones |
  | dark grass | ferns, mushrooms, mossy stones |
  | ground | pebbles, dry grass |
  | sand | beach grass, starfish, driftwood, pebbles |
  | dune | low shrubs, driftwood, stones |
  | shingle | driftwood, starfish |
  | heath | stones, mossy stones |
  | mudflat | driftwood, starfish, pebbles |
  | moss | mushrooms, mossy stones |
  | ash ground | stones |
  | dry steppe | stones, low shrubs |
  | shallow water | seaweed; lily pads within 6 tiles of dark grass |
  | snow, snowy ground | snowy stones, snowy shrubs (half of them with red berries) |
  | stone | moss, stones |
  | hot floor, super hot floor, cinder field | basalt shards |

- Trees only stand where nobody can walk, at least 2 tiles from the edge, mostly in groups: pines on rock, snowy pines on
  snowy mountains and dead trees on inactive volcanoes. They look different from the choppable trees (see Jobs).
- At most one decoration per 4 x 4 tiles. It stays off the edges between terrains, 3 tiles from forest and the other woods, rock, chalk cliffs, mountains and
  volcanoes (whose crowns and boulders hang over their edge), and away from spawns, altars, work places and everything else
  that stands on the map.

## Starter town
- The starter town is called Driftmoor. It is a settlement on the coast, on its own map (docs/town.png, 1960 x 1250 tiles). The
  town lies right of the middle of the map (about tile (1449, 613)), with the forest lake and Eldergrove west and south of it, the Driftmoor Coast east
  and south-east, and the mountains of Stonecrown and Frostpeak around it in the north (see Zones).
  The town itself is not rectangular: a wooden wall (2 tiles thick) follows an irregular, rounded
  outline of about 170 tiles across, with a bend outward around the arena in the north-west. Inside are about 16 big houses (roughly 12 to 30 tiles per
  side), in many shapes (rectangles, L, T, U, H and Z shapes, a house with an annex, houses with cut-off
  corners and a house around a courtyard), with free space around every house.
- Streets: two long streets (about 7 tiles wide) cross the whole town, west-east and north-south, and
  a ring road runs around the square. Inside the wall they are almost straight and the ring is almost
  round, never perfectly so; outside the town roads wind. Each end of the two long streets is a gate
  in the wall (4 gates), an opening with a square tower of posts (5 x 5 tiles) on both sides.
  - Players walk through a gate; NPCs (also the sea monsters) and all projectiles (of players and of NPCs) do not.
    A gate is its own terrain in the opening between the two towers, drawn as a threshold of heavy planks, with its two
    doors swung outward flat against the towers and a faint glimmer across the opening.
  - A player in the town (inside the wall, or on a gate) never hurts an NPC outside it: not with a swing, and not with a
    projectile (also not one shot from outside before it came in). The NPC still fights back. Outside the town players
    fight as usual.
  Outside the gates the streets go on: west to the fishing pier and over the one bridge there, along the north bank to the middle of the map and the mountain pass;
  north between the quarry and the frozen lake into the mountains; south into Eldergrove and to the starting zone; east past the woodcutter to the coast road.
  A trail from the mountains comes down along the forest lake to the west road, and a road around the south-west of the wall links the bridge with the south road.
  From the south road a trail goes west to Goblin Village, and further south a road to the Treehouses.
- Every house has a closed door (3 tiles wide, against the house, on the side nearest to a street),
  with a narrow path (3 tiles wide) from the door to the nearest street. The doors of the smithy, the kitchen, the bank, the General Store and the barracks lead inside (see Insides of houses); the others do nothing yet:
  they cannot be opened and block like the house.
- Just outside the west gate a long wooden pier, with a deck across its end, goes far into the forest lake: the fishing spot.
- The land around the town, outside the wall (laid out by townLandTerrain.cjs, in big areas; the land of the zones around it comes in, so that no border of a zone shows):
  - the Town Green: grass of very different widths around the wall, with flower meadows, most of them in the south-east;
  - the Town Wood in the east and the Lake Wood by the lake: forest, with some pines;
  - the Quarry Crags: mountain, layered rock and scree slopes around the quarry;
  - the North Meadow: a mountain meadow with pines between the wall and the frozen lake;
  - the Lake Fell: a rim of snow and then tundra around the frozen lake;
  - the Archers' Wall: snowy mountains and snowy pines all around the camp of the Frost Archers, so that new players do not walk in. There is one way in, in the
    north-east, away from the town. The archers do not see who walks past outside their wall.
- East of the town and a little to the south a big clearing (about 130 x 140 tiles) with the woodcutter's
  hut (a small house with a door) in the middle and 60 choppable trees around it; the east
  street passes north of it on its way to the coast.
- North of the town the north street goes up into the mountains, with a place on both sides: on the left the quarry, a large stone
  clearing with 24 ore rocks; on the right the frozen lake (4 ice spots on it), at the end of a branch of the snowy mountains of Frostpeak.
- Landmarks, only to look at and to find the way, drawn from above with simple shapes:
  - a fountain (radius 45) in the middle of the square: a wide stone basin with a smaller basin on a pillar in the middle.
    Drops of water spout from it and fall into the basin, where they make rings that spread and fade (only visual,
    drawn every frame);
  - the market: 12 market stalls on the grass around the square, three between every two streets, facing the square,
    with striped awnings in 6 looks, each with its goods (fruit, fish on ice, rolls of cloth, pots, bread and cheese,
    flowers); neighbours never look the same. There is room for a ball between them;
  - a well on the grass in the north-west of the town, with a path of ground (3 tiles wide) to the north street;
  - a lighthouse (radius 50) on the headland in the far east, whose light turns around;
  - a campfire with logs to sit on by the woodcutter's hut;
  - a signpost just outside the north, south and west gates, beside the road, that points out along it, with where it
    goes above it: "Stonecrown" (north), "Driftmoor Coast" (south) and "Eldergrove" (west). They block like work objects, except the campfire, and leave room for a ball around them.
- One house on the east side of the square is the bank (see Bank): "Bank" above its door, and the Banker
  inside (see Insides of houses). Its door is on its west side, 2 tiles south of the north-west corner.
- The L-shaped house west of the square, next to the kitchen (from tile (1372, 631)), is the General Store (see General
  Store): "General Store" above its door, and the Shopkeeper inside (see Insides of houses). Its door is on the north side
  of its north wing.
- The big L-shaped house in the north-west of the town (from tile (1378, 549)) is the barracks (see Barracks): "Barracks"
  above its door on the south side, and the Captain inside (see Insides of houses). A back door in its north wall leads to
  the arena (see Arena), a hexagon of sand with its own wall, inside the wall of the town.
- Three houses of the town have a job: the smithy (furnace), the kitchen (fireplace) and the
  brewery (brewing kettle). The furnace of the smithy and the fireplace of the kitchen stand inside them (see Insides of
  houses); the door of the kitchen is in the middle of its east side; the big brewing kettle stands free in the yard just south of the brewery, so a ball
  can walk all around it.
- The frozen lake is pale blue ice with darker patches of clear ice, white frosty streaks and thin
  wandering cracks.
- The work objects of the jobs stand in the center of their marker tile and are drawn from above:
  a choppable tree as a broad oak crown (radius 14 for the game rules), an ore rock as a grey
  boulder with copper specks (radius 16), an ice spot as a small saw on a darker round mark (radius
  8, walkable), the furnace as a square stone block with a glowing open top (radius 12), the
  fireplace as a ring of stones around a fire with a grate (radius 12) and the brewing kettle as a
  copper kettle with brew, foam and a paddle (radius 40). All but the ice spots block movement like
  altars. The places are named on the map in white italic text: "Smithy" and "Kitchen" above their door, "Brewery"
  above its work spot, "Woodcutter", "Quarry" and "Frozen lake" in the middle of their
  work objects.
- In the middle of the town is a roughly round stone square with the fountain in the middle and, south of it, the
  player spawn and a Wizard (4 tiles above the player spawn, as in Frelyord).
- Every job has a job NPC with its deposit object next to it, and the cooking, smelting and
  brewing jobs also a supply object (see Jobs): the fisher and the fish basket on the beach just
  north of the pier; the woodcutter and the woodpile east of the woodcutter's hut; the miner and
  the ore cart at the entrance of the quarry; the smith, the bar rack and the ore crate inside the smithy; the cook, the serving table and the meat barrel inside the kitchen; the ice sawyer and the ice sled on the snowy ground south of the
  frozen lake; the brewer and the ale cart east of the brewing kettle, the malt sacks west of it.
- North-west of the player spawn on the square stands the dev board (see Dev board), a wooden board with notes
  (radius 20) that blocks movement like an altar and is named on the map. Across the fountain from it, north-east of the
  player spawn, stands the news board (see News board) in the same way: a dark wooden board with a little roof and
  two white sheets of paper, named "News board" on the map.
- Inside the wall the town is safe: there are no hostile NPCs there (only its Wizard and the job
  NPCs). Around the town live a few low level baby NPCs (17 in all, without those of the Driftmoor Coast; see NPCs), each on terrain that suits it and
  away from the town, the streets and the jobs (at least 12 tiles from the streets, the wall
  and the frozen lake, and at least 22 tiles from every work spot, job object and job NPC):
  - 4 Baby Goblins on the grass north of the town, between the wall and the forest;
  - 4 Baby Crows on the grass south of the town;
  - 3 Baby Mosquitoes on the grass by the shore, south-east of the town;
  - 4 Baby Crabs on the beach: three north of the pier, one south of it;
  - 2 Baby Snow Foxes on the snowy ground of the valley, west and east of the frozen lake.
  The wall and its gates keep them out of the town (see Starter town).

### Insides of houses
- The smithy, the kitchen, the bank, the General Store and the barracks have an inside: each a small map of its own with exactly the
  shape of the house on the map of the town (the smithy an H: two wings joined by a hall; the kitchen a rectangle; the
  bank, the General Store and the barracks an L). It is
  made from the house tiles of the town map, so it always has the shape of the house: the edge of the house is a wall,
  the rest wooden floorboards. Beyond the walls the screen is black.
- The door is in the same place inside as outside, never in a corner of the house. E near the door (within 30 units
  of its edge, like a job object) goes through it: from the town into the house ("Press E to enter"), and from the
  house back into the town ("Press E to leave"). The player comes out 2 tiles from the door on the other side, facing
  away from it, and stands still. Everything else of the player (health, a job in progress stops, ...) is as when
  teleporting.
- Every inside has furniture and decoration on natural places, drawn from above with simple shapes. Furniture blocks
  like a wall (its tiles, see Furniture tiles below); flat things (a carpet, things on or hanging from a wall or over a
  table) do not block. There is always a path of at least 2 tiles wide to the door, the job objects and the people.
  Positions are tiles of the inside, (0, 0) its top left (the corner wall tile).
- The smithy: the west wing is the forge, the east wing the shop.
  - The furnace (2, 6) against the west wall, with the bellows (1, 8) south of it, the ore crate (2, 2) north of it and
    a coal heap (4-5, 1) against the north wall; the anvil (7, 5) where the hall begins; a quench trough
    of water (5, 10-11) against the east wall of the wing, next to the door. At the anvil armour is fused (see Forge).
  - In the hall, tools hanging on its north wall (9-14, 5; flat).
  - In the east wing the smith (20, 3) and the bar rack (20, 11), a workbench with hammers and tongs against the east
    wall (22, 5-8), a grindstone (22, 1) and a barrel of finished swords (22, 12).
  - The smelting job works there as everywhere.
- The kitchen:
  - The fireplace is a big hearth in the middle of the west wall (1, 6), facing the door, with the cook (3, 3) beside it.
  - A long work table in the middle (6-9, 5-7) with bread, a knife and vegetables, and herbs and sausages hanging
    above it (7-8, 4; flat).
  - The pantry corner (north-east): the meat barrel (13, 2) and flour sacks (11-12, 1).
  - The serving table by the door (12, 10), a water barrel (1-2, 10-11) and a shelf with pots on the south wall (3-8, 11; flat).
  - The cooking job works there as everywhere.
- The bank:
  - A counter from wall to wall across the hall (1-15, 8-9), with a closed flap at its east end; the Banker (7, 11)
    stands behind it, facing the door. Players stay in front of it: talking and the bank window work across the counter.
  - In front of the counter a red carpet from the door (1-7, 2-4; flat), a bench for waiting (9-13, 1-2) and two big
    potted plants (14-15, 1-2) and (1-2, 6-7).
  - Behind the counter a desk with a ledger and scales (2-4, 12-13) and a strongbox (13-14, 13-14).
  - The east wing is the vault, behind iron bars (16, 6-13): it can be seen but not entered. In it two treasure chests
    (18-19, 7-8) and (18-19, 11-12), and two stacks of gold bars (22-24, 7-8) and (22-24, 11-12).
- The General Store (30 x 24 tiles): the north wing (1-16, 1-12) is the shop floor, the south wing (1-28, 13-22) the counter.
  - From the door (6-8, 0) a red carpet (6-8, 1-12; flat) runs to the south wing.
  - Three armour stands against the west wall (1-2, 2-3), (1-2, 6-7) and (1-2, 10-11), a display table with armour of
    every element (11-14, 5-7), a shelf with goods on the north wall (10-15, 1; flat) and crates (15-16, 10-11).
  - In the south wing a potted plant (1-2, 13-14), crates (1-2, 21-22) and sacks (4-5, 22).
  - A counter from the east wall (13-28, 16-17), with a side piece down to the south wall (13, 18-22); the Shopkeeper
    (20, 19) stands behind it. Players stay in front of it: talking and selling work across the counter.
  - Behind the counter crates (15-16, 19-20), a strongbox (26-27, 19-20) and a shelf with goods on the south wall
    (15-27, 22; flat).
- The barracks (26 x 28 tiles): the south wing (1-11, 15-26) is the guardroom, with the front door in its south wall; the
  north wing (1-24, 1-14) has the Captain's corner in the west and the dormitory in the east.
  - The guardroom: a long mess table with benches (6-9, 18-21), a rack with swords, spears and axes on the west wall (1, 16-21; flat),
    crates (10-11, 15-16) and round shields on the south wall (5-10, 26; flat).
  - The Captain (5, 2) stands behind a desk (4-7, 4-5), under a map of the land on the north wall (3-8, 1; flat).
  - The dormitory: seven beds, three against the north wall (16-17, 19-20 and 22-23, 1-3) and four against the south
    wall (13-14, 16-17, 19-20 and 22-23, 12-14), with two straw dummies between them (16-17, 7-8) and (20-21, 7-8). The
    dummies are only decoration.
  - The arena board (9-11, 1; flat) hangs on the north wall, left of the back door, with "Arena settings" above it (see Arena).
  - The back door (12-14, 0), in the middle of the north wall, leads to the arena ("Press E to enter the arena"); from the arena
    it leads back in ("Press E to leave the arena"). It works like the other doors, except right after a hit and
    for duels and ranked matches (see Arena).
- An inside is a map like the others: players inside see each other, and a player that leaves the game inside comes
  back inside. Recalling, dying and the Driftmoor Shell bring a player to the town as usual. The map of the world
  shows a player inside a house at its door. Inside, the tune is that of the town.
- The floorboards are drawn as light brown planks with thin dark seams, the walls as dark grey stone blocks; a wall
  tile that has no floor next to it is black.
- Furniture tiles: under blocking furniture the floor is a tile of its own kind that blocks (drawn as floorboards).

## Zones
- A zone is a named part of a map. When a player walks into a zone (or joins in it), its name shows big above the
  middle of the screen, in gold medieval letters between two lines: it fades in, and is gone after 4
  seconds. Walking out and back in within 20 seconds does not show it again.
- On the map of the town there are nine zones: the Driftmoor Coast, the Rocky Shore, Eldergrove, the Delta Marsh, the Great Plain, Stonecrown, Frostpeak, the Fire Lands and the Lava Lands. Outside them, on the map of the
  town (the town and what belongs to it), the name of the town shows the same way: "Driftmoor". Every zone has its own music (see Audio).
  In Frelyord every biome is a zone (see Frelyord); the meadow in the middle is in none, and the music of Frelyord belongs to that meadow. A zone can have any shape: its
  border follows the land, with spurs of mountain that run into the forest and strips of forest that run into
  the mountains and towards the town. The town, the woodcutter's clearing, the quarry, the frozen lake
  and the fishing pier are in no zone.

- One big river begins at the glacier of Frostpeak. It goes east, under the road, and then winds south: through the mountain lake, the
  forest lake and Eldergrove, to the Delta Marsh, where it splits into many arms that end in the sea. It blocks as water; there are four
  bridges over it: in Frostpeak, on the main road of Stonecrown, west of the town and in the south of Eldergrove.
- Trails lead somewhere: to a place, to another trail, or to a lair. A lair is a clearing at the end of a trail where always the same kind of creature lives.
- Every place is built of its own objects (packages/shared/src/scenery.ts): huts, tents, wrecks, statues, skeletons, crystals, mushrooms and many more, about 140 types, most with several
  looks. Where they stand is in packages/shared/src/sceneryPlaces.ts, the ground under them in packages/shared/scripts/placesTerrain.cjs (which draws last, over all other land), and how they
  are drawn in packages/client/src/scenery/. They are only scenery: nothing can be done with them, only an old stone with letters can be read (see Eldergrove).
  - Big and high objects block, with circles that follow their shape (see Collisions). Flat and small things (flowers, bones, rugs, webs, planks) do not.
  - They never stand where a creature or a person appears, and never close anything off: whatever could be reached without them can be reached with them.
  - Objects may hang a bit over each other, which gives depth, but always the higher one over the lower one: what lies on the ground, then what is low, what is as high as
    a person, what has a roof, trees, and towers. A tree hangs over a hut or a pile of logs, never the other way around. This goes for everything that stands on a map: also the
    objects of the jobs (a felled tree is a low stump), the boards and the landmarks. The trees of a forest hang over what stands at its edge, and nothing stands on a roof.
  - Nothing of it blocks around the ancient tree and on Frelyord. In the fishing village stands none of it: it has its own boats, racks and nets.
  - All of it is drawn from straight above: a flag is a narrow strip, a rack shows what lies over it, a gravestone is a thin bar.
  - It is made of the same materials as the land: water, ice, lava, mud, rock and masonry look like those tiles. Water that belongs to a place is real water of the map.
  - A ship that broke is drawn whole first and then broken: at the break things are missing, and nothing is added.
  - Some of it moves, only visual: the sails of the windmill, fire, smoke, steam, and light that swells.
- Roads are wide and narrow in turn, but have no gaps, no spurs and no loose bits, and stop before ice and water. A trail that ends in the wild fades out in loose patches.
- The roads of ground, the mountain pass and the villages are safe: nobody on them comes within the aggro range of a creature that lives spread over a zone.
  Creatures of a lair stay at the end of their own trail.

### Order of landscapes
Which landscape may border on which. New maps and changes of a map follow it (see "Changing a map" in CLAUDE.md).
The Driftmoor Coast, Eldergrove, the Delta Marsh, the Great Plain, the Fire Lands, the Lava Lands, Frostpeak, Stonecrown, the Rocky Shore and the land around the town are laid out this way.
- From the sea to the land: deep water, shallow water, sand or shingle, dunes, light grass, grass. Cliffs stand between beach and light grass.
- From the sea into a bay: shallow water, mudflat, salt marsh, dark grass, grass.
- From grass to something darker: a strip of dark grass lies between grass and forest, heath, salt marsh or stone.
- To the mountains: grass, dark grass, heath or forest, stone, mountain. To the snow: heath, stone or dark grass, then tundra, snowy ground, snow drift.
- Bog lies in heath, around ponds, or in the dark grass of the marsh.
- Along a river in the marsh: water, shallow water, reeds, dark grass, swamp wood. Pools of duckweed lie in reeds, dark grass or swamp wood.
- From the marsh to a forest: dark grass, then moss or forest. Swamp wood and bog never touch those.
- Kinds of wood: between two of birch, pine, ancient and charred wood always lies ordinary forest.
  - From the fire: hot floor or rock, ash ground with charred wood, dark grass or forest.
  - In the fire: lava, lava crust, then hot floor or obsidian. An active volcano, super hot floor, then hot floor or obsidian. Hot floor, then cinders or sulfur.
    Basalt columns and inactive volcanoes stand in any of these.
  - Out of the fire: hot floor or cinders, ash ground, then dark grass or steppe.
  - In the snow: ice of a glacier, then an icefall or snowy ground. Snowy pines stand in snowy ground or tundra, snowy mountains in any of these.
    Roads of stone may lie in the snow.
  - From the mountains or the fire to a plain: rock or ash ground, dry steppe, grass, then tall grass, a flower meadow or light grass. Thorn scrub stands in the
    steppe, or with dark grass around it.
  - From the mountains: rock, pine wood, dark grass or forest. Pines may stand right against the rock.
  - In the mountains: rock or layered rock, scree, then stone or a mountain meadow. Between a meadow and stone lies scree.
  - Out of the mountains: scree or a mountain meadow, dark grass, then forest or grass. To the fire: scree, then ash ground or hot floor. To the snow: scree or a meadow, tundra, snowy ground.
  - From the meadows: grass, dark grass, birch wood, forest.
  - To the heart of an old forest: grass, dark grass, moss with ancient wood.
  - Behind a beach: sand, dunes, light grass, grass, dark grass, pine wood.
  - Moss and fields of ferns touch dark grass and wood, never grass or ash ground.
- A rocky shore: deep water, shallow water, shingle or sand, stone, then heath. Or cliffs: deep water, rock or layered rock, then stone or heath. No grass and no wood at the sea.
  To the forest: stone or heath, dark grass with pines, forest.
- A cold shore, below the snow: snow, stone, shingle, sea. No sand and no grass.
- Never next to each other, anywhere on the map: snow (also ice, snowy mountains and snowy pines) and grass or a green wood. Between them lies tundra or rock.
- Never next to each other: fire and green, forest or another wood and beach (sand, shingle, dunes, cliffs, mudflat), light grass and dark grass, heath and light grass.
- What people made (roads, villages, fields) may lie in every landscape, and may have straight edges. Fields lie by a farm or a village.

### Driftmoor Coast
- The land along the sea in the east, from Frostpeak down to the big island in the south-east,
  where the quest Forty Paces takes place (see Quests).
- A long beach with bays and headlands. In the south-west it goes over into the Rocky Shore. In the sea lie a big and a few small islands; a
  sandbank of shallow water leads to the big one, the small ones cannot be reached.
- Between the beach and the grass lie dunes, wide in some places and gone in others, with loose dunes on the beach. The beach is shingle around
  the lighthouse and on the headland south of the fishing village. North of the whale bones and on that headland the land ends in chalk
  cliffs above the beach, with ways down between them. The fishing village and its beach have none of these.
  packages/shared/scripts/coastTerrain.cjs puts them on the map, after the creatures have their places.
- The old coast road runs along the whole land from north to south: past the mill, the stone circle, the inn and the fishing village, and along the moor to the
  Rocky Shore. The road from the east gate of the town and a side road from the starting zone come out on it.
- The land is laid out in big areas (see Order of landscapes), from north to south:
  - a cold shore of stone and shingle below the snow of Frostpeak, and high heath between the snow and the grass;
  - the windmill farm in a light meadow, with its fields of grain next to each other east of it;
  - the headland of the lighthouse, all shingle and stone, with chalk cliffs south of it;
  - along the mountains in the west heath, then a pine wood on the slope, with the stone circle in an open meadow below it;
  - the whale bones on a beach with wide dunes, without trees;
  - the bay of the sunken harbour: a mudflat (which slows players, see Hazards), with a salt marsh between it and the coast road;
  - the old wood around the inn, which goes on to the starting zone;
  - the fishing village in a light meadow, with a grove and fields of grain south of it;
  - the moor west of the village: one big heath, with bog (which slows players, see Hazards) around its ponds, that goes over into the stone of the Rocky Shore.
- Between these areas lies grass with a few groves and ponds of deep water (they block). The roads keep an edge of grass, and no bog lies close to them.
  People made the fields, so they have straight edges.
- Places:
  - the fishing village: five houses around a small square, with a pier of which the far
    end is broken off in the sea. Eleven people live there (see Quests), and no monsters. Rowing boats lie on the beach and by
    the pier, and everywhere are nets, racks with fish that dry, lobster pots, baskets, barrels, buoys and an anchor.
    Nothing can move through the boats, the racks with fish, the lobster pots, and the baskets and barrels (also in the battle with the
    sea); everything walks over the nets, the buoys, the rope and the anchor. The three racks next to each other block as one rectangle;
  - the old pirate outpost, on the biggest island, where nobody is any more: four huts around a small square, with a pier and a ship.
    The sandbank is the only way to it;
  - the lighthouse, the windmill farm, the whale bones with the boat of The Tide Hermit (see Solo bosses), the stone circle, the sunken harbour, the tide pools with crabs, the old inn and the gallows tree full of crows (only scenery for now);
  - in the Rocky Shore, the Grey Gull: a ship broken in two on the beach of the bay west of the cape, half in the water, with her hold open between the halves;
  - also there, two pairs of lamps that lead ships through the pass: one on the cape, and one on the rocks at the west end of the beach (see Quests);
  - the starting zone: a clearing in the forest in the north-west, where new characters begin (see The starting zone). A
    road leads from it to the south gate of the town, with a side road to the coast road.
- NPCs. In the starting zone: 6 Baby Goblins, 5 Baby Mosquitoes and 4 Baby Crows, away from where new characters
  begin, from the Wizard and from the way between them. Further Baby creatures, Goblins, Crows and Crabs in the south; in the north also Turtles and Sea
  Lions on the beaches (of sand and shingle, and in the dunes). In the bay in the north-east lives the Sea Serpent. They live away from the roads.

### Rocky Shore
- The rocks between the Driftmoor Coast and Eldergrove, on both sides of the pass that ships sail through: a coast of stone and cliffs with small beaches, a cape with lamps, and a
  big mass of rock in the sea. The pass itself is deep water and stays open.
- The land is laid out in big areas (packages/shared/scripts/rockyTerrain.cjs; the pass, the roads, the places and the creatures keep their place):
  - in the north-west the Pilot's Wood, forest with dark grass along the road, and below it the Pine Rise, pines on dark grass, that go over into Eldergrove;
  - in the middle the Watch Moor, one big heath below the Old Watchtower, that goes over into the moor of the Driftmoor Coast;
  - along the pass the Long Shingle and the Wreck Strand, beaches of shingle and sand on both sides of the Grey Gull;
  - in the east the Cape Heath, with an edge of shingle around the smugglers' cave and the lamps;
  - in the sea the Black Cliffs, layered rock with heath on top (the Gull Moor). Nobody can get there.
- Places: the cape, the smugglers' cave, the old watchtower and Sirens' Rock, where two Sirens live.
- NPCs: Crabs, Turtles, Sea Lions, Gollums, Water Spirits and a few Sharks. None on the way of Forty Paces.

### Eldergrove
- The great forest in the middle and the south of the map, from the Fire Lands to the town. The river runs through it.
- It is laid out in big areas (packages/shared/scripts/eldergroveTerrain.cjs; the places, lairs, roads and creatures keep their own land):
  - in the north-west, along the Fire Lands, the Burnt Reach: charred wood on wide plains of ash;
  - in the north, below Stonecrown and along the river, pine wood;
  - in the middle, around the ancient tree, the Old Heart: ancient wood on moss;
  - in the east, by the town and around Goblin Village, light birch wood with open meadows, and some more by the Great Plain in the west;
  - fields of ferns between the river and the Forgotten Graves, and by the Witch's Hut;
  - on the south coast a beach, dunes and a strip of meadow, with pine wood behind them, and two open places of moss along the Delta Marsh;
  - between all these the ordinary forest.
- Balls cannot walk through the woods: winding trails and open places lie between dense trees. Roads of ground (about 5 tiles wide) go from the
  bridges to the mountain pass, the Great Plain and the Delta Marsh.
- Places (only scenery, but for the ancient tree):
  - the ancient tree: one giant tree (radius 70) in the grove, an open place of light grass with a natural shape (43 to 50 tiles from the tree to its edge),
    in the middle of the forest, west of the river. It can wake up (see The Eldergrove Ancient);
  - the forest lake, with the fishing pier of the town, and the abandoned lumber camp, deep in the west;
  - the Witch's Hut, Mushroom Hollow, the Fallen Giant, the Moonwell, the Forgotten Graves, the Scorched Grove and the Treehouses;
  - two overgrown statues, southwest of the grove where a trail of moss meets the forest: an archer and a mage, for Speedy and Afator, the first players who defeated
    the Eldergrove Ancient. The stone in front of them only hints at it: whoever stands close to it (within 45 units of its middle) reads its worn letters above the own
    name, "SP··DY and AF·T·R" and "F·rst to st··l the o·d he·rt of t·e for··t". Nothing else in the game tells what they are for. They have no name on the map;
  - the Webwood with Giant Spiders, the Seat of the Forest Guardian, the Boar Wallow with Dire Boars, and Goblin Village with ordinary Goblins, close to the town.
- NPCs: near the town Baby creatures, Goblins, Mosquitoes, Crows and Frogs; further west Wolves, Ents, Bog Trolls, Dire Boars, Mountain Trolls and Elder Ents.
  There are none near the ancient tree. Three Ancient Ents come on top of these (see below).

### Delta Marsh
- Where the river splits into arms and meets the sea, with wooden walkways.
- It is laid out in big areas (packages/shared/scripts/marshTerrain.cjs; the arms of the river, the places, walkways and creatures keep their own land):
  - along the sea mudflats (which slow players, see Hazards), with salt marsh behind them and around the beaches;
  - along the arms of the river reeds, the widest in the west and the east;
  - in the middle the Black Bog (which slows players too) with swamp wood and a pool of duckweed, and three smaller bogs;
  - some big pools of duckweed, and swamp wood by the sunken temple, around the pools and in the east;
  - along Eldergrove its moss and forest run on into the marsh; between all these dark grass.
- One can walk through the whole marsh from west to east: in the south over the shallow water and the open grass north of the Kraken's Deep, outside the
  range in which the Kraken attacks, and then over a footbridge, the only crossing of the last arm but one. The walkways of the stilt village
  and Crocodile Bank cross the outer arms.
- Places: the stilt village, the sunken temple with Hydras, Crocodile Bank with Marsh Crocodiles and the Kraken's Deep with the Kraken.
- NPCs: Frogs, Mosquitoes, Leeches, Swamp Toads, Bog Trolls, Marsh Crocodiles and Hydras.

### The Great Plain
- Wide, open land in the south-west, from the Fire Lands down to the sea. It is quiet on purpose: few places and few creatures.
- It is laid out in a few vast areas, each of one kind of land (packages/shared/scripts/plainTerrain.cjs; the places, islands, roads and creatures keep their own land):
  - in the north the Scorched Steppe: dry steppe from the dragon bones to the lone oak and on along the mountains, with ash where it touches the fire;
  - in the west the Sea of Grass: tall grass from the lone oak almost to the net mender;
  - in the middle the Open Plain: light grass around the nomad camp and the sleeping stones;
  - in the east the Quiet Green: dark grass with two birch woods, up to Eldergrove;
  - in the south the Flower Fields: one big flower meadow;
  - a beach, dunes and light grass along the sea, ordinary grass between the areas, and four thorn scrubs at their edges.
- Places: the lone oak, the sleeping stones, the nomad camp, and in the Scorched Steppe the Firebreak: three round tents next to the road, with strips of burnt ground that stop the fire (see Crew jobs); on its beach the net mender, and in the sea Treasure Island. Sandbanks lead to that and to Castaway Island.
- NPCs: Mountain Goats, Crows, Wolves, Dire Boars and Griffins.

### Fire Lands and Lava Lands
- One range of dark mountains in the north-west. In its middle, against the north edge of the map, are the Lava Lands: the great volcanoes, with the most lava,
  super hot floor and 14 fire spitters (see Hazards). Rivers of lava flow from there in all directions into the Fire Lands around it, with many small volcanoes and much less lava.
- The land is laid out in big areas (packages/shared/scripts/fireTerrain.cjs; the rivers of lava, the volcanoes, the places, roads and creatures keep their place):
  - in the Fire Lands: the Cinder Flats in the north-west, between two rivers of lava; the Sulfur Fields around the geyser field; the Cinder Basin in the south-west; the Pillars,
    basalt columns in the middle; the Ember Vale, open hot floor around the old forge and the nest of the Phoenix; and the Ashfall, ash around the burnt village;
  - in the Lava Lands: the Black Glass, obsidian around the Volcano Colossus and the arena of the Inferno Titan; and the Burning Heart, super hot floor between the great volcanoes;
  - a crust along all lava, and ranges of inactive volcanoes between the areas, with valleys through them.
  A narrow edge of rock lies between the Fire Lands and the green lands, open only where a road goes through.
- Places in the Fire Lands: the obsidian spires, the geyser field, the old forge, the dragon bones, the burnt village, the nest of the Phoenix and the nest of the Dragon: a crater of hot floor with pools of lava in the middle of the Fire Lands,
  inside a wall of inactive volcano with one narrow way in. In the Lava Lands: the
  arena of the Inferno Titan, the Volcano Colossus and a hidden obsidian altar.
- NPCs: Fire Imps, Lava Gollums, Fire Elementals, Salamanders, Magma Golems and Lava Serpents, the Dragon in its nest, and in their lairs Hellhounds, the Ember Wyrm and the Obsidian Knight.

### Stonecrown
- The rocky mountains between the Fire Lands and the town, and a second part between Frostpeak and the Driftmoor Coast. North of them, where the snow starts, is Frostpeak.
- The mountain pass: a road from the middle of the map to the north edge. It ends at the wall of a city with a closed gate: that city comes later. Nobody can get past it.
- The land is laid out in big areas, with ranges of mountains and layered rock between them (packages/shared/scripts/stoneTerrain.cjs; the river, the lake, the roads, the places and
  the creatures keep their place). It is quieter than the forest.
  - West of the river: the Thunder Crags (layered rock and scree) around Thunder Peak, with the Goat Meadows below them; the Grey Slopes, one big slope of scree on both sides of the pass;
    the King's Stone around the hall of the Mountain King; two mountain meadows, the Mine Slopes and the High Pastures; and in the south the Pine Foot, dark grass with
    pines around the ruin, that goes over into Eldergrove.
  - The part with the lake: the Lake Vale, a mountain meadow on both sides of the river.
  - The eastern part: the Eastern Shelf, a meadow between layered rocks, and the Heath Edge, a narrow slope of scree along the heath of the Driftmoor Coast, with closed mountains south of it.
- Places (only scenery for now): the mountain lake, the abandoned mine, the ruin, the broken pass gate, the hall of the Mountain King and Thunder Peak with the Thunderbird.
  Next to it the iron rod of The Living Wire stands on the bare rock (see Solo bosses).
- NPCs: Mountain Goats, Harpies, Mountain Trolls, Stone Golems, Storm Spirits, Cave Bears, Granite Golems and Griffins, and in their lairs the Basilisk, the Burrower, a Djinn and
  the Tempest Lord. On the roads inside the mountains, other than those of ground and the pass, players do come within the aggro range of NPCs.

### Frostpeak
- The snowy mountains in the north-east, with a branch down to the frozen lake (which is in no zone itself).
- The land is laid out in big areas (packages/shared/scripts/frostTerrain.cjs; the river, the lakes, the roads, the places and the creatures keep their place):
  - the Icefall, walls of ice north and south of the glacier; the Snowfields between the glacier and the fortress; the Mammoth Plain in the north-east;
    the Frozen Valley from the fortress to the south; and the Giant's Snow around the throne in the east;
  - woods of snowy pines and ranges of mountains between them, the High Ridges along the north edge of the map;
  - tundra along the south: around the hot spring, the frozen lake and the lookout, and above the Driftmoor Coast.
- Here and there lies a drift of snow (which slows players, see Hazards), never on a road.
- Places (only scenery for now):
  - the Black Pond, just north of the fortress: a frozen pond with a tent and sawn blocks of ice (see Crew jobs);
  - the glacier, in the west: a large field of ice, where the river begins;
  - the fortress, in the middle: broken walls with four towers around a floor of stones, with a keep and
    gates in the north and the south;
  - the crystal cave, the mammoth graveyard with Mammoths, the hot spring, the throne of the Frost Giant and the lookout of the Frost Archers above the town, closed in by mountains but for one way in.
- NPCs: Snow Foxes, Snow Leopards, Storm Spirits, Frost Wraiths, Yetis and Mammoths, and in their lairs the Sabertooth and the Ice Golem.

## Frelyord
- Frelyord is a magic land, a round island in the sea. In the middle is a safe meadow (radius 46 tiles) with
  the player spawn and the Wizard on a small square of stone; there are no NPCs in it, and the bullets of the fire spitters do
  not reach it. Around it lie seven biomes, like
  the slices of a pie, one for every element. Ridges of rock (of snowy mountains next to the Rimefrost, of inactive
  volcanoes between the Cinderfields and the Ashen Peaks) keep them apart: a biome is only entered from the meadow,
  where a road of ground leads into each.
- The altar of every element stands deep inside its biome, about 335 tiles from the middle. The altars are hard to
  reach, each for its own reason, and it gets harder on the way: the NPCs at the edge of a biome have a level of
  about 20 to 32, those near the altar about 49 to 61 (in every biome the NPCs of each third of the way are stronger on
  average than those of the third before). Players are meant to come here only a few times, to unlock their spells: it
  may be very hard. A higher level or health potions make it easier.
- Every biome is a zone. Clockwise from the north:
  - The Shattered Isles (water): sea, with three chains of sand and shallow water islands that lead from the beach of the
    meadow to the island of the altar. All three can be walked from begin to end. The NPCs on the three ways are of about the same level, but each way has other
    elements: water and ice on the western one (Crabs, Snow Foxes, Sea Lions, Wolves, Sharks, Yetis), earth and
    nature in the middle (Goblins, Swamp Toads, Turtles, Ents, Bog Trolls, Gollums), fire, air and lava on the eastern
    one (Fire Imps, Crows, Lava Gollums, Fire Elementals). So which way is easiest depends on the element of the
    player. Water Spirits and a Shark guard the altar.
  - Mistmire (air): a swamp that is a mess: firm ground between pools of deep and shallow water and clumps of
    trees, with dark grass. One narrow way winds through to the altar; the rest has dead ends and pockets that cannot
    be reached. Bog Trolls stand on the narrow way, the Hydra waits before the altar, swarms of Mosquitoes, Leeches in
    the shallow water, Frogs, Swamp Toads, and Crows.
  - The Thornwood (nature): a maze of corridors (4 tiles wide) between walls of forest, made with a maze algorithm,
    with a few extra openings and 14 clearings of light grass. The altar stands in a clearing deep inside. Many
    Goblins (about 70) on the corridors of the outer two thirds, often in twos and threes, and goblin camps (4 Goblins
    and a Wolf) in the clearings near the meadow; Wolves near the meadow, Ents further in, Elder Ents deep inside, on
    the corridors and in the clearings.
  - The Cinderfields (fire): burning floor (super hot floor, see Hazards) almost everywhere, with small islands of hot
    floor that does not burn, active volcanoes with fire spitters, and pools of lava. A player crosses it from island
    to island and heals on them; there is always a way to the altar with at most 50 tiles of burning floor at a time.
    The deeper in, the further apart the islands. Fire Imps and Fire Elementals live on the burning floor (they
    cannot walk onto the islands).
  - The Ashen Peaks (lava): a mass of dead volcanoes with three valleys of hot floor to the crater of the altar, and two
    crossings between them. Active volcanoes with fire spitters stand along the valleys and keep firing. Lava
    Gollums, and deeper in Magma Golems, in the valleys and in small craters along them.
  - Giant's Reach (earth): a main canyon of ground in the rock, and four side canyons with glades of stone. Every side canyon comes back to
    the main one further on: there are no dead ends, only longer and shorter ways. Goblins, Gollums and Turtles live there. The main canyon ends at a pass: a straight
    corridor of ground, 32 tiles long and 6 wide, with stone at both ends. In a niche beside it stands the Giant (see NPC specials). He just
    fits in the corridor, and no player fits beside him. Behind the pass is a high plateau of
    stone with rocks on it and the altar, guarded by Granite Golems.
  - The Rimefrost (ice): snowy mountains with narrow, winding passes of snowy ground between four wide plains of
    snow, and the altar on a fifth. Snow slows (see Hazards), and so do the Frost Wraiths on the passes and the
    plains; Yetis freeze. Snow Foxes on the first plain, then Frost Wraiths and Yetis, then Mammoths. A side valley
    from the third plain ends in a dead end where the Baby Giant keeps the Giant's Ring.
- The Giant's Ring: every player who fought a Baby Giant when it is defeated, and has no Giant's Ring yet, gets one
  (in the first free slot: "You found the Giant's Ring! Wear it, and the Giant in Giant's Reach will know it."; with a full
  inventory "The Baby Giant dropped a big ring, but your inventory is full." and no ring). It only works
  while it is worn (see Equipment); who dropped it can get another from the Baby Giant. It is drawn as a big gold ring with a brown stone.

## Collisions
- Every collision slides: a ball moving straight into something stops against it; a ball
  hitting something at an angle slides along it (along a wall, around another ball, into a corner).
  Moving away is always possible.
- Terrain blocks in the shape it is drawn (see Map: the cut corners), so a ball slides evenly along a
  slanted wall or shore instead of bumping on the tiles.
- Players are blocked by blocking terrain, by NPCs (but not by the Giant when they wear his ring), by altars and by other
  solid objects (e.g. the boats in the fishing village and the objects of the places). Players pass through each other.
- NPCs are blocked by blocking terrain, by the gates of the town, by players, by other NPCs, by altars and by other solid objects.

## Hazards
- Super hot floor: a player whose center is on super hot floor loses 10% of their max health per
  second. This is damage like any other: it restarts the 3-second regeneration delay and can kill.
  NPCs are not hurt by it.
- Snow: a player whose center is on snow moves 30% slower. This multiplies with other slows (e.g. an
  Frost Wraith's: 0.7 x 0.5 = 35% of the speed). NPCs are not slowed by it.
- Bog: a player whose center is on bog moves 30% slower, just like on snow. NPCs are not slowed by it.
- Mudflat: a player whose center is on a mudflat moves 15% slower. NPCs are not slowed by it.
- Fire spitters: every fire spitter fires 6.3 fire bullets per second on average, at random moments
  and in random directions. A bullet flies at 256 units per second over all terrain and disappears
  after 600 units. It only hits players: the first player it touches (bullet radius 4) takes 300
  damage (no elemental bonus) and the bullet is gone. This is damage like any other. A fire spitter
  stands on an active volcano (in the Cinderfields and the Ashen Peaks, see Frelyord) and is drawn as a yellow ball; bullets as small yellow balls with an orange edge.
  The server decides shots and hits; clients get only when and where each bullet was fired and
  when it hit, and draw its flight themselves (with the same delay as the balls).

### The Eldergrove Ancient
- A boss for a group, in the open world: everybody can join. The ancient tree sleeps as long as three Ancient Ents live. They are as strong as an Elder Ent
  (3,000 health, level 56) and stand on random places in the forest: at least 1,200 units from the grove and 1,000 from each other, with room
  around them, and so far from the main path that who walks there is outside their aggro range. They do not respawn. Everybody in Eldergrove is
  told when one falls. 10 seconds after the last one the tree wakes up.
- The boss: "Eldergrove Ancient", level 250, radius 70. It does not regenerate and does not evade.
  The fight is in the grove: the light grass, in the shape it has on the map, and 50 units more on every side, so that nobody steps out of it by accident.
- The element in its middle changes every 7 seconds, to a random other one. Only the element with the 50% bonus against it hurts it (1.5 times the damage; no combat
  style bonus); every other element deals nothing. The element at the moment of the shot counts (for melee: of the swing); the previous one still counts for 0.2 seconds.
- Every phase has its own combat style, the only one that hurts it, and its own health bar:

  | Phase | Style | Health | It moves | The ground shakes | Creatures: 1 per player every |
  |---|---|---|---|---|---|
  | 1: the trunk | ranged | 15,000 | 150 | within 200 units | 20 seconds |
  | 2: the branches | magic | 5 x 1,500 | 150 | within 100 units | 15 seconds |
  | 3: on fire | melee | 12,000 | stands still | no | 10 seconds |

- It walks to random places in the grove, with bends, not in circles. Its edge never comes closer than 100 units to the trees around the grove. Players do not stop it.
- Shaking the ground: one hit of 1,000 damage every second for everybody within the range (from its middle to that of the player). A ring shows the range.
- Phase 2: five branches (radius 12) swing fast, 100 to 140 units from its middle, each in its own rhythm. They have the element of the tree. Balls walk
  through them. The trunk cannot be hurt (projectiles fly through it); its health bar is that of the branches together. When all are broken, phase 3 begins.
- Phase 3: every second it shoots a magic bullet at every player in the grove: 400 damage, speed 300, no range limit. It starts at the far side of the tree and
  flies over it. It turns towards its player by at most 0.9 radians per second, so it cannot make sharp turns: who stands still is hit, who steps aside is missed. It ends
  when it hits a player or something that stops projectiles, such as the forest.
- The weak spot: one spot on its edge blinks red. Melee only hurts it with a swing that touches that spot (radius 16), wherever the player stands. Melee deals 3 times the damage to it. After 4 seconds another spot blinks, at least a quarter turn further.
- The damage of the shaking and the bullets is always the same: elements, styles and armour do not change it.
- Creatures: Goblins, Crows, Crabs and Frogs, as strong as always, come on random places in the grove, at most 8 per player at the same time. They chase whoever is in
  the grove, also who stands still, and never leave it. They do not respawn, and are gone when the fight ends.
- Attacks from outside the grove do no damage to the boss, its branches and the creatures.
- Reset: when no player is left in the grove (dead or gone), the creatures, branches and bullets are gone and it walks back to the middle, in phase 1 with full health.
  Until it is there nothing can hurt it (the blue circle of evading). It stays awake: the fight begins again when a player is in the grove. The Ancient Ents only come back after it was defeated.
- Defeated: 5 minutes later the tree sleeps in the grove again, with three new Ancient Ents on new places.
- When the server restarts, it begins with the tree asleep.

### Solo bosses
- Four bosses for one player: The Tide Hermit (level 50), The Wrong Skeleton (its level follows from its bones), The Living Wire (90) and The Stopped Hour (100). They can leave a special
  item (see Boss items).
- Each begins at a thing in the world, with its name and level above it. A black screen brings the player to an arena of its own, that is no part of a map and where nobody else can come.
  The fight begins when the screen is clear again.

  | Boss | Where | How it begins |
  |---|---|---|
  | The Tide Hermit | the upside-down boat at the whale bones | hold E for 1 second |
  | The Wrong Skeleton | the Bone Pit, in a corner of the quarry | E opens the window of the bones |
  | The Living Wire | an iron rod on the rock near Thunder Peak | hold E for 3 seconds |
  | The Stopped Hour | the dark ice cave under the glacier of Frostpeak | hold E for 3 seconds |

- Before the cave of The Stopped Hour snowflakes hang still in the air, the edge of a bronze ring shows under the ice,
  and from far away something ticks, until somebody comes close.
- Won: 3 seconds later the player is back where it began, and can begin again at once. Dead: as always, to the town. Who leaves the game has lost, but is not dead, and
  is back where the fight began.
- The camera stands still and shows the whole arena. The bar of the boss is at the top: its name and level, a line where each part of the fight ends, and what it is weak to now. The task list is hidden.
- What is about to be hit shows red on the ground. The bosses do not regenerate, and nothing makes them immune to an element or style: the best one always does 1.95 times the damage of a
  neutral one (see Combat). Most of them have to be hit with something else all the time. The damage of a boss is lowered by armour.
- Stings: every 2 seconds something small leaves the boss and flies after the player (280 units per second, faster than a player walks). It turns better the longer it flies and is gone after 5 seconds,
  so it nearly always hits. It does little damage, but it keeps the player from healing by itself (see Health): every mistake counts, and health potions help.

  | Boss | What it looks like | Damage |
  |---|---|---|
  | The Tide Hermit | a bubble of brine | 15 |
  | The Wrong Skeleton | a splinter of bone | 6 to 14 at level 50, less for the skeletons that take long; it grows with its level like its other attacks. None while it falls apart |
  | The Living Wire | a spark | 22 (none while it sleeps) |
  | The Stopped Hour | a grain of time | 15; they hang still while the time stands still, so that is the moment to heal |

**The Tide Hermit** (water, 12,000 health in all) is a hermit crab that wears what the sea brought in. Each house has 2,000 health and takes the damage for it:

| It wears | Weak to | What it does |
|---|---|---|
| the hull of a boat | lava, melee | rams along a lane and is stuck for 2 seconds; sweeps; drops flat on who stays behind it |
| a cannon | water, ranged | four aimed balls, or a fan of shot; the powder burns who stands within 110 units |
| a conch | nature, ranged | rings of sound with a gap, and waves with a low part |
| the skull of a whale (always the last) | nature, magic | two rams in a row, and spouts of water |
| nothing | nature, melee | digs, comes up below the player, and pinches |

- With its claws up it takes half the damage from the front: walk around it. Without a house it takes twice the damage, runs to the next house, and cannot lose its last 12%
  while there still is one. The pause between two attacks is shorter with every broken house. Nothing hurts a house that it does not wear: attacks go through it.
- Every 40 seconds the tide comes up for 15 seconds, and with the whale skull it stays. The player cannot walk into the water, at low
  tide either, and while the sea comes up (2.5 seconds) it pushes the player ahead of it, up the beach. The boss does go into the water.

**The Wrong Skeleton** is built by the player, out of the bones of creatures.
- The recipes are a secret, that players find out and share with each other: what bones there are, which creatures leave them and which bones make which skeleton. The names of the five skeletons and what they
  leave are no secret. The game never tells a recipe: not in a window,
  a hint, the news or the patch notes. The two lists are only in the server (solo/skeletons.ts), not in the client.
- Every normal creature has one kind of bone (13 kinds; the Giant, the creatures of quests and those of the Eldergrove Ancient have none). It leaves that bone 1 in 50 times, with its own level, to a random one of the
  players that fought it (less often with repeat XP, see Experience and levels).
- The bone bank: bones take no room in the inventory or the bank. They go straight to the bone bank of the player, that has no limit and is saved. It is in the window of the Bone Pit, that only
  shows the kinds that the player has. A message tells which creature left a bone, what bone it is and its level.
- The window has four empty places. A click on a bone lays it in one, a click on a place takes it back. With four bones it shows how strong a skeleton of them would be, but not whether they fit.
  "Put them together" tries it, and the order does not matter. If they do not fit, nothing happens and the player keeps them. If they fit, the bones are gone, whether the player wins or not.
- Only five skeletons can be built, each out of four bones: a head, a front, a back and a tail.

  | Skeleton | Bones (secret) | How hard |
  |---|---|---|
  | The Battering Ram | ram skull, sturdy legs (2), club | easy |
  | The Rag Dragon | long jaw, bone wings, spring legs, thorns | normal |
  | The Old King | crowned skull, giant's arms, sturdy legs, club | hard |
  | The Crawler | long jaw, claws, eight legs, worm spine | hard |
  | The Winter Bird | beak, bone wings, spring legs, thorns | very hard |

- Its level is three times the average level of the four bones, without a limit: strong bones are an extra challenge. Its health is 270 x (9 + level), and its damage grows with its level.
- Every bone has its own health bar, element, style and attack; a broken bone does not attack. After two broken bones it falls apart for 3 seconds and gets up in the wrong order, with the
  broken ones back at half their health, and another special attack. In the end only its skull is left (15% of the health), with a ring of bones around it that fly at the player and can be shot down.

**The Living Wire** (54,000 health: 14,000, 18,000 and 22,000) is lightning in a web that the player lays.
- Three times the player lays three wires between ten posts: hit a post, then the next. The old wires stay, with their power on.
  - The first time the boss sleeps: it does nothing, and the player has as much time as it wants. With the three wires laid, 10 hits on the boss wake it (they do no damage; before
    that shots fly through it). Then the power goes on and the fight begins. The text of the fight tells how many hits it still takes.
  - The second and third time the player has 10 seconds. What is not laid in time, it lays itself.
- With 3 wires it is the ball, with 6 the ball and the spear, with 9 the ball, the spear and the plasma: all in the arena at once, with one health bar.

  | Body | Weak to | What it does |
  |---|---|---|
  | ball (air, magic) | earth, ranged | orbs that bounce off the wires, and strikes of lightning |
  | spear (air, melee) | earth, magic | races along the wires, leaps at the player, and is then stuck for a moment |
  | plasma (fire, ranged) | water, melee | stands where the web is tightest; arcs at who is further than 100 units, a flare close by |

- A live wire does 450 damage and stops the player for 0.4 seconds. In every wire a gap runs along at 85 units per second: 90 units wide with 3 wires, 80 with 6, 70 with 9. In the last tenth of the fight they run twice as fast.
- The web decides the damage: the smaller the largest open circle between the wires, the more extra damage, up to 40% with 3 wires, 70% with 6 and 100% with 9. A web in a corner gives nothing.
- A shot does 15% more for every live wire it crosses, up to three.
- A body that nobody hit for 10 seconds attacks 1.5 times as fast, until it is hit. Who does no damage for 5 seconds sees two wires swap a post.
- With all three there, burning lines link them every 16 seconds: a second of warning, then 4 seconds of 600 damage for who touches them.

**The Stopped Hour** (54,000 health: three parts of 16,000 and a last one of 6,000) is a duel, made for ranged and magic. It is ice: with its pendulum weak to fire and magic, with its splinters to fire and ranged. As water it is weak to nature.
- Every 15 seconds it stops the time, for 3 to 6 seconds: everything that flies hangs still, but the player and the boss go on. Then all of it flies at once. A hand on the floor points to where the boss
  will stand then, in the color of its element then.
- Its cape has the color of the element it is now. When that changes, the new color runs over the cape and a ring in that color goes out from it. Its echo has no cape.
- Every hit within a second makes the next 5% stronger, up to 100%. Its swing takes the waiting shots of the player out of the air. A ball of magic takes the splinters on its way with it.
- Part 2: it changes between ice and water with every stop; an echo does everything it did again, 3 seconds later; it turns the time back, so that all shots of the last 3 seconds fly home (they can hit it from behind,
  and do a tenth of their damage to the player); as water it thaws the floor around it (200 damage per second).
- Part 3, midnight: two hands turn over the floor. In the dark half shots hardly move, in the light half they are faster. Now and then the bell counts to twelve in 6 seconds: then the dark half is hit for 1,500. It stops the time every 12 seconds.
- Part 4, the thirteenth stroke: one stop of 10 seconds, with the boss in the middle at the end. When that does not finish it, it does so again, with more splinters.

## Elements (7 kinds of characters)
| Key | Element | Color |
|---|---|---|
| 1 | earth | brown |
| 2 | air | grey |
| 3 | lava | dark red |
| 4 | nature | green |
| 5 | water | blue |
| 6 | fire | red |
| 7 | ice | light blue |

This is the order of the circle of +50% damage (see Combat), from earth on: each is strong against the next one.

## Player or NPC
- A player is drawn as a very simple figure seen from above, made of simple shapes: shoulders
  (an ellipse as wide as the ball) in the color of its element, a skin-colored (#f1c27d) head in
  the middle and two small hands in front of the shoulders, with a black outline.
- A player holds the weapon of its combat style, so everybody sees how it fights: with melee a steel sword in a glow in the
  color of its element, with ranged a bow, and with magic a staff with an orb in the color of its element. The bow has an arrow on
  its string only while the player shoots; the arrowhead has the color of the element. The orb lights up at every shot. The weapon shows the
  style, not the item that is worn, and is only to look at: only the ball can be hit. Players in a crew job have no weapon in their
  hands, and a player does not see its own while it does a job.
- Who swings or shoots looks in the direction of the attack.
- An NPC is drawn as what it is, seen from above, with a few simple shapes in natural colors and a
  grey outline, about as big as its ball (tails, necks and tusks may stick out a little). Its
  element shows in the color of its name label (see UI). Goblin: a small green man with pointed
  ears. Frog: a green frog with bulging eyes and big back legs. Ent: a lobed crown of leaves with
  branch arms reaching forward. Crow: a black bird with spread wings, a fanned tail and a beak.
  Wolf: a long grey body with a tail, a snout and pointed ears. Gollum: a pale, skinny figure with
  a big head, big eyes and long thin arms. Lava Gollum: the same in dark rock, with glowing orange
  eyes and spots. Baby Giant and Giant: broad men with big hands. Snow Fox: a slim white fox with
  big ears and a bushy tail. Frost Wraith: a half transparent pale blue ghost with a trailing veil.
  Yeti: a broad, shaggy white body with thick arms and a grey face. Mammoth: a big brown body with
  ears, two white tusks and a trunk. Crab: a red shell with claws and three legs on each side.
  Turtle: a green shell with a plate, four legs, a head and a tail. Sea Lion: a smooth brown body
  with flippers and a tail fin. Water Spirit: a half transparent orb of water in rings of water.
  Shark: a pointed grey body with fins and a forked tail. Mosquito: a tiny dark body with
  see-through wings, thin legs and a long sting. Leech: a dark worm of round segments with a
  sucker. Swamp Toad: like the Frog but bigger, olive and warty. Bog Troll: a big green man with a
  long nose and moss on his shoulders. Hydra: a round body with five necks with heads fanning out. Fire Imp: a
  small red devil with bat wings, a thin tail and two horns. Fire Elemental: a living flame, tongues of fire behind a
  glowing core. Magma Golem: like the Stone Golem, of black rock with glowing cracks. Elder Ent: like the Ent, but
  bigger and darker, with thick branch arms and a few autumn leaves. Granite Golem: like the Stone Golem, of speckled
  pale granite with blue eyes. Salamander: a black lizard with orange spots. Lava Serpent: a winding snake of dark rock
  with a glowing stripe. Cave Bear: a massive brown bear with claws. Dire Boar: a dark, bristly pig with tusks. Frost
  Archer: a hooded figure in pale blue with a bow of ice. Marsh Crocodile: a long green body with scales and a toothed
  snout. Griffin: the golden body of a lion with the wings and the white head of an eagle. Hellhound: a black hound with a mane of
  flames. Obsidian Knight: sharp plates of black glass with glowing seams, a horned helmet and a huge sword. Basilisk: a heavy
  stone-colored lizard with six legs and big yellow eyes. Giant Spider: eight long legs and a green mark on its back. Ice
  Golem: a giant of clear blue ice with spikes on its shoulders. Siren: a woman with long sea green hair and the tail of a
  fish. Djinn: a blue spirit with a turban, on a trail of smoke. Phoenix: a bird of fire with three long tail feathers. Ember Wyrm: a
  black, winding dragon with embers and small ragged wings. Burrower: a round, armoured beetle with huge digging claws and a ring
  of teeth. Forest Guardian: a mossy giant with antlers and a glowing green heart. Sabertooth: a heavy, pale cat with stripes and
  two very long teeth. Sea Serpent: a long, winding blue snake with fins. Thunderbird: a great dark blue bird with lightning on
  its wings. Inferno Titan: a giant of burning coal with a crown of flames and burning fists. Volcano Colossus: a walking mountain
  with a crater full of lava on its back. Mountain King: a huge dwarf with a red cloak, a golden crown and two hammers. Wyvern: a
  green dragon with big wings and a purple sting. Frost Giant: a blue giant in white fur with a beard of icicles and two axes of
  ice. Kraken: eight arms with suckers around a purple head. Tempest Lord: a king in a cloak of clouds with a crown of lightning.
- Players and NPCs face the direction they last moved in (down before they have moved). This is
  only visual.

## NPCs
| NPC | Radius | Max health | Health regen | Armour | Attack | Speed | Aggro range | Leash range | Element | Level |
|---|---|---|---|---|---|---|---|---|---|---|
| Goblin | 8 | 385 | 5% | 0 | 15 | 150 | 100 | 300 | earth | 20 |
| Frog | 8 | 270 | 5% | 0 | 50 | 300 | 150 | 300 | water | 28 |
| Ent | 14 | 1,205 | 5% | 0 | 17 | 150 | 200 | 300 | nature | 30 |
| Crow | 7 | 345 | 5% | 0 | 18 | 200 | 30 | 300 | air | 22 |
| Wolf | 10 | 365 | 5% | 0 | 28 | 300 | 200 | 400 | ice | 27 |
| Gollum | 10 | 655 | 5% | 0 | 89 per hit | 120 | 100 | 300 | earth | 28 |
| Lava Gollum | 10 | 740 | 5% | 0 | 97 per hit | 120 | 100 | 300 | lava | 38 |
| Baby Giant | 15 | 1,825 | 5% | 0 | 36 | 130 | 150 | 300 | earth | 40 |
| Giant | 26 | 100,000 | 5% | 0 | 500 | 300 | 200 | 400 | earth | 1000 |
| Snow Fox | 8 | 265 | 5% | 0 | 26 | 260 | 200 | 400 | ice | 24 |
| Frost Wraith | 11 | 525 | 5% | 0 | 23 | 150 | 200 | 300 | ice | 33 |
| Yeti | 14 | 925 | 5% | 0 | 101 per hit | 120 | 150 | 300 | ice | 38 |
| Mammoth | 20 | 3,405 | 5% | 0 | 45 | 110 | 30 | 450 | ice | 57 |
| Crab | 6 | 245 | 5% | 0 | 19 | 120 | 30 | 300 | water | 19 |
| Turtle | 14 | 1,905 | 5% | 0 | 17 | 80 | 35 | 300 | earth | 26 |
| Sea Lion | 12 | 655 | 5% | 0 | 30 | 220 | 60 | 350 | water | 34 |
| Water Spirit | 10 | 350 | 5% | 0 | 60 | 170 | 200 | 350 | water | 40 |
| Shark | 16 | 1,755 | 5% | 0 | 69 | 260 | 250 | 500 | water | 56 |
| Mosquito | 4 | 150 | 5% | 0 | 11 | 280 | 120 | 400 | nature | 21 |
| Leech | 6 | 325 | 5% | 0 | 12 | 100 | 60 | 300 | water | 21 |
| Swamp Toad | 11 | 460 | 5% | 0 | 16 | 150 | 40 | 300 | nature | 31 |
| Bog Troll | 14 | 1,240 | 5% | 0 | 46 | 120 | 100 | 300 | earth | 42 |
| Hydra | 20 | 4,420 | 5% | 0 | 55 | 90 | 200 | 300 | nature | 61 |
| Fire Imp | 7 | 520 | 5% | 0 | 24 | 230 | 150 | 400 | fire | 32 |
| Fire Elemental | 13 | 2,400 | 5% | 0 | 95 per hit | 130 | 150 | 350 | fire | 56 |
| Magma Golem | 16 | 3,200 | 5% | 0 | 130 per hit | 90 | 120 | 300 | lava | 60 |
| Elder Ent | 17 | 3,000 | 5% | 0 | 40 | 120 | 200 | 300 | nature | 56 |
| Granite Golem | 17 | 3,600 | 5% | 0 | 120 per hit | 80 | 150 | 300 | earth | 60 |

- The NPCs of Frelyord get stronger on the way to the altars (see Frelyord): from a level of about 20 at the edge
  of a biome to about 61 near the altars. The last five of the table live only near the altars, in the hearts of the
  biomes. An NPC's level and stats were derived from the first, low
  level version of the table: new level = 20 + (old level - 1) x 0.75 (rounded), and its max health
  and attack were multiplied by how much a player's max health and attack grow from the old level
  to the new one (a player with that level in every element), so weaker NPCs stay relatively weaker
  and stronger ones relatively stronger. Later the levels of some were changed, to say how hard they really are; their health
  and attack stayed the same. The Giant is not meant to be defeated and stays the same. The five NPCs of the
  hearts of the biomes were made later, in line with the others.
- Fire Elemental: one hit every 2 seconds, that burns 25 per second for 4 seconds. Magma Golem: one hit every 3 seconds,
  that burns 25 per second for 4 seconds. Granite Golem: one hit every 3 seconds. Burns work like those of the Lava
  Gollum (see NPC specials).
- Baby NPCs live only around the starter town and on the near parts of the Driftmoor Coast and Eldergrove (see Zones): weak, small versions of NPCs of
  Frelyord, for new players. They have the same specials as the grown-up version (the Baby Mosquito
  swarms like the Mosquito) and are drawn the same, 25% smaller.

  | NPC | Radius | Max health | Health regen | Armour | Attack | Speed | Aggro range | Leash range | Element | Level |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Baby Goblin | 6 | 50 | 5% | 0 | 5 | 150 | 100 | 300 | earth | 1 |
  | Baby Mosquito | 3 | 25 | 5% | 0 | 4 | 280 | 120 | 400 | nature | 2 |
  | Baby Crow | 5 | 70 | 5% | 0 | 7 | 200 | 30 | 300 | air | 3 |
  | Baby Crab | 4.5 | 60 | 5% | 0 | 8 | 120 | 30 | 300 | water | 4 |
  | Baby Snow Fox | 6 | 80 | 5% | 0 | 12 | 260 | 200 | 400 | ice | 6 |

- The NPCs of the mountains, Stonecrown and Frostpeak (see Zones), live only there. They are meant for players with an average
  level of 40 to 55 in every element (the Dragon: see below):

  | NPC | Radius | Max health | Health regen | Armour | Attack | Speed | Aggro range | Leash range | Element | Level |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Mountain Goat | 9 | 650 | 5% | 0 | 30 | 220 | 35 | 300 | earth | 40 |
  | Harpy | 10 | 800 | 5% | 0 | 45 | 280 | 180 | 450 | air | 44 |
  | Snow Leopard | 11 | 950 | 5% | 0 | 50 | 310 | 200 | 450 | ice | 48 |
  | Storm Spirit | 11 | 1,100 | 5% | 0 | 60 | 190 | 200 | 350 | air | 52 |
  | Mountain Troll | 16 | 2,000 | 5% | 0 | 45 | 130 | 150 | 300 | nature | 52 |
  | Stone Golem | 17 | 2,800 | 5% | 0 | 110 per hit | 90 | 100 | 300 | earth | 54 |
  | Dragon | 28 | 9,000 | 5% | 0 | 120 per hit | 140 | 400 | 800 | fire and lava in turn (see NPC specials) | 120 |

  Balance (a test plays out these fights, with players of that level in every element, in the combat style of the NPC, so
  without the bonus of the combat styles): from level 40
  a player beats one Mountain Goat, Harpy or Snow Leopard without elemental bonus. At level 47 a Storm Spirit, Mountain Troll or Stone Golem
  takes most of their health without the element with the 50% bonus. The Dragon beats any single player; a group of 5 around level
  55, or 4 around level 65, with the 50% bonus (water while it is
  fire, air while it is lava) wins.
- The strong NPCs of the lands around the town, for the middle of the game and later (where they live: see Zones). The strongest live alone in a lair or at a place of their own. Those for the middle of the game:

  | NPC | Radius | Max health | Health regen | Armour | Attack | Speed | Aggro range | Leash range | Element | Level |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Salamander | 13 | 2,300 | 5% | 0 | 75 | 215 | 160 | 400 | fire | 54 |
  | Lava Serpent | 14 | 2,200 | 5% | 0 | 82 | 170 | 200 | 400 | lava | 53 |
  | Cave Bear | 16 | 2,400 | 5% | 0 | 70 | 230 | 120 | 400 | earth | 52 |
  | Dire Boar | 12 | 2,200 | 5% | 0 | 70 | 270 | 150 | 450 | nature | 53 |
  | Frost Archer | 10 | 2,200 | 5% | 0 | 85 | 180 | 220 | 400 | ice | 55 |
  | Marsh Crocodile | 16 | 2,500 | 5% | 0 | 80 | 240 | 120 | 400 | water | 56 |
  | Griffin | 15 | 2,200 | 5% | 0 | 70 | 290 | 180 | 500 | air | 55 |

  These have no specials. Balance (a test plays out these fights, with a player who plays well: the right element and combat style,
  walking away while shooting, and stepping aside half of the time): unlike the slow golems, nobody gets away from them without
  damage, because they are faster than a player or shoot. At their own level such a player wins and loses 40% to 80% of
  their health; they are about as hard as a Shark.

  Those for strong players, before the end of the game:

  | NPC | Radius | Max health | Health regen | Armour | Attack | Speed | Aggro range | Leash range | Element | Level |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Hellhound | 13 | 3,700 | 5% | 0 | 85 | 280 | 200 | 450 | fire | 68 |
  | Obsidian Knight | 14 | 4,600 | 5% | 0 | 145 per hit | 210 | 160 | 400 | lava | 69 |
  | Basilisk | 17 | 4,500 | 5% | 0 | 325 per hit | 150 | 200 | 400 | earth | 68 |
  | Giant Spider | 15 | 4,200 | 5% | 0 | 60 | 230 | 180 | 450 | nature | 67 |
  | Ice Golem | 18 | 4,500 | 5% | 0 | 150 per hit | 195 | 150 | 400 | ice | 68 |
  | Siren | 11 | 4,300 | 5% | 0 | 130 | 180 | 220 | 400 | water | 69 |
  | Djinn | 13 | 4,200 | 5% | 0 | 175 | 220 | 200 | 450 | air | 67 |

  - Hellhound: hunts in a pack, like the Mammoth herd: it calls the Hellhounds within 200 units.
  - Obsidian Knight: one hit of 145 every 2 seconds.
  - Basilisk: its look slows the player it has aggro on by 40%, and it casts one heavy hit of 325 every 2 seconds, that can be dodged.
  - Giant Spider: poisons like the Swamp Toad: 8 damage per second for 5 seconds, at most 5 stacks (40 per second).
  - Ice Golem: one hit of 150 every 3 seconds, that freezes for 1.5 seconds like that of the Yeti.
  - Siren: steals 100% of the damage it deals as life.

  Balance (the same test): at level 50 this player loses against each of them; at their own level it wins, and loses 55% to 92%
  of its health.

  Those for the end of the game; the last seven are the strongest that one player can defeat:

  | NPC | Radius | Max health | Health regen | Armour | Attack | Speed | Aggro range | Leash range | Element | Level |
  |---|---|---|---|---|---|---|---|---|---|---|
  | Phoenix | 15 | 6,500 | 5% | 0 | 50 | 230 | 220 | 500 | fire | 82 |
  | Ember Wyrm | 19 | 6,100 | 5% | 0 | 370 per hit | 180 | 220 | 450 | lava | 80 |
  | Burrower | 16 | 5,700 | 5% | 0 | 74 | 270 | 120 | 450 | earth | 79 |
  | Forest Guardian | 20 | 6,400 | 5% | 0 | 145 | 150 | 200 | 400 | nature | 81 |
  | Sabertooth | 15 | 5,500 | 5% | 0 | 58 | 300 | 220 | 500 | ice | 80 |
  | Sea Serpent | 18 | 6,100 | 5% | 0 | 102 | 230 | 220 | 450 | water | 81 |
  | Thunderbird | 17 | 5,800 | 5% | 0 | 108 | 300 | 250 | 550 | air | 80 |
  | Inferno Titan | 24 | 8,500 | 5% | 0 | 360 per hit | 150 | 220 | 450 | fire | 92 |
  | Volcano Colossus | 25 | 9,500 | 5% | 0 | 130 per hit | 190 | 180 | 450 | lava | 93 |
  | Mountain King | 21 | 8,800 | 5% | 0 | 165 per hit | 210 | 180 | 450 | earth | 91 |
  | Wyvern | 20 | 7,500 | 5% | 0 | 44 | 280 | 250 | 550 | nature | 90 |
  | Frost Giant | 24 | 8,900 | 5% | 0 | 130 per hit | 215 | 180 | 450 | ice | 92 |
  | Kraken | 24 | 8,100 | 5% | 0 | 49 | 215 | 180 | 450 | water | 91 |
  | Tempest Lord | 17 | 8,200 | 5% | 0 | 150 | 200 | 300 | 650 | air | 92 |

  - Phoenix: burns 25 per second for 4 seconds. Ember Wyrm: one hit every 2 seconds, that burns 30 per second.
  - Inferno Titan: one hit every 2 seconds, that burns 40 per second. Volcano Colossus: one hit every 3 seconds, that burns 20 per second.
  - Forest Guardian: regenerates 0.8% of its max health per second (51.2) at all times, like the Bog Troll.
  - Sabertooth: bloodlust like the Shark, but 100% more damage.
  - Mountain King: one hit every 2.5 seconds, that hits everybody around him.
  - Wyvern: poisons like the Swamp Toad: 12 damage per second for 5 seconds, at most 5 stacks (60 per second).
  - Frost Giant: one hit every 3 seconds, that freezes for 1.5 seconds.
  - Kraken: hits everybody around it like the Hydra, and steals 100% of its damage as life.
  - Tempest Lord: shoots 1.8 times as far as other magic NPCs (396 units, and stands at 360), and steals 75% of its damage as life.

  Balance (the same test): the first seven need about level 73, the last seven about level 83 to 87. Even at level 99 the last seven cost
  this player more than half of its health.
- Sea monsters are a race: NPCs of water (and the sailors that the Tide Warden calls: lava) from the bottom of the sea, drawn in dark sea colors with coral and eyes
  that glow green. They live nowhere: the quest
  Forty Paces calls them (see Quests), and they do not respawn. They are the Tide Warden, the Drowned Sailors, the Deep Crawlers and the Tide Brutes.
- An NPC has one level, the number in its label. It is no level in an element and has nothing to do with XP. It says roughly how hard it is to defeat, also for a player who keeps away from it
  and uses the right element and combat style: a slow NPC has a lower level than a fast one with the same stats. Its health and damage do
  not follow from it: those are set per type. It has no maximum: level 99 is only the highest for players. A boss for a group has
  a level far above that, because it is very hard or impossible for one player: the Dragon 120, the Eldergrove Ancient 250 and
  the Giant, that nobody can really defeat, 1000.
- All NPCs have 5% health regen by default.
- When the server starts, exactly one NPC spawns on every spawn tile of its type (see Map),
  in the center of the tile.
- Respawn: some time after an NPC dies, a new NPC of the same type spawns on the same spawn
  position (not where it died), with full health and at home, as at the start. This applies to
  every NPC type. The time follows from its level: 0.6 seconds per level, at least 5 and at most 60 seconds (the babies 5, a Goblin
  12, a Mountain Goat 24, a Kraken 55 seconds). The Dragon is the exception, because players defeat a boss many times in a row for its
  drop: always 15 seconds. The other bosses do not respawn like this (see Forty Paces and The Eldergrove Ancient). The Wizard never dies, and dead players do not respawn by themselves (see Health).
- Speed is in units per second. The default is 150, but it can differ per NPC type.
- Aggro range and leash range are in units (center to center). The defaults are 100 and 300,
  but they can differ per NPC type.
- Passive NPCs: some animals leave players alone. Their aggro range is so small that they only attack who (almost) touches
  them, or who hurts them: Crab, Crow, Turtle, Mountain Goat, Swamp Toad and Mammoth (and the babies of the Crab and the Crow). The Sea Lion guards
  only the ground close around it (60). Hunters (Wolf, Snow Fox, Snow Leopard, Shark, Frog, Harpy, Yeti) and the guards of the altars
  (Water Spirit, Hydra, Granite Golem) notice players from further away than the default, and the Dragon from 400.
- Bosses: the Dragon, the Tide Warden (see Forty Paces) and the Eldergrove Ancient (see The Eldergrove Ancient). They always give full XP (no repeat XP, see Experience and
  levels), and have their own group on the leaderboard.

Combat styles of the NPCs (see Combat styles); a baby has the style of the grown-up:

| Style | NPCs |
|---|---|
| ranged | Goblin, Frog, Crow, Snow Fox, Sea Lion, Mosquito, Swamp Toad, Harpy, Drowned Sailor, Dragon, Lava Serpent, Frost Archer, Giant Spider, Phoenix, Sea Serpent, Thunderbird, Wyvern |
| magic | Ent, Elder Ent, Frost Wraith, Water Spirit, Storm Spirit, Fire Imp, Fire Elemental, Deep Crawler, Basilisk, Siren, Djinn, Ember Wyrm, Forest Guardian, Inferno Titan, Tempest Lord |
| melee | all others: Wolf, Gollum, Lava Gollum, Giant, Yeti, Mammoth, Crab, Turtle, Shark, Leech, Bog Troll, Hydra, Mountain Goat, Snow Leopard, Mountain Troll, Stone Golem, Magma Golem, Granite Golem, Tide Warden, Tide Brute, Salamander, Cave Bear, Dire Boar, Marsh Crocodile, Griffin, Hellhound, Obsidian Knight, Ice Golem, Burrower, Sabertooth, Volcano Colossus, Mountain King, Frost Giant, Kraken |

### NPC specials
- Everybody sees the effects of a fight, drawn with simple shapes: flames on who burns, green bubbles around who is poisoned (more for
  every stack), a light blue ring around who is frozen, a grey-blue puddle with a closing ring under a player that NPCs slow, a red glow around an
  NPC while its bloodlust works, and red drops that flow from a player to an NPC that steals its life.
- Frost Wraith: the player it has aggro on (see NPC behaviour) moves 50% slower. Slows of several
  NPCs multiply: with two Frost Wraiths on you, you move at 0.5 x 0.5 = 25% of your speed.
  The slow ends when the Frost Wraith no longer has aggro on you (it returns home or dies).
- Giant: meant to be befriended rather than defeated. He guards the pass to the earth altar (see Frelyord): he is
  faster than a player (300) and chases every player within 200 units, so he meets them in the corridor, which
  he fills: nobody gets past him. He cannot leave the ground of the corridor and his niche, so he cannot be lured away. At home he stands
  beside the corridor and leaves it free. A player who wears the Giant's Ring (see Frelyord) is his friend: he never gets aggro on them,
  he does not hit them, and they walk through each other, so a friend gets past him also while he chases somebody else.
- Gollum and Lava Gollum: they swing slowly but hard: one hit of their attack (60 and 70) every 3 seconds instead of one a
  second, the first one as soon as they can reach their target. The time since the last hit keeps counting when the fight
  stops, so stepping away and back neither avoids a hit nor causes an extra one.
- Lava Gollum: each hit also sets the target burning: 15 damage per second for 4 seconds, also after
  the fight ends. A new hit restarts the 4 seconds; burns do not stack. Burning is damage like any
  other (it restarts the regeneration delay).
- Yeti: hits like the Gollums: one hit of 80 every 3 seconds. Each hit also freezes
  the target for 1.5 seconds: it cannot move and cannot attack (it still takes
  damage). A new hit restarts the 1.5 seconds; freezes do not stack. A frozen ball is drawn with a
  light blue ring around it.
- Mammoth: a herd animal. When a Mammoth gets aggro on a player by itself (the player came within
  its aggro range of 30) or because a player hurt it, every Mammoth within 400 units of it (center to center) that is not
  chasing anyone gets aggro on that player too. Mammoths called this way do not call others in turn.
- Water Spirit: steals life: it heals by 100% of the damage it actually deals (not above its max
  health). Like XP, only damage actually dealt counts (see Experience and levels).
- Shark: bloodlust: it deals 75% more damage to a player whose health is below half their max
  health. This multiplies with the elemental bonus.
- Mosquito: a swarm, like the Mammoth herd: when a Mosquito gets aggro on a player by itself or because a player hurt it, every
  Mosquito within 300 units of it that is not chasing anyone gets aggro on that player too.
  Mosquitoes called this way do not call others in turn.
- Leech: steals life like the Water Spirit, but heals by 300% of the damage it actually deals.
- Swamp Toad: poisons. As soon as it starts fighting, and then every second while fighting, every
  opponent gets a stack of poison: 3 damage per second for 5 seconds, also after the fight ends.
  The time since the last stack keeps counting when the fight stops, like the Gollum hits.
  Unlike burning, stacks add up, to at most 5 (15 damage per second); a new stack then replaces
  the stack closest to running out. Poison is damage like any other (it restarts the regeneration delay).
- Bog Troll: regenerates at all times. While its regeneration delay has not passed (so also while
  fighting), it regenerates 3% of its max health per second (37.2); after the delay its normal 5%
  applies. A player who deals less than 37.2 damage per second cannot kill it.
- Mountain Goat: a herd like the Mammoths: a Mountain Goat that gets aggro by itself or because a player hurt it calls the
  Mountain Goats within 150 units. They live in pairs.
- Stone Golem: hits like the Gollums: one hit of 110 every 3 seconds.
- Dragon: switches between fire and lava every 3 seconds, always, also when it is not fighting; it starts as fire. Its
  label, its breath and the elemental bonuses follow its element; a projectile keeps the element it was shot with.
  It is ranged; its breath hits everybody who fights it: every 2 seconds it shoots one projectile with the full 120
  at each of them within its reach (its target and every player that damaged it; not split, like the Hydra), with the elemental bonus per target, and burns: 40 damage per second for 4 seconds
  (a new hit restarts the burn). It shoots twice as far as other ranged NPCs: its projectiles fly 520 units, and it
  stands 460 units from its target; its leash range (800) is long enough for that.
- Hydra: many heads. Its swing is no fan but goes all around it: everybody within its reach takes its full attack.

### NPC behaviour
- Home: the spawn position. An NPC at home stands still.
- Aggro: when a player comes within the aggro range of an NPC (see the table), the NPC runs to
  that player in a straight line. With several players in range, it chases the nearest one,
  and keeps chasing that player even when another one comes closer.
- A player that stands completely still (velocity 0) does not make an NPC start chasing it: it is not in anyone's
  aggro range until it moves (against training while away from the keyboard). A chase or a fight that has started goes on
  when the player stands still. A player that hits an NPC is chased by it, also when the player stands still. The sea monsters of the attack on
  the village (see Forty Paces) are an exception: they also come for a player that stands still.
- It stops when it touches the player. It attacks as soon as it can reach the player (see Combat styles).
- Leash: when the chased player is further away from the NPC than its leash range (or died or left),
  the NPC runs back to its home in a straight line.
- An NPC that is stuck on its way home (behind terrain or another ball: it comes no closer to home for 1 second) is gone,
  and is back at its home right away, as a new NPC with full health, like after a respawn. It is no kill and gives no XP.
  NPCs that do not respawn (of quests, like the sea monsters) instead stand still and try again every 2 seconds.
- While running back it does not ignore players: a player within its aggro range is chased again (not while it evades,
  see Evading).
- Home again after a fight, it forgets who fought it: they get no kill, drop, bounty or quest progress when it is
  defeated later, unless they hit it again.
- Running back does not heal; health only comes back through normal regeneration.
- Like players, NPCs regenerate while moving (chasing or running back).
- An NPC walks on every terrain a player can walk on, not only on the terrain of its spawn tile; only the gates of the
  town keep it out (see Starter town).

### Evading
- Against cheesing (hurting an NPC from a place where it cannot hurt back): an NPC that takes damage while it deals
  none and moves less than 30 units for 3 seconds evades. The 3 seconds start at the first damage it takes; dealing
  damage (a hit, or a projectile that hits), shooting (a ranged or magic NPC shoots only with a clear shot, so a shot
  that misses was dodged: that is a good player, not cheese) or moving 30 units from where they started ends them.
  Every hostile NPC does this, also the sea monsters and the Tide Warden.
- An evading NPC goes home and cannot be hurt: projectiles fly through it, swings do nothing, and burning and
  poison on it are gone. It chases nobody until it is home, also not who comes within its aggro range. Who fought it gets
  no kill and no XP for it later (it forgets who fought it). Everybody sees a blue circle around it.
- Home again, it has full health, and can be fought as usual. An evading NPC that is stuck on its way home (it comes
  no closer for 1 second, like under NPC behaviour) is put at home right away, with full health: the same NPC, not a
  new one.

## Start of the game
1. The player sees the title screen: the name of the game (Prymoris) big in the middle, with three buttons:
   - Log in: a form for the name and the PIN of an existing account.
   - Create account: a form for a new name and a new PIN, which must be typed twice.
   - Play as guest: plays right away, without a name or a PIN (see Guests).
   The forms have a Back button (Escape does the same). Why joining failed and "Lost
   connection to the server." show below the title. After playing with an account its form to log in
   is shown, filled in; after playing as a guest the three buttons.
   The title screen is dark and medieval: a castle at night with a moon, burning torches and embers,
   drawn in code, with gold blackletter text and buttons like wooden planks with iron nails.
2. After joining they appear in the world. The first time somebody plays in a browser, as a guest or with a new
   account (not after logging in), the menu (see Menu) is folded out then, everything else is dark, and a big arrow points
   at the i (how to play), with a text below it (next to it on a low screen). Nothing else works, also not the keys, until the player clicked the i. The browser
   remembers that, so it comes only once (and never when the browser blocks storage).
3. A new character (a guest or an account) starts as earth in the starting zone, on the newcomer spawn (see Map), in the
   center of that tile. An existing character continues where it was saved (see Characters and saving); characters from before there was a
   starting zone are done with it.

### The starting zone
- A clearing in the forest on the Driftmoor Coast, closed by forest except for one road. Outside the forest the road goes west and north around it to the south gate of Driftmoor, and no
  NPC but the babies attacks who stays on it; a side road goes to the coast. The road begins at the door of a small house and passes the newcomer spawn and the Wizard;
  in the clearing are a pond, ten small groups of trees and a small house north of the spawn (only decoration: nobody can enter it). A new character has two first steps:
  it defeats the Wizard here, and then talks to the Wizard in Driftmoor. The task list shows them (see Tutorial tasks).
- Until both are done:
  - who dies comes back on the newcomer spawn, not in the town;
  - the elemental spells and the recall spell do not show and do not work, also not near a Wizard. Trying to recall
    says "You can recall once you talked to the Wizard in Driftmoor.";
  - the Wizards have no shop and no teleport for the player: E talks.
- Until the Wizard is defeated, a player regenerates 3 times as fast (15% of max health per second), to train on the baby NPCs. In the
  battle with him neither the player nor the Wizard regenerates.
- The wall: until the Wizard is defeated, nobody can walk past a wall across the road south of him, where it goes in between the trees. Nobody sees it, until the player comes within
  80 units: then it shows as the wall of a private battle (see Forty Paces). At that moment the Wizard calls (a speech
  bubble): "Sorry, can't let you leave yet. Talk to me first!", once every time the player comes near. On a small screen, where he is out of view, the
  bubble stays at the top edge.
- The Wizard of the starting zone looks like every Wizard. E talks to him: he welcomes the player, explains the combat triangle
  (with its picture, and the keys of the styles), and does not let the player go before it
  proved itself by defeating him. The player accepts the fight, or not yet.
- The battle is private, in a copy of the starting zone that nothing can leave, with only the player and the Wizard. It goes there and
  back with a black screen, as in Forty Paces.
  - The player begins 350 units north of the Wizard, further than anyone can shoot; it is put there while the screen is black.
  - The Wizard is level 10 in fire, with 500 max health, 3 attack, speed 150, no armour and no health regeneration. He chases the player through the whole clearing.
  - Every 6 seconds he goes on to the next combat style: melee, ranged, magic, and again.
  - Damage to him gives 3 times the usual XP.
  - A new character (always earth) that only attacks, without dodging, loses in every combat style. It can win with ranged or magic: walking
    sideways while he shoots, so his projectiles miss, and running from him while he fights in melee, with a shot now and then (tests play this out with earth, the element every new character has).
  - Lost (the player dies): below "You died." shows "You died to the tutorial boss! Level up a bit by fighting other mobs or just play better!"
    and the combat triangle again, with its picture. It starts again on the newcomer spawn and can try again as often as it wants.
  - Won: the player has full health, and the Wizard tells it to follow the road to Driftmoor and to talk to him again there. When
    that talk is closed the player goes back.
- From then on the Wizard of the starting zone is gone for that player, and so is the wall. It can walk in and out as it likes.
- Who dies after that, before it talked to the Wizard in Driftmoor, sees below "You died.": "Stay on the road! The road to Driftmoor is dangerous!"
- The first talk with the Wizard in Driftmoor first explains the elements, with two pictures: the circle with the +50% bonuses, and the rows
  with the +25% bonuses. Only after that its elemental spells and the recall spell appear, and he explains that he can change its element and
  what the altars are for. Who closes the talk before the spells appear can start it again. From then on it comes back in the town when it dies, the Wizard has his shop, and the tasks "Explore the world" begin.
- When that talk is over after the spells appeared (also when the player closes it or walks away), the screen gets black and "Choose your own adventure"
  shows for a few seconds, in the letters of the title screen. Then the progression board opens (see Progression). This happens once per character.

## Elemental spells
- The 7 elements a player can switch to are called elemental spells (keys 1 to 7).
- Every spell starts locked: a player cannot switch to a locked spell. Trying it (its key or a click on it) shows
  "Change your element at the Wizard." (like a job message); the key or a click of the active element shows nothing.
  Their random start element stays active even though it is locked.
- A player unlocks a spell for good at the altar of its element (see Map): their ball touches the stone (distance at
  most their radius + 18 + the contact tolerance) and stands still there, without taking damage, for 1.3 seconds
  (ALTAR_UNLOCK_MS, as long as the lock grows in its animation). It starts when they touch the altar without holding a
  movement key. Walking (holding a movement key, even against the stone), any damage or no longer touching the altar
  stops it: the spell stays locked, the player sees "Stand still at the altar, without taking damage, to unlock its
  spell." and it starts over from 0 once they stand still against it again. Unlocked spells stay unlocked for good,
  also after dying (see Characters and saving).
- The Wizard: a friendly NPC that stands in the center of the wizard spawn tile (see Map; in
  Frelyord 4 tiles above the player spawn). Every wizard spawn tile gets one.
  It does nothing: it does not move, cannot be fought and has no
  level. It blocks movement like any NPC (radius 10). While a player is within 50 units of it
  (center to center), all their spells are unlocked for as long as they stay there; walking away
  locks the spells they did not unlock at an altar again (the active element stays active).
  "Wizard" is not allowed as a player name.
- Teleporting: while a player is within 50 units of a Wizard (center to center), pressing T
  teleports them to the other map, on the player spawn of that map (center of the tile), but only
  once they have unlocked teleporting: it starts locked, and using a teleport scroll (see Wizard's
  shop) unlocks it for good (saved with the character, also kept when dying). Pressing T near a
  Wizard while it is locked shows "Buy a teleport scroll from the Wizard first." (like a job
  message), or "Click the teleport scroll in your inventory first." when they have one. Characters that were in Frelyord when teleporting became locked got it unlocked for
  free, so nobody was stuck there. There is no cooldown. Health, XP, spells and the active element stay as they are. NPCs that had aggro on
  the player lose it (as when the player left).
- Recall: a spell every player has, on every map, on key B (a new character only after its first steps, see The starting zone). The player stands still for 3 seconds and
  slowly turns white (everybody sees it). Completely white, they are teleported to the player spawn of the
  starter town, also from the town itself. Walking (holding a movement key) or taking any damage stops
  it: the player has its own colors again and has to start over. Pressing B again during a recall does
  nothing. There is no cooldown, and it needs no Wizard and no teleport scroll. As when teleporting,
  health, XP, spells and the active element stay as they are, and NPCs lose their aggro.
- Wizard's shop: E within 50 units of a Wizard (center to center) opens the shop (E picks the
  nearest of the Wizard and the job things in range, see Jobs). The shop is a panel in the middle of
  the screen, in the style of the stats panel, with one row per article: its picture, its name and
  its price in coins. Opening it also opens the inventory screen. E or Escape closes it, and so
  does walking further than 50 units from the Wizard.

  | Article | Price | |
  |---|---|---|
  | Health potion | 100 | as many as you like |
  | Teleport scroll | 1,000 | once per character; afterwards its row shows "Sold" |
  | Driftmoor Shell | 500 | only for who finished Forty Paces ("Locked" before that) and has none, also not in the bank ("Owned") |

  - Clicking a row buys one: the coins are taken and the article goes into a free inventory slot.
    The server checks that the player is near a Wizard, has the coins, a free slot and, for the
    scroll, never bought it before (dropping it unused does not count). Otherwise nothing happens and the player is told why (like a
    job message): "Not enough coins.", "Your inventory is full." "You can only buy the teleport
    scroll once.", "You already have a Driftmoor Shell." or "Only who finished Forty Paces can buy a Driftmoor Shell."
  - Hovering over a row with the mouse shows a tooltip with what the article does (also when sold):
    - Health potion: "Drink it to heal 20% of your max health. You can drink one every 3 seconds."
    - Teleport scroll: "Use it to unlock teleporting for good: press T near a Wizard to go to the
      other map."
  - Health potion: clicking it in the inventory (without Shift) drinks it: it heals 20% of the
    player's max health (not above the max) and is gone. After drinking, the next potion can be
    drunk 3 seconds later; clicking one sooner shows "You can drink another potion in a moment.".
    During those seconds every potion in the inventory is shaded, with the seconds left on it; the
    shade shrinks clockwise.
    At full health it is not drunk: "You are already at full health.". It can be drunk while
    fighting. Healing does not restart the regeneration delay.
  - Teleport scroll: clicking it in the inventory uses it: teleporting is unlocked for good and the
    scroll is gone. Who drops it without using it can buy another.
  - Shop articles are worth nothing at the deposit objects of the jobs. The health potion is drawn
    as a small round red flask with a cork, the teleport scroll as a rolled-up parchment with a
    purple ribbon.
- The Wizard is drawn seen from above: a purple robe, a wide dark blue pointed hat with a yellow
  star on top, hands, and a staff with a light blue orb held forward. Its label is just "Wizard"
  (no level), white with a dark border.

## Names
- A name cannot be empty (leading and trailing whitespace does not count).
- A name is at most 16 characters.
- NPC names (see NPCs, the Wizard, the job NPCs, the Banker, the Shopkeeper and the Captain) are forbidden as player
  names, in any capitalization (so "goblin" and "GOBLIN" are not allowed either). A character that already had such a
  name before the NPC came keeps it.
- Duplicate names are not allowed. The check is case-sensitive: "Alice" and "alice" are both allowed.
  A name belongs to the character that first used it (see Characters and saving); only one
  player at a time can be in the world with a name.

## Characters and saving
- An account is a character with a name and a PIN. Creating an account makes a new character; with a
  name that exists already it is refused with "This name is already taken.". Logging in needs the PIN
  of that name: with another PIN it is refused with "Wrong PIN.", and with a name that has no account
  with "There is no account with this name." (logging in never creates a character). The name of an
  account stays claimed for good, until the account gets another name.
- Changing the name: while playing, to any name a new account could get. The character plays on under its
  new name right away, and logs in with it from then on. Its old name is free for others.
  What it wrote and voted on the dev board goes along. The account of a developer cannot change its name.
- Changing the PIN: while playing; it needs the current PIN, and the new one twice. A wrong current PIN
  is refused with "Wrong PIN." and counts as a wrong PIN (see below).
- A PIN is 4 to 20 characters long; any characters are allowed (letters, digits, special
  characters). It is case-sensitive and is used exactly as typed (whitespace counts).
  A forgotten PIN cannot be recovered.
- At most 10 wrong PINs per IP address in 5 minutes. After 10 wrong PINs from an IP address within
  5 minutes (for any names), logging in with an existing name from that address is refused with
  "Too many wrong PINs. Try again later.", also with the right PIN, until the oldest of those wrong
  PINs is more than 5 minutes ago. The right PIN does not count, and creating an account and playing
  as a guest are still possible.
- At most 20 new characters (accounts and new guests together) per IP address in an hour. More are refused with
  "Too many new characters. Try again later.". Logging in, going on as the same guest and making an account of a guest
  are always possible.
- When the character is already in the game (on another tab or device), logging in with the right PIN takes it over: the other one is saved and
  leaves the game, as when it closes the page (a match in the arena or a fight alone is lost), and goes to the title screen with "You are playing on
  another tab or device now.". Also when it was dead, and for a guest that plays on in another tab. A wrong PIN never disturbs who plays.
- A connection can be gone without closing (a phone that was locked or lost its network). The server asks every connection each 5 seconds
  whether it is still there; without any answer for 20 to 25 seconds the player is disconnected and saved, and can log in again.
  When a player comes back to the page, the client asks whether the server is still there; without an answer within 5 seconds the player goes
  to the title screen, as with every lost connection.
- Saved per character: the XP of every element, the elemental spells unlocked at altars (not the
  ones only available near the Wizard), the active element, the map, the position, the current
  health, the coins, the inventory, the bank, how far it is in its quests and its tutorial tasks, its bounty (see Bounties), its arena rating, and what it explored of Frelyord.
- A character joining again gets back exactly what was saved. Max health and attack follow from
  the levels as usual. When the saved position is no longer valid (outside the map or on blocking
  terrain, e.g. after the map changed), the character starts on the player spawn of that map.
  Characters saved before there were two maps are in Frelyord. Characters saved on the map by its old
  name "world" are in Frelyord. What was saved while air was still called steam (XP, spells, the active element, the pet,
  armour) is that of air now. When the starter town grew
  (60 tiles to the west, 150 to the north), positions saved in the old town moved with it to the
  same spot.
- The total play time of every character, account or guest, is saved too: the time it is in the world, over all visits
  (not while it is dead and did not respawn). It goes along with a new name, and when a guest becomes an account. Only
  admins see it (see Admin).
- Also saved, for accounts and guests: when the character was created (for an account that began as a guest: when the
  guest was), and the IP address it was last played from (set at every login, not at a refused one). Only the last address
  is kept, and only admins see it (see Admin). It is empty for who did not play since this is saved.
- Saving happens when the player disconnects, every 30 seconds for every player in the world, and
  when the server shuts down.
- Dying: the character keeps its XP, its unlocked spells, its active element, its coins and its
  inventory; there is no other
  penalty. Its respawn (or next join) starts in the starter town on its player spawn (center of the tile) with
  full health.
  This is saved right away when it dies.

### Guests
- A guest gets a random free name, "Guest" and a number (e.g. "Guest 4821"), and a new character. It
  can do everything other players can. Accounts cannot have a name like that.
- The character of a guest is saved like any other, but without a PIN, so nobody can log in to it.
  The browser keeps a secret code instead: "Play as guest" in the same browser goes on with the same
  guest, also after dying. Guests that did not play for 30 days are removed.
- The page at the old address of the game (wowrs.fly.dev) takes the guest of the browser along to the new address, unless
  the browser has a guest there already.
- After 15 minutes of playing (all visits together) a panel in the top right corner asks the guest
  once to choose a name and a PIN. The game goes on meanwhile and keeps the keyboard until the
  player clicks in the panel. Later (or Escape) closes it; from then on a "Save progress" button
  in the same corner opens it again, also on next visits.
- The rules for the name and the PIN are those of a new account. Once saved, the player plays on with
  the same character under its new name, which is an account from then on ("Your progress is saved,
  Merlin."). The browser forgets the guest: the next "Play as guest" starts a new one.

## Stats
Every ball (player and NPC) has:
- **Max health** and **current health**
- **Health regen**: percentage of max health gained per second (see Health)
- **Armour**
- **Attack**
- **Active element**
- **Combat style**: melee, ranged or magic (see Combat styles)

Player stats:
- **XP** and a **level** for every element in every combat style: 21 in all ("fire melee", "fire ranged",
  "fire magic", ...), each derived from its own XP (see Experience and levels).
- **Element level**: the highest of the three levels of an element (used where a single level of an element is
  needed: the average level of quests and zones).
- **Total level**: the sum of all 21 levels.
- **Max health** = 65 + 5 x total level / 3, rounded down.
- **Attack** = 9 + 60% of the level of the active element in the active combat style + 20% of each of the two other
  combat styles of that element (not rounded). Example: fighting ranged with fire ranged 40, fire magic 20 and fire
  melee 10: 9 + 0.6 x 40 + 0.2 x 20 + 0.2 x 10 = 39. It changes right away when switching element or style.
- Health regen 5%, armour 0.
- A new character has 0 XP everywhere, so all 21 levels at 1: total level 21, max health 100 and attack 10. It starts
  with full health, in melee.
- The XP that characters had before there were combat styles became the XP of their melee (per element).

NPC stats are fixed per type and listed under NPCs: one element with a level (the other elements level 1), and a
combat style. Armour does nothing yet and is not shown.

## Experience and levels
- Every element has its own XP in every combat style (21 in all). A level follows from its XP with the RuneScape formula:
  total XP needed for level L = floor( 1/4 * sum over n = 1 .. L-1 of floor( n + 300 * 2^(n/7) ) ).
  Examples: level 2 = 83 XP, level 10 = 1,154 XP, level 99 = 13,034,431 XP.
- Level 1 is the lowest level (0 XP); level 99 is the highest (for players; NPCs have a level of their own, see NPCs). XP keeps counting above
  level 99, but the level stays 99.
- XP is earned in combat by players only (NPCs never gain XP): 1 XP per point of damage dealt,
  to the player's active element in its active combat style only.
  Damage does not have to be a whole number, so XP does not either.
- Only damage actually dealt counts. When more damage comes in than the target has health left,
  the attackers share the remaining health proportionally to their damage.
- Repeat XP (against killing the same NPCs over and over, or hurting them and letting them reset): every time a
  player killed the NPC of a spawn (it was one of those that fought it), or it reset after a fight with the player, the player gets
  10% less XP from the next one there: 100% from the first, 90% from the second, 10% from the tenth, and nothing after that. A reset is an NPC that goes home without dying after the player damaged it: it
  ran back home (leash), it evaded (see Evading), or it was stuck on its way home (see NPC behaviour). "The same NPC"
  is its spawn: the NPC that respawns there counts too, an NPC of the same type on another spawn does not. It
  ends 2 minutes after the last kill or reset there: then the player gets full XP again, and it starts anew. How much XP a player gets is decided at its
  first damage to the NPC since the NPC last reset, and then the player is told, for example "You killed this Goblin
  recently: you get only 90% of the XP and the chance of loot from it for 1 more minute." or "... you get no XP and no loot from it ...".
  The chance of loot (elemental armour and bones) gets less by the same percentage: first the player who gets the loot is chosen, as always, and then it only gets it with its own
  percentage; otherwise the loot is lost, and does not go to another player. So nobody gets more by fighting together. Kills, bounties and quests (also the Giant's Ring) do not get less.
  NPCs that do not respawn (of quests), bosses (see NPCs) and the baby NPCs around the starter town (not the Baby Giant) always
  give full XP and loot. A kill that counts for its bounty (see
  Bounties) ends it at once for all NPCs, for that player. It is kept per character (also when it leaves and comes
  back), but not when the server restarts.
- A level up raises max health and/or attack (see Stats). When max health goes up, current health
  goes up by the same amount (e.g. 50/100 becomes 55/105). A level up shows a popup (see Interface).
- Levels only go down with the debug key (see below). When max health goes down, current health
  is only lowered if it is above the new max (e.g. 105/105 becomes 100/100, 65/105 becomes 65/100).
- Debug feature: + (or =, the same key without Shift) raises the level of the active element in the active combat
  style by 1, - lowers it by 1. Its XP is set to the start of the new level. It stays within
  level 1 to 99. Holding the key repeats it. This does not work when the server runs with
  NODE_ENV=production.

## Health
- Every ball has health and a max health. You start with full health.
- A player's max health depends on their total level (see Stats).
- Health 0: the player dies and is removed from the world. Their view stays where they died, and the world
  there goes on; over it "You died." and a Respawn button show. The button puts them back in the
  game right away with the same character, in the starter town with full health, keeping their levels
  (see Characters and saving). There is no time limit. A dead player is still in the game: they can
  use the chat and the menu.
- Regeneration: after 3 seconds without damage, the health regen percentage (5% by default)
  of max health is gradually restored per second, up to the maximum. New damage restarts
  the 3 seconds. It is different before the Wizard of the starting zone is defeated (see The starting zone).
- Walking makes no difference: players regenerate while walking as while standing still.
- Health bar: below the ball. A ball that comes into view with full health has none. When health has been at max for 3 seconds, the bar fades
  out in 0.5 seconds and is then invisible. As soon as health drops below max, it is
  visible again immediately.
- Debug feature: U deals 20 damage to yourself. This does not work when the server runs
  with NODE_ENV=production.
- Debug feature: a button in the menu (no key) switches dealing 10 times more damage on and off, in every combat style; a message tells which.
  It is off again after a change of map, a death or leaving the game. This does not work when the server runs with NODE_ENV=production.
- Debug feature: Y heals you to max health. F switches walking 5 times faster on (with every
  slow still applied on top); pressing F again switches it off. Neither works when the server
  runs with NODE_ENV=production.

## Combat
- Players cannot move through NPCs or altars (see Collisions).
- Players and NPCs hurt each other with attacks: swings (melee) and projectiles (ranged and magic); see Combat styles.
  Touching each other does no damage.
- An attack of 10 is 10 damage per second: a swing deals it once a second, projectiles deal the part of it for the time
  between two shots.
- Elemental damage bonus: the attacker's active element against the target's active element
  increases the damage by 50%, 25% or 0%. This applies to players and NPCs alike, and per target
  when a swing hits several. XP follows the damage actually dealt, so a bonus also gives more XP.

  | Element | +50% damage against | +25% damage against |
  |---|---|---|
  | fire | ice | earth, air |
  | ice | earth | air, lava |
  | earth | air | lava, nature |
  | air | lava | nature, water |
  | lava | nature | water, fire |
  | nature | water | fire, ice |
  | water | fire | ice, earth |

  The elements form a circle: each has +50% against the next one and +25% against the two after that. Against every other element (including its own) the bonus is 0%.
- Combat style bonus (see Combat styles): melee +30% against ranged, ranged +30% against magic, magic +30% against
  melee, by the style of the attacker and the style the target has now. It multiplies with the elemental bonus
  (fire melee against ice ranged: 1.5 x 1.3 = 1.95 times the damage), for players and NPCs alike.
- Armour (the stat) does nothing yet. The armour that a player wears against an element (see Equipment) lowers the damage from an
  opponent of that element, after the elemental bonus: damage x 100 / (100 + armour). So 5 armour takes off 4.8%, 25 takes off 20%, 50
  takes off 33% and 100 takes off 50%. Every point lets a player last 1% of its health longer, however much it has already. There is no
  maximum: the damage never gets to 0.
- Damage from combat restarts the 3-second regeneration delay, so nobody regenerates while being hit.
- A dead NPC is removed from the world. It respawns after a time that follows from its level (see NPCs).
- Players pass through each other and do not fight each other, except in the arena (see Arena).

## Combat styles
- Every player fights in one of three combat styles: melee, ranged or magic. Z chooses melee, X ranged, C magic
  (other keys can be chosen, see Controls). Its level per element is its own (see Stats). The style is saved with the
  character.
- Melee: a click with the left mouse button on the game (not on a window or a button) is a swing with a sword in the
  direction of the mouse pointer. While the button is held, the player keeps swinging every second.
  - At most 1 swing a second; a click before that does nothing (holding the button swings as soon as it can again).
  - A swing hits everybody in a small fan: 45 degrees wide, up to 40 units from the middle of the player. Who is in it
    with any part of its ball is hit. Terrain and obstacles that stop projectiles stop a swing too.
  - The more targets a swing of a player hits, the less it does to each of them: one takes the full attack, two take 85%
    each, three 70%, and four or more 60%. Who it does not hurt (friendly, shielded, evading, ...) does not count. The
    same goes for players in the arena.
  - Swinging does not slow the player down.
  - An NPC that is hit fights the player like one hit by a projectile (see below).
  - Swinging stops a recall and the unlocking at an altar, and is not possible when shooting is not (see below), or while frozen.
- Ranged and magic: while the left mouse button is held down on the game (not on a window or a button), the player
  shoots projectiles at the mouse pointer. Melee NPCs fight a player with ranged or magic as usual.
  - Ranged: small, quick projectiles (radius 3, speed 700), 4 a second, that fly to 260 units from the middle of the
    shooter.
  - Magic: large, slow projectiles (radius 9, speed 300), 1 a second, that fly to 220 units from the middle of the
    shooter.
  - Every projectile deals the attack times the time between two shots (ranged: 0.25 x attack, magic: 1 x attack),
    with the elemental bonus, the style bonus and the elemental armour of the target: shooting deals as much damage
    per second as melee. The element and style are those of when it was shot.
  - It hits the first enemy it touches and is gone: for a player a hostile NPC that does not spare it (not the Wizard,
    not a job NPC, not the people of the quests), for an NPC a player. Players do not hit players and NPCs do not hit
    NPCs; others fly through, and so does who cannot be hurt now (the Tide Warden behind his shield). It is stopped by everything round that blocks (altars, boards, objects, landmarks) and by
    terrain that blocks players, except water and lava: it flies over those. The gates of the town stop it too (see Starter town).
  - A projectile flies over every terrain that does not stop it, and hits on every terrain: a player can hit an NPC
    on another terrain, and an NPC a player.
  - Who walks is hit where it is at that moment, also between two ticks of the server: what touches it on the screen
    hits it. The same goes for fire bullets and the bullets of the Eldergrove Ancient.
  - While shooting (holding the button with ranged or magic) the player walks 30% slower; this adds to other slows.
  - An NPC hit by a projectile of a player is in a fight with that player: it chases it, also from outside its aggro
    range, and counts the player as one who fought it (kills, XP, drops). The same goes for an NPC that a player
    hits with a swing, when the NPC is not chasing anyone yet. The ranges are within every leash range, so
    an NPC can always come for who shoots at it.
  - Shooting stops a recall and the unlocking at an altar, like walking. It is not possible during the black screen
    of a private battle, with the free camera, or while dead.
- NPCs: every kind of NPC has a combat style (see the table under NPCs). Melee NPCs run at their target and swing at it
  as soon as it is in reach: once a second with their attack, or every few seconds with their full hit (Gollums, Yetis, ...).
  Their swing is the same fan, and reaches 30 units beyond their edge, like that of a player. It hits every player in it with
  its full attack, however many there are.
  What happens on a hit (burning, freezing, life steal, bloodlust) happens for each player it hits.
  Ranged and magic NPCs chase their target until it is within their shooting distance (ranged 230, magic 200, middle to middle), stand
  still there and shoot at the place where the target is (it can step aside). Only with a clear shot: when their projectile,
  as wide as it is, would reach the target without terrain or an obstacle stopping it. Without one (the target stands just
  behind a corner) they do not shoot and keep coming closer until they have one: ranged 4 projectiles a second, magic 1,
  of the same size and speed as those of players. An NPC that hits every few seconds (Gollums, Yetis, ...) shoots one
  projectile per hit with its full attack instead. What happens on a hit happens when its projectile hits (burning,
  freezing, poison, life steal, bloodlust). A ranged or magic NPC that is touched by its target
  keeps shooting. The Hydra (that swings all around) is melee; the Dragon shoots at each
  player that fights it (see NPC specials).
- Everybody sees the swings: a fan that lights up in the color of the element, with a sweep through it (for players of a sword). Who swings
  looks in that direction.
- Everybody sees the projectiles: ranged as a small streak in the color of its element, magic as a large glowing ball
  in the color of its element.

## Interface
- Name label: above every ball (player and NPC), its name followed by the level of its active
  element in parentheses, e.g. "Goblin (1)" or "Alice (12)"; for a player the level of that element in its active
  combat style. A player's label is white. An NPC's label is
  in the color of its element (that is how its element shows). All have a dark border, so they can be read
  on any terrain. The text is 16 pixels, at any zoom.
  - Labels are drawn over all balls and never cover each other. They also keep clear of health bars, speech bubbles
    and action hints. One that would cover something moves up to the first free place, at most two rows; a thin
    line then points to its ball.
  - Who gets a place first: the player itself (always at its usual place), who the mouse points at, who is in a fight
    (its health bar shows), other players, friendly NPCs, other NPCs; the closest first.
  - Without room for the name only the level shows, "(1)"; without room for that, nothing until there is. Pointing at a
    ball with the mouse always shows its whole label.
  - A label keeps its place as long as that is free, and glides to a new one. Popups (damage, XP) are drawn over the labels.
- Action hint: when E does something where the player stands, a small tooltip above the player's own
  name tells what (only that player sees it): white text on a dark semi-transparent background. It
  names what E acts on, the nearest one when there are several:

  | Near | Hint |
  |---|---|
  | a job NPC | "Press E to talk" |
  | a person or a place of a quest | e.g. "Press E to talk", "... knock", "... search the ship" |
  | a Wizard | "Press E to shop" |
  | a work spot | "Press E to fish", "... chop trees", "... smelt", "... cook", "... saw ice", "... brew" |
  | a supply object | e.g. "Press E to take malt" |
  | a deposit object | e.g. "Press E to hand in logs" |

  It also shows when E would only tell what is missing (a level, an item, ...). There is no hint
  while doing a job, while the shop or the line to type a chat message in is open, at a stump or a
  work spot someone else is using, and at ore rocks (mining starts by running into them, not with E).
  Near a Wizard a second tooltip above it tells what T does: "Press T to teleport". It is greyed out as long
  as teleporting is locked (see Elemental spells).
  Coin popups and speech bubbles above the player's own ball go above the hints.
- Elemental spells: at the bottom center of the screen, the 7 elemental spells are shown (in the order of their keys, see Elements) as balls
  with a radius of 40, in the color of their element. Inside each ball, from top to bottom: the
  symbol of its element (the same as on its altar) on a small round grey stone, and its key.
  They have a white border; the active spell has a wider white border. A thin black outline
  surrounds the white border. A spell the player cannot switch to right now (locked, see Elemental
  spells) is drawn darker, with a small yellow padlock in the ball above the key.
- Combat style: left of the elemental spells, in a column, three small round buttons (radius 18), from top to bottom a sword (melee),
  a bow (ranged) and a staff (magic), with their keys (Z, X and C) left of them. The bow is exactly as high as the spells; the active one has a wide
  white border. A click on one is the same as its keys.
- Matchups: in every elemental spell but the active one, small, right of the lock and the key and halfway
  between them in height, stands how the active element
  does against it: green "+50%" or "+25%" when the active element deals that much more damage to it, red "+50%"
  or "+25%" when it deals that much more damage to the active element. They change when switching element.
- Unlocking a spell at its altar: while the player stands still against it, its padlock trembles and grows to 5 times
  its size, over the other spells, as far as the unlock is; when it is stopped the lock is back at its normal size.
  When the spell is unlocked the lock bursts into pieces with a flash. Only then the spell is drawn as unlocked
  (it can be used right away). The spells the Wizard lends are unlocked without this animation.
- Recall spell: right of the 7th elemental spell, a small grey-blue ball (radius 18) with a "B" in it, with the
  same borders; its white border is wider during a recall.
- Stats panel: top left, on a dark semi-transparent background. Normally it is compact and shows
  only lines 1 and 3. In inspect mode it expands to all lines. From top to bottom:
  1. Health bar with the exact value inside in black, e.g. "50/100" (current rounded up).
  2. Health regen in green, in exact HP per second (e.g. "+2.5 HP/s").
  3. Attack in red.
  4. The combat style, e.g. "Style: ranged".
  5. Total level in white.
  The levels of the elements are not in it: those are below the elemental spells (see Inspect mode) and in the inventory screen.
- XP bar: when the player gains XP in an element, a purple progress bar appears below that
  element's ball in the elemental spells, with the current level of that element in the style that got it above it
  (e.g. "Ranged 5"). The bar shows progress within the current level, not total XP: the
  black text inside is XP earned since the start of this level / XP this level takes
  (e.g. 37/91 at 120 XP, since level 2 starts at 83 and level 3 at 174). At level 99 the
  bar is full and shows "MAX". The bar stays visible for 3 seconds after the last XP gain,
  then fades out in 0.5 seconds. Room for it is always reserved below the balls.
- Damage popups: who loses health shows how much for 0.8 seconds, as "-12" in red (with a black outline) diagonally above the right end of its health bar: NPCs
  and players alike, for everybody who sees them. All damage in the same tick is one number, and only health that was
  really lost counts. Damage over time (burning, poison, the super hot floor) is added up, and shown once a second,
  together with the next hit, or when it stops. The popup of a ball that died stays where it was.
- XP popup: XP the player earns (in combat, with jobs, ...) shows for 0.8 seconds as "+12" in purple a bit above its own name
  (above the hints and its speech bubble, when it has those). Only the player itself sees it.
- New damage on the same ball replaces its popup right away, also when that is not gone yet; so does new XP. Numbers are
  whole; less than 1 has one decimal. Popups never overlap: damage on balls close together
  moves up or down to the closest free place, and coin popups move up.
- Level up popup: when one of the player's levels goes up, a large text appears a bit
  above the center of the screen, e.g. "Fire ranged level 15!", in the color of that element
  (with a black outline for readability). It slowly rises 60 pixels over 2 seconds, stays
  fully visible for the first 40% of that time and then fades out. A jump of several levels
  at once shows one popup with the new level; several popups at once are stacked.
- Chat: one global chat for all players on both maps. The chat box is in the bottom left corner,
  about 380 pixels wide, in the same style as the stats panel. It shows 8 lines, the
  newest at the bottom; a long message wraps onto more lines. A message shows as "Name: text", the
  name bold in the color of the sender's active element when it was sent. In front of every line is the time it came in, small and grey, on the
  clock of the player ("14:05"; "28 Dec 14:05" when it was not today when the line appeared). Lines from before the chat had times have none. News that a player
  joined, left the game or died ("Alice joined the game.", "Alice left the game.", "Alice died.") is yellow. Every death of a
  player is told, also in the arena; not those of NPCs.
  - Enter opens a line to type in at the bottom of the chat box; Enter sends the message, Escape
    closes the line without sending. An empty message is not sent. While typing, keys do nothing
    in the game (moving, E, Tab, the spell keys, ...); the ball stops as when the keys are released.
  - The server decides: a message is at most 120 characters (leading and trailing whitespace does
    not count; longer messages are cut off), and a player can send at most one message per second.
    Sending faster shows "You are sending messages too fast." for 3 seconds (like a job message)
    and the message is not sent. The server adds the sender's name, so nobody can write as someone else.
  - The server saves the last 100 lines in the database (older ones are removed) and sends them to a
    player that joins, also after a restart. The lines that a player joined, left or died are saved too
    and count towards the 100.
  - The mouse wheel over the chat box scrolls up to read back those 100 lines (a thin scroll bar on the right
    shows where you are, and can be dragged). While reading back, a new message does not move the lines; scrolling
    down or sending a message goes back to the newest.
  - The lines are text: they can be selected with the mouse and copied (Ctrl+C, or the right mouse button), like
    text on a web page. The chat box lies over the game, so a click on it does nothing in the game. A screen of the
    game that lies over it (the shop, the bank, the inventory) hides it, except while typing.
  - A bar "Chat" on top of the box collapses it with a click, and expands it again. Collapsed only the
    bar is left, at the bottom, with how many messages of players came in since ("Chat (3 new)"; news
    does not count). Enter expands the chat to type. The browser remembers whether it is
    collapsed. The bar also works while the player is dead.
  - A small gear next to the arrow in the bar opens the window "Chat settings" (a second click closes it), with three check
    marks: show a message when players join or leave, when guests join or leave, and when somebody dies (a guest is who has a guest name; a guest that
    chose a name counts as a player). All are on at first, and the browser remembers them. Lines that are turned off
    are only hidden: they are back when the check mark is, and still count towards the 100.
  - A chat message also shows above the sender's ball for 6 seconds, as a speech bubble like those
    of the job NPCs, for everybody who sees the ball. A new message replaces the old bubble.
  - A message of another player plays a soft tick (see Audio).

### On a touch screen
- As soon as the player touches the screen with a finger (on a device with only a touch screen: from the start) the interface leaves room for the thumbs, and has buttons for what
  the keys do. A click with a mouse brings the normal interface back. Fingers and sticks: see Controls.
- The game is played with the phone held sideways. On a phone held upright the game asks to turn it.
- At the bottom, in the middle, one row: the combat styles, the elemental spells and the recall spell (a little house), without keys.
  The spells are about half as big; the matchup is at the bottom of each. The XP bar is a thin one with only the level in it ("Lv 12").
- Below the menu, on the right, three buttons: the inventory (the bag of its tab, in white outline), the quest log and the chat, with a red number for the messages since it was closed.
- In the bottom right corner a health potion with how many the player has, and its cooldown. A tap drinks one.
- In the bottom right, next to the potion (just above the spells where the screen is too narrow for both), only when they do something:
  - A large round button for the action key, that says what it does here ("Talk", "Fish", "Hand in logs"). It can be held, for the
    jobs that need that. During a job it goes on saying what it said.
  - "Teleport" near a Wizard, greyed out as long as teleporting is locked.
  - "Trade" when another player is within reach to trade, "Trade with Alice" when Alice asks.
- The action hints above the own name say the same without a key ("Talk").
- A tap on the stats panel turns inspect mode on, and off again.
- The chat is closed at first. Open it is at the top, between the stats panel and the menu, so the keyboard on the screen does not cover it, with the
  line to type in always there.
- The inventory is closed when the player comes into the game, and leaves room for the buttons on its right. The buttons of its views
  are left of the slots, and the slots are as large as fits on the screen. Open it lies over some of the spells.
- The Wizard's shop, the bank and the General Store are next to the inventory, each with a cross that closes it; the chat and the tutorial
  tasks make room for them. A bank that does not fit is on more pages, with buttons to turn them ("2/3"); an item can only be
  dragged to a slot of the page that shows. The window of a trade is next to the inventory too.
- A tap on an item or an article does what a click does, when the finger is let go; moving the finger (12 pixels) drags an item.
- Holding a finger on it (0.45 seconds) opens a small menu next to the finger, instead of the tooltip and Shift + click. It has the name, what the
  item does, and a button for everything that can be done with it:
  - In the inventory: "Drink", "Use" or "Wear", with the bank open "Put in the bank", with the store open "Sell for 30 coins"; and "Drop".
    While trading only "Offer" or "Take it back".
  - In the bank: "Take one" and "Take as many as fit". Worn: "Take off". In the shop: "Buy for 100 coins".
  - Where a tap does nothing (an item that cannot be used, an empty equipment slot, a level in the skills) a tap opens it too.
  - A tap next to it closes it and does nothing else. It closes by itself when the item is gone.
- The tutorial tasks are below the stats panel. Fingers on the list, other than on its bar, go to the game.
- Every window fits between the edges of the screen and scrolls inside when it needs more room, and leaves the buttons in the top right
  corner free. The buttons of the menu fold in again when one of them opens a window.
- The keyboard on the screen lies over the game. The windows and forms go to the part of the screen above it, without their
  title and tabs, and the field the player types in stays in sight.
- The map is as wide as its window and moves up and down under a finger; it opens at the place of the player.
- The "Save progress" button of guests is left of the menu, while the chat and the menu are closed.
- Texts name the buttons on the screen instead of the keys, everywhere: "Tap the round button at the fire". It counts for what people say, conversations,
  messages, the windows and the help, of which the topic "Keys" is "Controls" then. Answers in a conversation have no number or key.
- The settings have no tab for the keys.
- The game can be put on the home screen of a phone, with its own icon (a flame in a golden ring, drawn in code), and then opens
  without the bars of the browser, and on Android always sideways.

### Menu
- A button with three lines in the top right corner, on the title screen and in the game. Clicking it
  folds out two buttons to its left, a gear (settings) and an i (how to play); clicking it again folds
  them in. In the style of the title screen. The "Save progress" button of guests is below it.
  A trophy button opens the leaderboard (see Leaderboard), a medal with a star the progression board (see Progression), a folded map the map of the world (see World map),
  two heads the friends window (see Friends). A paw opens the pets window (see Pets); it is only there once the player has unlocked its first pet. A target opens the bounties window (see Bounties). A red number on the friends button counts the unread messages of
  friends and the friend requests waiting for an answer; while the menu is folded in, the menu button shows it.
  A Discord button (the Discord face) opens the invite to the game's Discord server, https://discord.gg/rZuHaUaJa3, in a new tab.
  For a developer in the game there is another button, a database, that opens the admin window (see Admin).
  Next to it, also only for developers in the game, an eye that turns the free camera on and off (see Free camera).
- Each of them opens a window in the middle of the screen; clicking its button again, the cross or
  Escape closes it. One window at a time. The game goes on behind it and keeps the keyboard, except
  while a slider is used.
- Settings has five tabs:
  - Sound: a slider from 0% to 100% for the volume of the music and the sound effects
    (see Audio). They work right away, start at 40% (music) and 60% (sound effects) and are remembered by the browser (not by the
    account). Letting go of the sound effects slider plays a sound to hear how loud it is.
  - Game: a check mark to show a popup when the player reaches a goal of the progression board (see Progression). It is on at first, and the
    browser remembers it (not the account). Turned off, the sound of the popup is gone too; the goals still count on the board.
  - Keys: every action with its key (see Controls). Click a key and press the new one; Escape or a click elsewhere cancels. If another
    action had that key, the two swap, so every action always has a key and no key does two things. A button sets all keys back.
    The keys of the debug features are only shown where the Debug tab is. The browser remembers the keys (not the account).
    Escape, Shift, Ctrl, Alt, the F keys and the arrows cannot be chosen.
  - Account: a guest can choose a name and a PIN here at any time, with the same rules as in the panel
    that asks for it (see Guests). An account can change its name and its PIN here (see Characters
    and saving). On the title screen it only says to log in first.
  - Debug: a button for every debug feature: get 10,000 coins and unlock all elemental spells for good (these have no key), walk fast on or off, 10 times more damage on or off, a level
    up or down, full health and take 20 damage. This tab is only there in the game, and not when the
    server runs with NODE_ENV=production (the debug features do not work there).
- How to play has two tabs:
  - Summary (opens first): mostly pictures, with as little text as possible, and only this: the circle of elements in which each
    is strong against the next (+50%), next to it a row for every element with the two that deal +25% to it and the two it
    deals +25% to, the combat triangle in which each style deals +30% to the next, and where to go at which average level:
    1+ around the town, 20+ the Driftmoor Coast, 30+ Frelyord, 40+ the mountains, and 60+ the final boss (the Eldergrove Ancient).
    It fits in the window without scrolling on a laptop screen.
  - Wiki: a list of topics. A click on one shows exactly how that works, with tables (all
    elements, jobs, altars, equipment and creatures); a link goes back to the list, another one to the next topic. The numbers come
    from the game rules. It does not give away the solutions of a quest, nor what is a secret: the pets, and the recipes of the skeletons at the Bone Pit. It names
    all solo bosses, the five skeletons and what they leave.
    The topic Equipment shows all talismans with the chance of one per bounty, and elemental armour with its drop rates, but leaves out the Giant's Ring.

### Tutorial tasks
- Right below the menu (below the "Save progress" button of guests, when it is there) a task list in the style of the
  chat box, only in the game.
- Only a new character has it, in its first steps (see The starting zone): the list "Prove yourself", with the task "Defeat the Wizard" (0/1). After that
  it is done (a green check mark, its text grey and struck through), and "Talk to the Wizard in Driftmoor" comes below it (1/2).
- After that talk the tutorial is over: the list is gone for good, and the progression board that opens then (see Progression) shows what there is to do.
- Per job the server still counts, from the first talk with its NPC on, how many items were made and handed in (at most 5): the progression board uses it.
- The title is a bar with a small arrow: a click collapses the list to only the bar, and expands it again (like the chat).
  The browser remembers whether it is collapsed. A click on it does not take the keyboard from the game.
- There is no reward. The server keeps the steps and the counts per job, and saves them with the character (see Characters and saving).

### World map
- The map button in the menu opens a window with a roughly drawn map of the starter town and the lands around it (the whole
  town map), like an old map in ink and soft colors: the land, roads, rivers and houses, with small trees, mountains and waves.
  The Fire Lands and the Lava Lands have ash and lava colors. It is made from the map data, so it changes along with the world. It fits on a laptop screen without scrolling.
- The window has two tabs: "Driftmoor" (the map above) and "Frelyord". It opens on the tab of the map the player is on
  (inside a house: Driftmoor; on the title screen: Driftmoor).
- Frelyord has to be explored: its tab shows only what the player explored, the rest is bare parchment; the explored
  land fades into it. Frelyord is cut into cells of 10 x 10 tiles; every cell whose middle is within 50 tiles of the
  middle of the player is explored, for good (not with the free camera). The server keeps it, and saves it with the
  character (see Characters and saving); characters from before start with nothing explored. Only the player itself
  gets what it explored. It is drawn like the Driftmoor map (with the fire lands in ash and lava colors), without names.
- A red pin shows exactly where the player is and moves along while the window is open; the point of the pin is the
  place. A dead player's pin is where they died. Below the map stands the name of the place: "You are here: Eldergrove".
- On the Driftmoor tab a player in Frelyord has no pin: "You are in Frelyord: see its tab." On the Frelyord tab a
  player that is not in Frelyord has no pin: "You are not in Frelyord now. Only what you have explored is on this map."
  On the title screen: "Join the game to see where you are." and "Join the game to see what you have explored."
- A gold mark with an exclamation mark shows where a quest can be begun (Forty Paces: Aldous on the cape), also for who has no high enough
  level yet. Pointing at it tells "A quest begins here". It is gone once the player has the quest: the map does not tell where to go next.
- Friends on the map: every friend that is in the game and alive is a green dot with its name beside it; a friend inside
  a house is at its door, like the own pin. Friends in Frelyord are dots on the Frelyord tab (also on parchment that
  is not explored), and on the Driftmoor tab in a line below it: "In Frelyord: Bob, Ann". The dots move along while the
  window is open (once a second).
- Developers (see Admin) also see all other players, as blue dots with their name (friends stay green), and those in
  Frelyord in the same line. This works on the real server too.
- Developers have a list above the map of what their free camera can watch (see Free camera).
- Developers also see the living Ancient Ents (see The Eldergrove Ancient) on the Driftmoor tab, as orange dots with their name. The server sends
  their places to nobody else.
- The server decides who sees whom: a player only ever gets where its friends are, a developer where everybody is.
- Names on the map: Driftmoor, its nine zones, and the Woodcutter, the Quarry, the Frozen lake and the seven crew jobs.
- The map does not give away the pirate outpost, the wreck (see Forty Paces) and the dragon's nest:
  it shows the land around them instead.

## Audio
- Every sound, also the music, is made in code (tones, noise and how loud they are
  over time), there are no sound files. Sound starts with the first click or key on the title screen (browsers only play
  sound after a click).
- A sound that could not play within half a second (the tab was in the background) is skipped.
- On a touch screen all sound stops while the game is not on the screen (another app, or a locked phone), and goes on when the player is back.
- There are two kinds of sound, each with its own volume in the settings (see Menu): music and sound
  effects. All other sounds below are sound effects.
- Music: calm and medieval (but not in a battle), a lute with a flute and a soft drone, with the echo of a hall. Outside the town
  other instruments join them or take their place: the lute plays most of the chords only in the town, the meadow of Frelyord, the four lands next to the town and
  the battles. The other biomes have chords of their own sound, so they do not all sound like the same guitar. The title
  screen and the starter town have a slow dance in three (about 2.5 minutes), with only the lute, flute and drone; Frelyord has a slower,
  lonelier tune (about 3 minutes), where a fiddle answers the flute, for the meadow in its middle. Every zone, on both
  maps, has its own tune (2 to 3 minutes):
  - the Driftmoor Coast: a lament that sways like the sea, mostly on a fiddle;
  - Eldergrove: flowing and a little mysterious, with a harp and now and then a fiddle;
  - Stonecrown: a firm, dark march, with a horn and a drum;
  - Frostpeak: very slow and empty, long high notes on bells and a flute over a few plucked strings of a lute and a harp;
  - the Rocky Shore: a rough song of sailors that rolls like a ship, with a squeezebox that also holds the chords, a fiddle and a drum;
  - the Delta Marsh: low, slow and sultry, a pipe with a reed over the drops of a xylophone (bars of wood);
  - the Great Plain: wide and at rest, with pan pipes over long strokes of fiddles, and once a flute over a harp;
  - the Fire Lands: threatening and restless, five beats in a bar, with a reed and a fiddle over a xylophone and a deep drum;
  - the Lava Lands: heavy and slow, with a choir of low voices, a horn and the deep drum;
  - The Shattered Isles: clear and in waves, with a harp, pan pipes and small bells;
  - Mistmire: calls of pan pipes with much silence in between, over a choir far away;
  - The Thornwood: playful and sneaky, like its goblins, with a xylophone, a fiddle and a flute, and once the lute;
  - The Cinderfields: fast and hunted, a fiddle over short strokes of others, with the deep drum behind it;
  - The Ashen Peaks: gloomy and burned out, with a choir and bells;
  - Giant's Reach: heavy steps on the deep drum under horns, and a lute and a flute while he rests;
  - The Rimefrost: icy and lonely, a high fiddle and bells.

  The private battle in the fishing village (see Quests) has two tunes of its own: for the sea monsters a slow, threatening one with a drum,
  a horn and bells, and from when the Tide Warden comes until the player leaves the battle (and in the battle with the Wizard of the starting zone) a fast, heavy one (about 1.5 minutes) where the
  horn and the fiddle take turns over a drum that does not stop. They fade over right away and start again without a silence.

  The Eldergrove Ancient has a tune of its own too (about 2 minutes), for every player in its grove while it is awake: it begins with the notes of the tune of
  Eldergrove, but dark and heavy, with a drum that does not stop, bells, a horn, a fiddle and the harp of the forest. It starts right away, repeats
  without a silence, and goes back to the tune of the zone 4 seconds after the player left the grove or the tree is defeated.

  A tune starts again after 8 seconds of silence. Going to the other map fades over to its tune right away;
  walking into another zone (or out of one) does so after 4 seconds there, so the music does not keep
  changing along a border.
- Sounds of the own player play at full volume, in the middle. Sounds of other balls (players and
  NPCs) and of the world only play when they happen on the screen: the farther from the middle of
  the screen, the softer (half as loud at the edge), and they come from the left or right
  depending on where they are.
- A sound that would repeat quickly (getting hit, sawing, heating) plays at most once per 0.25
  seconds per ball (getting hit: per 0.5 seconds).
- Combat and progress (for every ball on the screen):
  - getting hit (health goes down): a dull thump;
  - an NPC defeated (it disappears): a short falling tone;
  - a fire bullet fired: a short rising hiss; a fire bullet hitting something: a small burst;
  - a level up (a player's level of an element goes up): a short rising tune of three notes;
  - switching elemental spell (a player's active element changes): a short sound of the new element: fire flares up,
    lava bubbles, earth thumps, nature rustles, ice tinkles, water drips, air puffs;
  - getting frozen (by a Yeti): a crack of ice.
- Only the own player hears:
  - an elemental spell unlocked at its altar, in time with its animation: a metal lock that rattles harder and higher
    in 4 steps while it is unlocked (no further when it is stopped), bursts when the spell is unlocked, and then a few
    bright rising notes;
  - elemental spells becoming available by the Wizard: a bell;
  - a recall: soft notes of a music box that climb for as long as it takes; they stop within a second when the
    recall is stopped;
  - teleporting (at a Wizard or with a recall): a whoosh;
  - dying: a low, falling tone;
  - opening or closing the inventory screen or the shop: a soft click; dropping an item: a thud;
  - buying in the shop: the coin jingle; drinking a potion: a gulp; using the teleport scroll: a chime;
  - a chat message of another player: a soft tick.
  - a message of a friend or a friend request: the same soft tick (see Friends).
- Jobs (only the own player): starting an attempt: a short tick; a success: a bright chime; a fail
  (also when the attempt stops): a dull low tone; getting items (the inventory gets more of an item):
  a pop; coins from handing in: a jingle of coins; a job message (why it cannot start, ...): a low
  buzz; a job NPC speaking: a short murmur.
- Minigames (only the own player): fishing, the bobber dipping: a splash; woodcutting, a good
  chop: a chop; mining, a hit: a clink of metal on rock; smelting, while the temperature rises: a
  roar of fire; cooking, while the meat is on the fire: sizzling, and a ding when it turns golden
  brown; ice sawing, while sawing on: scraping; brewing, a valve starting to whistle: a whistle,
  and a hiss for every release.
- Quests: news: a chime (only the own player); the Tide Warden that comes out of the sea: a low, swelling growl with a wave
  over it; his shield that comes and goes: a splash (for everybody, on the screen).
- The world (for everybody, on the screen): a tree falling (it becomes a stump): a creak and a crash;
  an ore rock mined (it becomes empty): a crumble of stones.

## Clicking a player
- A click on another player (on a touch screen a tap, on or just next to it) opens a small window next to it with the name and two buttons with
  an icon: Trade asks that player to trade, or accepts its request (see Trading), and Progression opens its board (see Progression).
  Such a click does not attack.
- Not in the arena or a private battle, and not where an NPC is under the mouse too: there it is an attack.
- A click next to it, Escape, or the player going out of sight closes the window.

## Controls
- The keys below are the defaults: the player can choose others in the settings (see Menu). Fixed are Escape, the mouse, Shift + click,
  the arrow keys, and the digits that choose an answer in a dialog. Everywhere the game names a key (hints, what people say,
  the spells, the help) it names the key the player chose. This file names the defaults.
- A key together with Ctrl, Alt or the Windows key does nothing in the game: that is for the browser.
- Move with W, A, S, D, or with the arrow keys (the same; they can be mixed).
- Space: drink a health potion from the inventory (the first one), the same as clicking it; nothing without one.
- T near a Wizard: teleport to the other map, once unlocked (see Elemental spells).
- B: recall to the starter town (see Elemental spells).
- E near a Wizard: open or close its shop; Escape also closes it (see Elemental spells).
- Click on an inventory slot: use its item (health potion, teleport scroll, Driftmoor Shell) or put it on (see Equipment).
- Click on a worn item in the equipment: take it off.
- E near the dev board, the news board or a boss board: open its window; E or Escape closes it (see Dev board, News board and Boss boards).
- E: the action key of jobs, their supply and deposit objects and job NPCs (see Jobs).
- Drag an item in the inventory: move it to another slot (see Inventory and coins).
- Shift + click on an inventory slot: drop its item (see Inventory and coins).
- Tab: open or close the inventory screen (see Inventory and coins).
- G: ask the nearest player to trade, or accept its request (see Trading).
- Q: open or close the quest log (see Quests).
- M: open or close the map (see World map).
- 1 to 9 in a dialog: choose an answer. E goes on when there is only one answer, Escape closes the dialog.
- Enter: type a chat message; Enter again sends it, Escape cancels (see Interface).
- Mouse wheel over the game: zoom in and out, not inside a house (see World and view).
- Mouse wheel over the chat: read back older lines. Click on its bar: collapse or expand it.
- On a touch screen (a phone) two thumbs play the game, at the same time:
  - A finger on the left half of the game is a stick for walking: its middle is where the finger lands, and pushing it walks
    in the closest of the eight directions of the movement keys, always at full speed.
  - A finger on the right half is a stick for attacking: as long as it is pushed, the player swings or shoots in that direction
    (any direction), like holding the left mouse button there.
  - A tap on the right half, without pushing the stick, is one attack with help to aim: at the closest NPC that the attack
    reaches in the active combat style and that can be hurt, with nothing in between that stops it. Without one it goes in the direction the
    player faces. It never aims at other players, so in the arena there is no help.
  - Two fingers zoom like the mouse wheel: apart zooms in, together zooms out. They zoom when they land within 0.3 seconds and closer
    together than half the width of the screen, or when the first one did nothing yet on the same half. Zooming never walks or attacks, also not with the finger that is
    left when the other one goes up; another finger next to that one zooms again. Next to a stick that is already pushed for longer a second finger does nothing.
  - A stick does nothing in the first 0.1 seconds after the finger landed, as it can still become a zoom. A push that is over before that is one attack.
  - A stick shows while it is held. Pushed less than 12 pixels it does nothing.
  - A finger on a spell, a combat style or an open screen of the game does what the left mouse button does there.
  - When the player dies, or a window or text field takes the keyboard, the sticks let go until a finger lands again.
- Players move with a velocity. Holding movement keys accelerates the ball towards its top speed
  in that direction: from standing still to the top speed takes 0.2 s. Releasing the keys slows it
  down to standing still in 0.2 s. Changing direction turns the velocity at the same rate, so the
  ball glides a little before it goes the new way. The top speed is 200 units per second;
  diagonal is as fast as straight.
- Slows (snow, bog, mudflat, Ents, Frost Wraiths) lower the top speed; a faster ball slows down to the new top
  speed at the same rate (0.2 s from full speed to standing still). Frozen: the velocity is 0 right
  away, and after thawing the ball accelerates from 0 again. After a teleport the ball stands still.
- Running into a wall or an NPC stops the velocity in that direction; along a slanted wall the ball
  slides on.
- NPCs do not accelerate: they move at their speed right away, as before.
- Switch elemental spell with keys 1 to 7 (only to spells that are not locked).
- Z, X, C: switch combat style to melee, ranged, magic (see Combat styles).
- Left mouse button on the game: a swing at the mouse pointer with melee, a shot with ranged or magic; hold it to go on. On another player: see Clicking a player.
- Click (left mouse button) on an elemental spell or the recall spell at the bottom of the screen: the same as its
  key. The mouse pointer turns into a hand over them. The open shop and inventory screen lie over the spells.
- Movement runs in fixed steps of 1/60 s, with the same code on the client and the server. Every
  step the client sends the movement keys held in that step, numbered. The server runs each step
  exactly once, in order. The own ball is predicted on the client (it moves right away): when a
  server state arrives, the client starts again from the server's position and velocity after the
  last step the server ran, and runs the steps the server has not run yet again. Only what the
  client could not know (an NPC in the way, a slow, freezing) causes a correction; a small one
  glides away in about 0.1 s, a large one (more than 60 units) jumps. The server still decides
  where every ball really is.
- The server never runs more steps than time has passed, plus at most 0.2 s of steps that arrived
  late, so nobody can walk faster. Steps that do not fit are dropped. When no steps arrive, the
  player's ball does not move.
- Other balls are shown a little in the past, so they move smoothly between server updates: about 0.1 s with a good
  connection, up to 0.2 s more when updates arrive unevenly. The client adapts this by itself. Other players move
  by the even rhythm of their own steps, not by when those steps reached the server; so an uneven connection of
  one player does not make it move in jerks for the others.
- Your own character faces the direction of the movement keys pressed last (also when standing
  still), not the direction it was drawn moving in. Other characters face the way they last moved. During a swing everybody faces
  its direction.

## Inspect mode
Hold I to inspect. Inspect mode is meant to be extended with more features later.
- While I is held: the stats panel is expanded, the level and XP bar of every element are
  shown below the element balls. Nothing fades while I is held.
- When I is released: the stats panel collapses, and all XP bars and level up popups
  disappear immediately (no fade). New XP and level ups after that are
  shown again as usual. Pressing I again shows everything again.
- Health bars are not affected by inspect mode.

## Inventory and coins
- Every player has an inventory of 28 slots (4 columns, 7 rows). One item per slot; items do not
  stack. The items come from the jobs (see Jobs), the Wizard's shop (see Elemental spells), quests and monsters.
  Shift + click on a slot drops its item (it is gone; this works for every item). Clicking a slot
  without Shift uses its item, if it can be used (health potion, teleport scroll). Hovering over
  an item with the mouse shows a tooltip with its name, and for an item that can be used what a
  click does: "Health potion: click to drink", "Teleport scroll: click to use". Every item is drawn in its slot as a small picture made of simple shapes.
- Dragging an item (pressing the mouse button on it and moving the mouse at least 8 pixels) takes it along with the mouse; the
  slot under it lights up. Letting go over another slot moves the item there; an item that is there comes in its place.
  Letting go anywhere else, or on its own slot, changes nothing. So a click on an item counts when the button is let go. It
  works the same with the shop, the bank or the General Store open. The order is saved with the character.
- Water Talisman: who wears it (see Equipment) deals 10% more damage with water, on top of the elemental
  bonus. It is
  drawn as a blue drop in a silver disc on a cord; its tooltip says "Water Talisman: 10% more water damage while you wear it. Click to wear".
- Fire Talisman: the same for fire: who wears it deals 10% more damage with fire. It is
  drawn as a flame in a gold disc on a cord.
- Nature Talisman: the same for nature. It is drawn as a green leaf in a wooden disc on a cord.
- Ice, Air, Earth and Lava Talisman: the same for those elements, so every element has one. They are drawn as a snow star in a dark blue disc, three gusts of
  wind in a white disc, a brown mountain in a disc of green copper, and glowing cracks in a dark brown disc. All talismans are worn as an
  amulet, so a player wears only one of them at a time.
- The only source of the talismans is finishing a bounty (see Bounties). Bosses do not leave them.
- The coin pouch holds the player's coins (a whole number, starting at 0). It does not take a slot.
  Coins come from handing in job items (see Jobs) and selling armour in the General Store and bounties (see Bounties), and are spent in the Wizard's
  shop and at the bank.
- Inventory screen: Tab opens and closes it, bottom right of the screen on a dark semi-transparent
  background. Three buttons at the bottom switch between its views, each with a picture and its name in a tooltip: the
  inventory (a brown loot bag), the equipment (a shield with a sword) and the skills (three rising bars). It opens on
  the view it had, but the shop, the bank and the General Store open it on the inventory.
- The inventory view: at the top the coin pouch (a gold coin and the number of coins, e.g. "1,234"), below
  it the 28 slots as square boxes. It is open when the player comes into the game; closed with Tab it stays closed, also after dying.
- Both are saved with the character (see Characters and saving) and kept when dying.
- Only the player itself is told its coins and inventory (not the other players), and only when
  they change.

### Equipment
- A player can wear one item in each of 9 slots: head, amulet, weapon, chest, shield, legs, hands, feet and ring. The
  items to wear now are the seven talismans (amulet), the Giant's Ring (ring), the elemental armour
  (head, chest, legs, hands and feet) and the boss items (see Boss items).
- Elemental armour: for every element five pieces, a Helmet (head), Armour (chest), Leggings (legs), Gloves (hands) and
  Boots (feet), e.g. "Fire Helmet". Every worn piece gives 1 armour against its element, which lowers the combat damage from
  an opponent with that active element (see Combat; a full set: 5 armour, 4.8% less damage). Burning, poison, fire bullets and the floor are not affected. Pieces of
  different elements can be worn together; there is no level needed to wear them. Its tooltip says e.g. "Fire Helmet:
  +1 fire armour while you wear it. Click to wear". Every piece is drawn in the color of its element with a
  lighter trim: a round helmet with a slit, a breastplate, two legs under a waistband, two gloves, two boots.
- Elemental armour drops from NPCs that respawn (not those of quests, like the sea monsters), only of their own element.
  When such an NPC is defeated it drops on average (its level) / 500 pieces: a level 5 NPC 1 in 100 times,
  level 50 1 in 10 times, level 500 always one; above level 500 that many pieces for sure, and a chance of one more for
  the rest (level 750: one, and half of the times two). Every piece is a random one of the five, for one of the players
  who fought the NPC (dealt it damage and are still on the map), chosen at random (less often with repeat XP, see Experience and levels), who is told so ("The Goblin dropped
  Earth Boots."). It goes into the inventory, or into the bank when that is full; without room in either it is lost, and
  the player is told so.
- An item only does something while it is worn, not in the inventory or the bank. A worn item takes no inventory slot.
- Clicking an item in the inventory puts it on; what was worn in that slot comes into its place. Clicking a worn item takes
  it off, into the first free slot; without one it stays on ("Your inventory is full."). With the bank open a click in the
  inventory puts the item into the bank, as always. A worn item cannot be dropped or put into the bank.
- The equipment view shows the slots like a body: in the middle head, amulet, chest, legs and feet, on the left weapon and hands, on
  the right shield and ring. An empty slot shows faintly what belongs there. In the two top corners stands the armour against each
  element: a dot in its color, the points, and how much less damage they give ("50", "-33%"). Its tooltip says it in words.
- It is saved with the character and kept when dying. Other players do not see it.

### Boss items
- Every boss can leave a special item of its own. They can be traded, banked and dropped, but not sold.

  | Item | Slot | Boss | Chance | What it does while it is worn |
  |---|---|---|---|---|
  | Tome of Fire | shield | Dragon | 1 in 200 | hits with fire and lava burn for 10% of their damage extra, over 4 seconds |
  | Warden's Shield | shield | Tide Warden | 1 in 80 | blocks a whole hit, once every 8 seconds |
  | Heartwood Bow | weapon | Eldergrove Ancient | 1 in 5 | ranged reaches 50% further (390) |
  | Borrowed Shell | chest | The Tide Hermit | 1 in 25 | below 25% health all damage is halved for 5 seconds, once a minute |
  | Stormcaller Staff | weapon | The Living Wire | 1 in 25 | a hit of magic jumps to a second enemy, for 40% of the damage |
  | Time Stopper | ring | The Stopped Hour | 1 in 25 | a deadly hit leaves 1 health, and nothing hurts for 2 seconds; once every 5 minutes |
  | Ramhead Maul | weapon | The Battering Ram | 1 in 3 | after 2 seconds without attacking the next melee swing does 50% more damage |
  | Rag Coat | chest | The Rag Dragon | 1 in 3 | burning and poison do half the damage |
  | Hollow Crown | head | The Old King | 1 in 3 | every defeated creature gives 3% more damage for 10 seconds, up to 15%; a new one starts the 10 seconds again |
  | Crawler Boots | feet | The Crawler | 1 in 3 | nothing slows, freezes or stuns the player |
  | Winter Feather | amulet | The Winter Bird | 1 in 3 | ranged hits make a creature 20% slower for 2 seconds; not a boss, and it does not add up |

- One of the players who fought the boss gets it, chosen at random, in the same way as elemental armour. The skeletons leave it more often, because they cost four bones.
- What every boss leaves is in the wiki, also of the skeletons and The Stopped Hour.
- With balanced levels in the arena they do nothing, like talismans.
- The times until an item works again go on when it is taken off or the player dies, and are saved.
- Tome of Fire: what still burns is not lost with a new hit, and the 4 seconds begin again. It gives XP like the hits. It goes out when the fight is over (the creature reset, or the player is gone or in the town).
- Warden's Shield: a hit is one swing, projectile, fire bullet or attack of a boss. Nothing else that hit does happens either (freezing, ...). Damage over time (burning, poison, the floor) goes through it.
  "Blocked" shows instead of the damage.
- Heartwood Bow: a creature follows a player who fights ranged with it 150 units further than its leash range, so it can still come for who shoots at it.
- Stormcaller Staff: it goes to the closest enemy within 80 units (from edge to edge) of the one that was hit, as a projectile that walls stop. It jumps once.
- Time Stopper: a shield of light shows during the 2 seconds.
- Crawler Boots: creatures, snow, bog, mudflats, water and the live wires do not slow or stop the player. Only its own shooting still does (30%).

### Forge
- At the anvil in the smithy (see Insides of houses) a player fuses pieces of elemental armour into one: E ("Press E to fuse armour") opens the
  forge window with the inventory. The furnace goes first where both are near. It is free: the pieces are the price, and they are gone. It never fails.
- Only pieces of the same kind go together (boots with boots), of any element, 2 up to a whole inventory at once. A fused item can be fused again.
  Worn items have to be taken off first.
- A fused item remembers how many pieces of each element went into it, and its armour follows only from that, so the order does not matter.
  - Every next point of armour against an element costs more pieces of it: point p costs p x p / 12 pieces, rounded, at least 1.

    | Armour | 1 | 2 | 3 | 5 | 10 | 14 | 20 | 30 |
    |---|---|---|---|---|---|---|---|---|
    | Pieces in all | 1 | 2 | 3 | 6 | 33 | 85 | 239 | 787 |

  - Up to 3 elements every piece counts whole. With 4 elements 3 pieces count as one, with 5 elements 6, with 6 elements 10 and with 7 elements 15. Also the first
    point: +1 against every element takes 12 pieces with 4 elements, 30 with 5, 60 with 6 and 105 with 7. An element with fewer pieces gives nothing.
    So 3 elements give the most armour in total: 99 pieces give 14 with one element, 2 x 11, 3 x 10, 4 x 5, 5 x 3, 6 x 1 or, with 7, +1 against a single one.
  - There is no maximum: the pieces get dearer, and armour never takes off all damage (see Combat).
- A fusion that gives less armour in total than the best of the chosen pieces has now is refused ("This gives less armour than you have now. Up to 3 elements
  in one item works best.").
- The forge window: a small panel in the middle at the top of the screen, "Forge". A click on armour in the inventory chooses it (golden border), and
  a click again leaves it out. For all that is chosen together (also for one fused item) a table shows how many pieces of each element are in it and the armour they
  give, the element with the most pieces first, and the total. Below it stands the picture of the result, or why it cannot be fused; the button "Fuse 3 items" makes it, in the first of the
  chosen slots. The server only does it when the result is what the window showed. E, Escape or walking away from the anvil (more than 60 units) closes it.
- It is called "Fused Boots", and its tooltip tells only the armour: "Fused Boots: +6 nature and +1 lava armour while you wear it. Click to wear". What is in it shows at the forge.
  It is drawn as its piece in slanting bands in the colors of its (up to 3) strongest elements, with a golden trim.
- It is worn, traded, banked and dropped like other armour. In the bank only exactly the same fused items stack. The Shopkeeper pays 30 coins for every piece that went into it.
  It does not count for the armour sets on the progression board.

### Skills
- The skills view shows a grid: a row for each of the 7 elements (its symbol in a ball in its color instead of its
  name) and a column for melee, ranged and magic (a sword, a bow, a staff), with the level in every cell, and the total
  level with the picture of the skills. The tooltip of a cell tells its name ("Fire ranged"), level and XP in this
  level. The active element and style are marked.

## Barracks
- The barracks are a house in the starter town (see Starter town). The Captain, a friendly person (radius 10) in a steel
  breastplate and a helmet with a red plume, stands behind a desk (see Insides of houses) and talks like the Banker (E: "Press E to talk").
  He gives bounties. A back door leads to the arena, and a board next to it has the settings of the arena (see Arena).

### Bounties
- A bounty is to defeat a number of NPCs of one kind. The Captain gives one on request; a player has at most one at a time.
- The player chooses how hard it is. The level of the NPC says for which it is; they overlap:

  | Bounty | Levels of the NPCs | Reward: of the health of the NPCs together, in coins | Chance of a talisman |
  |---|---|---|---|
  | Easy | 1 to 38 | 10% | 1 in 100 |
  | Normal | 30 to 61 | 10% | 1 in 25 |
  | Hard | 52 to 93 | 20% | 1 in 5 |

- All kinds of NPCs of these levels, on both maps, except bosses, the Giant and NPCs that do not respawn. How many live in the
  world (both maps together) decides what he asks:
  - Common kinds (at least 15): defeat 10 different ones. Every NPC counts once per bounty: one that respawned does not count again,
    and the player is told: "This Harpy already counted for your bounty. Look for another one."
  - Rare kinds (fewer than 15, such as everything from level 67 up): defeat 5, and the same one counts again when it has respawned. Only
    hard bounties are about rare kinds.
- He picks a random kind of the chosen difficulty of which the level is at most 5 above the average level of the player (over
  the seven elements, in its active combat style); when all are stronger, one of the weakest.
- Baby NPCs only for players with an average level below 20. A player that did not unlock teleporting to Frelyord only gets kinds of
  which enough live on the map of the town (10, or 1 of a rare kind).
- He says where they live (the two places of the map of the town and the place of Frelyord with the most of them), if each one counts only once, and that a bounty gives extra XP.
- A kill counts for every player that fought the NPC, like for the leaderboard. After the last one: "Your bounty is done!
  Collect your coins from the Captain in the barracks."
- Every kill that counts gives extra XP at once: 50% of the health of the NPC, in the active element and combat style.
- Every kill that counts also ends the lower XP and chance of loot of repeat XP (see Experience and levels) for that player, for all NPCs on all maps: also for
  the one it just killed, and from then on for one it is still fighting. A kill that does not count (another kind, one that already
  counted, or after the last) does not.
- The reward is for example 650 coins for Mountain Goats (normal), and 8100 for Krakens (hard).
  Talking to the Captain pays it, and he has a new one right away: never about the same kind of NPC as the one he just paid, whatever its difficulty
  (also when the player left the game in between).
- With the coins comes, with the chance in the table, one talisman: a random one of the seven, one for every element (see Inventory and coins), each as likely as the others.
  It goes into the inventory, or into the bank when that is full; without room in either it is lost. The Captain says so.
- A bounty cannot be skipped, only swapped for an easier one: a hard one for a normal or an easy one, a normal one for an easy one. An
  easy one cannot be swapped. It is never the same kind again, the kills so far are lost, and he always asks first.
- A bounty from before the difficulties is a normal one.
- The bounties window (see Menu) shows the kind, the difficulty, how far it is with a bar, where they live, the reward and the chance of a talisman; without a
  bounty where the Captain is. Its Highscore button opens the ranking Total bounties (see Leaderboard).
- How far it is also stands as the last line of the stats panel ("Harpies 4 / 10"; done: "Bounty: see the Captain"). It is saved
  with the character, and dying does not change it.

## Arena
- The arena is on the map of the town, behind the barracks. It is a regular hexagon of 44 x 38 tiles with its wall: an
  open field of sand without obstacles, closed by a wooden wall (2 tiles thick) without a gate. The south side lies
  against the north wall of the barracks. The back door of the barracks is the only way in and out.
- Projectiles do not pass its wall. Around it lies a strip of grass inside the wall of the town, so players can walk around it
  and look over the wall. It has no name above it.
- Fighting other players (PvP): players hurt each other only when both are in the arena. Everywhere else they walk through each other
  without a fight, as always. In the arena they also walk through each other.
  - Melee, ranged and magic all work, with the same bonuses as against monsters: elements, combat styles, talismans
    and elemental armour. A swing hits every player in it.
  - The fan of a swing is twice as big as elsewhere: it reaches 80 units instead of 40, and is as many degrees wide.
  - Nobody heals: health does not regenerate, and health potions do not work ("Health potions do not work in the arena."; the potion
    is kept). Outside the arena health regenerates again as usual.
  - Everybody fights with its own levels, or with balanced levels (see Arena settings).
  - A player that comes in cannot be hurt for 3 seconds, or until it attacks (a shot or a swing).
    Until then it has a shield of light around it.
  - After a hit of another player, nobody can leave for 5 seconds: the back door, recalling and the Driftmoor Shell do
    not work ("You cannot leave the arena within 5 seconds after a hit.").
  - Dying there costs nothing. The player respawns in the barracks, by the front door, with full health. It does not count
    as a death for the leaderboard.
  - Defeating a player gives no XP, coins or items, and no kill for the leaderboard. Who hit last is told "You defeated <name>!".
  - Who leaves the game in the arena comes back in the barracks, by the front door, with the health it had.

### Arena settings
- The arena board hangs in the barracks next to the back door ("Press E to open the arena settings"). Its window has two
  tabs: Settings (with the own arena rating) and Match history. E, Escape, its cross or walking away (more than 60 units) closes it.
- There is one arena, so the settings are the same for everybody. Any player at the board can change them, but only
  while the arena is empty. After a change the back door stays closed for 2 seconds, so nobody walks into a stake it
  did not see. When the server starts they are free for all with own levels.
- Three modes:
  - Free for all: everybody can walk in.
  - Duel: one against one, for a stake of 0 (the default) to 1,000,000 coins each.
  - Ranked: one against one, always with balanced levels and without a stake, for arena rating. Not for guests.
- Two settings for the levels: own levels, or balanced levels. With balanced levels all 21 levels of everybody count as 50
  in the arena (max health 1815, attack 59), everybody can switch to all seven elements, and talismans and elemental
  armour do nothing. A player keeps the same part of its health on the way in and out, and has its own levels again outside.
- The hint at the back door tells the mode, the stake and balanced levels: "Press E to enter a duel (stake 100 coins, balanced levels)".

### Duels and ranked matches
- Only the first two players can come in ("The arena is full: two players are fighting."). A duel needs the coins for the stake.
- The first one waits; it has not paid yet and can leave. When the second one comes in both pay the stake, get full
  health and stand opposite each other, 240 units apart. They cannot move, attack or be hurt during a countdown of 5 seconds.
- From then on nobody can leave: not by the door, recalling or the Driftmoor Shell. There is no time limit.
- Who dies or leaves the game loses. The winner gets both stakes, and is back in the barracks at the back door with full
  health; the arena is free for the next match. When both die in the same tick it is a draw: both get their stake back.
- When the server stops during a match it does not count, and both keep their stake. The same when a developer changes
  the character of one of them in the admin window. The debug features for damage, speed and healing do nothing in a match.
- Won coins do not count as Coins earned in the leaderboard.

### Arena rating
- A rating as in chess (Elo). Everybody starts at 1000. The expected score against an opponent is
  1 / (1 + 10 ^ ((its rating - own rating) / 400)); the rating changes by K x (score - expected score), rounded, where
  the score is 1 for winning, 0.5 for a draw and 0 for losing. Winning gives at least 1 and losing costs at least 1; it
  never goes below 0.
- The first 5 ranked matches are placement matches, with K = 60; after those K = 32.
- After the placement matches a player has a league, as in StarCraft 2: Bronze (from 0), Silver (900), Gold (1050),
  Platinum (1200), Diamond (1400) and Master (1600).
- There is no matchmaking: a player fights whoever comes in. There is no limit on ranked matches against the same player.
- The board shows the own league, rating, and matches won, lost and drawn. The leaderboard has the ranking Arena rating
  (Overall), with everybody that played its placement matches. It is saved with the character.

### Match history
- Every duel and ranked match that was fought to the end, of all players, the newest first, 10 per page: when, the mode with
  the stake, both players (in ranked matches with their new rating and the change), the winner and how long the fight took
  (without the countdown). The own matches stand out. They are kept for good and follow a character that gets another name.
- A free for all has no matches, so it is not in it.

## General Store
- The General Store is a house in the starter town (see Starter town). The Shopkeeper, a friendly person (radius 10) in a
  red shirt and a leather apron behind the counter (see Insides of houses), talks like the Banker (E: "Press E to talk"):
  "Welcome to the General Store. I buy armour: 30 coins a piece, whatever its element." with "Sell armour" and "Goodbye".
- "Sell armour" opens the store window with the inventory: a small panel in the middle at the top of the screen,
  "General Store", "Click armour to sell it: 30 coins each" and a "Sell all armour" button.
  - A click on a piece of elemental armour in the inventory sells it: it is gone and the player gets 30 coins, for fused armour 30 for every piece in it (a coin
    popup and the coin jingle, like handing in at a job). Its tooltip says e.g. "Fire Helmet: +1 fire armour
    while you wear it. Click to sell for 30 coins".
  - Only elemental armour can be sold, not the talismans, the Giant's Ring or any other item: a click on one says
    "I only buy armour." (Shift + click still drops an item.)
  - "Sell all armour" sells every piece of elemental armour in the inventory at once, 30 coins each; without any it says
    "You have no armour to sell.".
  - Worn items are not sold (they are not in the inventory).
  - E, Escape or walking away from the Shopkeeper (more than 50 units) closes it.
- Selling works only near the Shopkeeper (the server checks).

## Bank
- The bank is a house in the starter town (see Starter town). The Banker, a friendly person (radius 10) inside it (see
  Insides of houses), talks like the people of the quests (E: "Press E to talk").
- Without an account he offers one: "Open an account (500 coins)" costs 500 coins and gives a bank of 28 slots. Without
  the coins he says so and nothing happens.
- Items stack in the bank: every kind of item takes one slot, however many there are (no limit). In the inventory they do not stack.
- With an account he offers "Open my bank" and "Buy 28 more slots (2,000 coins)": 28 slots more each time, up to 140
  slots (5 times 28). Every time costs twice as much as the one before: 2,000, 4,000, 8,000 and 16,000 coins. At 140 that answer is gone. Without the coins he says so.
- The bank window: in the middle of the screen, "Bank" with the slots in use and all slots ("3 / 28"), a "Deposit all"
  button and the slots in rows of 14, each with the picture of its item and how many there are (from 10,000 as "10K", from a
  million as "1M"; nothing for one). The tooltip has the name, the exact number and what a click does. It opens with the
  inventory screen. A click on a bank slot moves one of its items to the first free slot of the inventory, Shift + click as
  many as fit; a click on an inventory slot moves its item to its stack in the bank, or to the first free slot when there is
  none (Shift + click still drops it); "Deposit all" moves every item that there is a stack or a free slot for. "Your bank is full." / "Your inventory is full." when there
  is no room.
- Dragging works in the bank as in the inventory (see Inventory and coins): to another slot of the bank moves the whole stack, and a stack
  that is there comes in its place. An item can also be dragged between the two: from the inventory to a bank slot (it
  goes onto its stack when there is one), and from the bank to an inventory slot (one item; with Shift held as many as
  fit). When the slot it is dragged to is taken it goes to the first free one.
- E, Escape or walking away from the Banker (more than 50 units) closes it.
- Every item can go into the bank. Items that do something (letters, the crate) only do it in the
  inventory. The letters and the crate of Forty Paces disappear, also from the bank, when their step of the quest is over (at the next
  time the player joins).
- A bank that was saved before items stacked gets its stacks when the character is loaded: each at the first slot that had the item.
- The bank works only near the Banker (the server checks). It is saved with the character and kept when dying, also
  for guests.

## Trading
- Two players can trade items and coins with each other, on every map that players share. Guests too. Not in the arena, in a
  private battle or before the Wizard of the starting zone is defeated ("You cannot trade here.").
- G asks the nearest player within 100 units ("There is nobody close enough to trade with."). It is told "Alice wants to
  trade. Press G to trade", and sees "Press G to trade with Alice" above its own name as long as Alice is within 100
  units and the request lasts: 30 seconds. G then accepts it: a request is answered before a new one is made. A player
  can ask once every 5 seconds ("You are asking to trade too fast.").
- Clicking a player and choosing Trade does the same with that player only (see Clicking a player). Too far away: "Come closer to Alice to trade.".
- The trade window shows both offers: up to a whole inventory of items, and coins. Clicking an item in the inventory offers
  it (it stays in its slot, with a golden border), clicking it again takes it back; so does clicking it in the own offer. Coins are typed.
- The trade is done when both players clicked Accept. Every change of an offer takes back both accepts, and nobody can
  accept for 2 seconds after it, so nobody accepts what it did not see. A gift is possible: one offer can be empty, not both.
- It is all or nothing. When one of them has no room for what it gets, nothing is swapped, both accepts are taken back and both are
  told who has no room. The slots of what a player gives count as room.
- While trading a player cannot use, move, drop, wear, take off, buy, sell or bank items, and E does nothing but close the window.
- The trade stops, without a swap, when one of them presses E or Escape or closes the window, loses health, dies, leaves the
  map or the game, or when they are more than 150 units apart. Both are told so.
- Not to trade ("You cannot trade that item."): the Unfinished letter and the Crate of the Grey Gull (they belong to a quest), the Driftmoor Shell
  and the Giant's Ring (who has none gets another for free), and the teleport scroll (it is bought only once: who
  gives it away could never unlock teleporting). Talismans and elemental armour can be traded. Worn items have to be taken off first.
- Coins from a trade do not count as Coins earned in the leaderboard.
- Both characters are saved together right after a trade, and the trade is written in the log of the server.

## Pets
- A pet is a reward for the highest level: level 99 in an element in all three combat styles (melee, ranged and magic)
  unlocks the pet of that element, 7 pets in all.
- A player has one pet at a time, or none. It chooses in the pets window (see Menu): a slot for every pet; a click on an
  unlocked pet takes it, a click on the pet it has puts it away. A pet that is not unlocked is grey, with what unlocks it
  below it ("Water 99 x3": 99 in all three styles). The chosen pet is saved with the character, also for guests. When the
  level of its element in one of the styles goes below 99 (only with the debug key), the pet is gone.
- The chosen pet is always there, whatever the active element is. Everybody who sees the player sees its pet.
- A pet is only to look at: nothing collides with it, it cannot be hit and it does nothing in combat, jobs or quests.
- It floats about 20 units behind its player and follows smoothly, catching up when the player runs away; standing still,
  it bobs up and down a little. It is not there while its player is dead.
- The pets are small (radius about 5), drawn from above with simple shapes:

  | Element | Pet |
  |---|---|
  | fire | a little flame with eyes |
  | water | a little fish in an air bubble |
  | nature | a beetle with a leaf |
  | earth | a pebble with little legs |
  | ice | a little penguin |
  | lava | a glowing slug |
  | air | a little cloud that puffs |

## Jobs
- In and around the starter town every element has a job: a work spot where a player plays a
  short minigame. Doing a job only needs that element active: there is no level requirement.
  Otherwise trying shows a message for 3 seconds above the elemental spells, that also tells where to change it, e.g.
  "You need Water to fish. Change your element at the Wizard.".
- A job is started with E near its work spot (except mining: bumping an ore rock is the action).
  It stops (an attempt in progress fails, without reward) when the player walks away from the
  work spot (more than 60 units from its edge), switches element, teleports, dies or disconnects.
  One job at a time.
- The server decides everything (where bubbles appear, timing windows, success); timing windows
  are a bit wider than they look, for the ping.
- Every successful attempt gives a fixed amount of XP to the job's element right away, and one
  item of the job in the inventory (see Job items). Coins come later, when the items are handed
  in at the job's deposit object. The XP does not grow with the level, so a job is good at a low level and gets worse
  compared to fighting as the level rises: at level 5 to 10 it gives about 1.6 times as much XP per second as fighting nonstop without
  elemental bonus, when the minigame is played well and nonstop (walking and waiting included).

  | Element | Job | Where | Attempt | XP | Coins per item |
  |---|---|---|---|---|---|
  | water | Fishing | the pier | about 8 s | 179 | 23 |
  | nature | Woodcutting | the woodcutter's hut, east of the town | about 7.5 s | 172 | 21 |
  | earth | Mining | the quarry in the mountains north of the town | about 8 s | 192 | 24 |
  | lava | Smelting | the smithy (a house in the town) | about 6 s | 154 | 19 |
  | fire | Cooking | the kitchen (a house in the town) | about 6 s | 163 | 21 |
  | ice | Ice sawing | the frozen lake in the snowy mountains | about 8 s | 230 | 29 |
  | air | Brewing | the brewery (a house in the town) | about 12 s | 365 | 46 |

- A success shows the XP like XP from combat (the XP bar of that element and the XP popup). Handing in items
  shows a short "+23 coins" text in gold above the player's ball that rises and fades in 1.5
  seconds.
- Job items: every job gives its own item, one per successful attempt. Gathering jobs need a free
  slot: with a full inventory E does not start them and shows "Your inventory is full." for 3
  seconds. Processing jobs (smelting, cooking, brewing) need a raw item instead, which they take
  from their own supply object (they never use the items of other jobs): starting one without its
  raw item shows e.g. "You need iron ore. Take some from the crate." A success turns one raw item
  into the job's item (in the same slot); a fail loses the raw item (slag, a burst barrel; cooking
  turns it into burnt meat instead). An attempt that stops (walking away, ...) keeps it. Raw items are worth nothing and
  cannot be handed in anywhere.

  | Job | Item | Raw item (supply object) | Deposit object |
  |---|---|---|---|
  | Fishing | Fish | none | fish basket |
  | Woodcutting | Log | none | woodpile |
  | Mining | Copper ore | none | ore cart |
  | Smelting | Iron bar | Iron ore (ore crate) | bar rack |
  | Cooking | Cooked meat | Raw meat (meat barrel) | serving table |
  | Ice sawing | Ice block | none | ice sled |
  | Brewing | Barrel of ale | Malt (malt sacks) | ale cart |

- Supply objects: E at one gives one of its raw item, in the first free slot (no level
  needed). With a full inventory it shows "Your inventory is full."
- Deposit objects: E at one hands in all items of its job from the inventory and gives their coins.
  It takes nothing else; without any of its items it shows e.g. "You have no logs."
- Job NPCs: every job has a friendly NPC (a person, radius 10) next to its deposit object: the
  Fisher, the Woodcutter, the Miner, the Smith, the Cook, the Ice Sawyer and the Brewer. Like the
  Wizard it does not move and cannot be fought. Each stands in the center of its own spawn tile
  (see Map). E near one shows a speech bubble above it for 6 seconds, only to that player,
  explaining the job in a few sentences:

  | NPC | Speech |
  |---|---|
  | Fisher | "Stand on the pier near bubbles in the water and press E to cast. When the bobber dips under, press E to catch the fish. Bring your fish to my basket for coins." |
  | Woodcutter | "Touch a tree and press E to start chopping. Press E when the shrinking ring reaches the trunk: three good chops in a row fell it, and a miss means starting over. Stack your logs on my woodpile for coins." |
  | Miner | "Run into an ore rock on the side of its glowing crack. Three hits and the ore is yours. Tip your copper ore into my cart for coins." |
  | Smith | "Take iron ore from the crate. At the furnace, hold E to heat it and keep the needle in the green until the bar is done. Put your iron bars on my rack for coins." |
  | Cook | "Take raw meat from the barrel. Press E at the fire, then E again when the meat is golden brown. Put the cooked meat on my table for coins." |
  | Ice Sawyer | "Press E at a saw mark on the ice and follow the dotted line to its end within 12 seconds. Load your ice blocks on my sled for coins." |
  | Brewer | "Take malt from the sacks. Press E at the kettle, then release each whistling valve with E before the gauge is full. Load your barrels of ale on my cart for coins." |

- E when not doing a job acts on the nearest of: a work spot within 30 units of its edge, a supply
  or deposit object within 30 units of its edge, a job NPC within 30 units of its edge (all
  measured from the edge of the player's ball).
- Supply and deposit objects are round (radius 12) and block movement like altars. They are drawn
  from above with simple shapes: the fish basket a round wicker basket with a few fish, the woodpile
  stacked logs with round ends, the ore cart a grey mine cart with copper lumps, the ore crate a
  wooden crate with dark iron ore, the bar rack a rack with iron bars, the meat barrel a barrel with
  red meat on top, the serving table a round table with plates, the ice sled a sled with
  light blue blocks, the malt sacks a few tied sacks of grain and the ale cart a cart with barrels.
- The job NPCs are drawn from above like players (a head, hands and an oval body) with their own
  clothes and tool: the Fisher a yellow sou'wester and a fishing rod, the Woodcutter a red cap and an
  axe, the Miner a helmet with a lamp and a pickaxe, the Smith a leather apron and a hammer, the
  Cook a white chef's hat and a ladle, the Ice Sawyer a fur hat and a saw, the Brewer a green cap and
  a tankard. Their label is just their name (no level), like the Wizard's. The speech bubble is a
  white rounded box with dark text and a small tail pointing at the NPC.
- Items are drawn in the inventory: fish a silver-blue fish, a log a brown log with a round end,
  copper ore an orange-brown lump, iron ore a dark grey lump, an iron bar a grey bar, raw meat a
  red steak, cooked meat a brown steak, an ice block a light blue cube, malt a small sack and a
  barrel of ale a barrel.
- Fishing: bubble spots appear in the water within 40 units of the pier of the town, also along its far end, which lies in Eldergrove (not by the
  other piers, such as those of the Driftmoor Coast), and only where a player can stand on that pier within
  50 units of them, at least 30 units apart, and never on or against the boats (with their oars), bollards and other things there.
  There are always 4 free bubble spots (nobody fishing on them), so they do not run out when many
  players fish: when one is taken or runs out, a new one appears right away. Each lasts 15 seconds. Standing within 50 units of one, E casts the line: a
  bobber floats on it. After 2 to 5 seconds (random) the bobber dips under with a splash for 0.8
  seconds: E during the dip catches the fish (success). E before the dip, or no E during it, and
  the fish flees (fail). Either way the bubble spot is gone. Only one player at a time fishes on a bubble
  spot; while someone does, it does not run out, and walking away leaves it for someone else.
  A bubble spot is drawn as a few small white bubbles that grow and pop in turn. The fisher sees a
  thin line from their ball to a red and white bobber; while it dips, splash rings spread instead.
- Woodcutting: choppable trees stand around the woodcutter's hut (round, blocking, radius 14).
  E while touching one starts chopping: after a wait of 0 to 1.2 seconds (random) a ring appears and shrinks around the
  trunk from radius 50 to 0 in 0.9 seconds; then the next ring comes, also after a wait. E when the ring is within 6 units of the trunk's edge is a good
  chop. Every press of E, good or not, brings a new ring with its own wait, so each chop has to wait for the ring
  to reach the trunk. Pressing at a wrong moment (also while there is no ring) is a miss, that loses the good chops so far; a ring
  that passes without E loses nothing. The random waits are there so that E at a fixed interval mostly misses.
  3 good chops in a row and the tree falls (success): it is a
  stump for 30 seconds and cannot be chopped (it still blocks). One player at a time chops a tree;
  walking away loses the chops so far. The chopper sees the ring (green while a chop would be good),
  a light band around the trunk's edge where it has to be, and 3 dots above the tree that fill up
  with the good chops. A stump is drawn with year rings and a few wood chips; everybody sees it.
- Mining: ore rocks lie in the quarry (round, blocking, radius 16). There is room to walk all around each of
  them: at least 28 units to other rocks, things and the mountain. Each has a glowing crack on one
  of its 4 sides (north, east, south or west). Running into the rock on the side of the crack
  (the point of contact within 45 degrees of the crack, moving towards the rock) is a hit; then
  the crack moves to another side. 3 hits mine the ore (success) and the rock is empty (grey,
  no crack) for 20 seconds. Mining is started by running into a rock, not by E (E does nothing at a rock);
  the first bump already counts as a hit when it is on the crack. Only a new touch counts: pushing
  on against the rock is not another hit. One player at a time mines a rock, and walking away
  loses the hits so far. Everybody sees the cracks (a glowing yellow zigzag on that side) and the
  empty rocks (lighter grey, no copper specks); the miner sees 3 dots above the rock that fill up
  with the hits.
- Smelting: E at the furnace in the smithy starts it. A temperature gauge (0 to 100) appears
  above the player: holding E raises it by 40 per second, otherwise it falls by 25 per second.
  Keeping it in the green zone (60 to 80) for 3 seconds in total smelts a bar (success). Above 95
  the ore turns to slag (fail). The temperature starts at 0; the E that starts the furnace does not heat
  yet. The gauge runs from cold (blue, left) to hot (red, right) with the green zone and a dark red
  slag zone; a white needle shows the temperature and a thin yellow bar below it how far the bar is.
- Cooking: E at the fireplace in the kitchen puts a piece of raw meat on the fire. It slowly turns
  from red (raw) to golden brown (cooked) to black (burnt). It is golden brown for 1.5 seconds, starting
  2.5 to 6.5 seconds after it went on the fire (random, so wide that E at a fixed interval fails more often than not). E while it is golden brown: success. E
  earlier takes it off the fire: the player keeps the raw meat (no XP). No E before it is black: it
  burns (fail), and the raw meat becomes burnt meat (in the same slot). Burnt meat is worth nothing,
  cannot be handed in anywhere and can be dropped. The cook sees the steak lying over the fire; while
  it is golden brown a yellow glow pulses around it.
- Ice sawing: spots on the frozen lake are marked with a small saw. E at one shows a dotted line
  on the ice, starting at the player: 3 straight pieces at angles, 240 units in total. Follow it:
  the part already sawn turns white. Getting more than 20 units away from the line fails;
  reaching its end within 12 seconds is a success. The spot can be used again right away.
  The pieces turn 30 to 90 degrees left or right from each other, and the line is chosen so it
  stays on the frozen lake (with room for the ball) when it can. Sawing on only counts close to
  what is sawn already, so cutting a corner does not skip part of the line. Walking far from the
  ice spot itself does not stop this job; only the distance to the line counts. The sawer sees a
  faint band of 20 units around the line, the line dotted in dark blue with a ring at its end, the
  sawn part in white, and the seconds left above their ball (red in the last 3 seconds).
- Brewing: E at the brewing kettle in the brewery starts it. Three valves sit around the kettle.
  One valve at a time whistles (air comes out) while a pressure gauge fills in 2.5 seconds:
  touching that valve and pressing E before the gauge is full releases it, and the next valve
  whistles. 5 releases fill a barrel (success); a full gauge bursts it (fail). The valves sit on
  the rim of the kettle, on sides where a ball can stand (not against a wall), as far apart as
  possible. E elsewhere, or at a valve that does not whistle, does nothing. The brewer sees the
  valves (the whistling one yellow, with puffs of air), a pressure gauge above their ball (green,
  then orange, then red) and 5 dots above the kettle that fill up with the releases.

## Crew jobs
- Seven jobs for two to four players, one per element: a way to get XP where playing well or badly makes a big difference. Every job
  begins at its own place in the world (E at a thing there), and is an instance: a field of its own (as the arenas of the solo bosses) that nobody else sees, and that ends when the crew is gone.
- **Beginning**: E at the place is waiting for others; the hint tells how many wait. With two or three waiting, one of them presses E again to begin; the fourth begins it at once.
  Who walks away from the place (more than 60 units) stops waiting. Everybody needs the element of the job active.
  The debug tab of the menu (off in production) begins a job from anywhere, also with a bot of the server as a helper, and switches the element itself.
  First the rules show for 7 seconds; keys do nothing yet.
- **Leaving**: the Leave button or Escape, both twice. Everybody comes back where they stood. With fewer than two left the job stops; the XP stays.
- Nobody fights or dies there: no spells, combat styles or recall, and the camera shows the whole field.
- **The tempo** (1 to 10, begins at 3) belongs to the crew. The XP is multiplied by tempo / 5, and a higher tempo makes the job harder. Good work
  raises it, mistakes lower it, and it sinks by itself (faster at a high tempo). So a crew ends up at its own limit.
- **XP**: only XP for the element of the job, no coins or items. **At most 400,000 XP per player in any hour**, for all crew jobs together: four times
  what the other jobs give (about 100,000). The server keeps this hour in memory, so a restart forgets it.

  | Element | Job | Where | What you do |
  |---|---|---|---|
  | water | The Long Net | the net on the beach of the Net Mender | hold the ends of one net and close it around the ordered fish |
  | nature | Tusker | the hides in the abandoned lumber camp | lead a charging boar through dead trees, and into the mud in time |
  | earth | Two Waves | the tunnel of the abandoned mine | place two charges so that their waves meet on the ore |
  | lava | Two Hammers | the great anvil in the old forge | strike notes; what the first smith hits is the pattern of the next |
  | fire | The Backburn | the brazier of the Firebreak | burn a field quickly without burning the huts |
  | ice | The Whip | the post with the rope at the Black Pond | swing each other around on a rope to saw curved lines |
  | air | Lantern Keepers | the brazier by the old watchtower | keep lanterns up while the wind turns |

- The places lie far apart (more than 350 tiles) and away from the solo bosses (more than 200 tiles). Their names are on the map (see World map).
- **The Long Net**: an order says which fish to catch and which not. A tight net lets gold jump over it, a slack one lets eels slip out, and rocks hold it.
- **Tusker**: the boar charges at who shouted last; nobody can shout twice in a row. A dead tree in its way breaks and is worth more than the one before, and more
  when the boar was close; it also makes the boar faster and its turns wider. Only the mud pays. Being hit, or a living tree, loses the whole charge.
- **Two Waves**: rock splits where two waves arrive at the same moment. The holes and the lengths of the fuses choose the line; waves have another speed in other rock. The time for each vein is short.
- **Two Hammers**: four lanes, struck with the movement keys (on a touch screen: four parts of the screen). The server makes a new pattern for the first smith
  all the time, so nothing can be agreed before. A hit goes on to the next smith a bar later, with its error in timing. Only what everybody hits pays, and more in a row
  pays more. The roles change every eight bars. The client says at what moment (of what it showed) the blow fell, and the server believes that within limits, for the ping.
- **The Backburn**: one carries the torch, the others have fans that push the fire, or blow out a small one and make a big one bigger. There are more huts than players. The pay is for
  a field of one minute, and halves with every 30 seconds more and with every burnt hut. Paths cut the field in parts, and the wind turns with a warning.
- **The Whip**: the crew is tied together on ice. Only swinging gives the speed to cut, and the cut lines freeze again. A whole block pays the most.
- **Lantern Keepers**: holding the action key and letting go below a lantern blows it away from the player, higher when held longer, and pushes the player back. One wind takes it along and
  slowly turns any way. A catch pays for the distance, times the lanterns in the air.
- **Results for balancing**: every session is kept in characters.db when it ends (also when the server stops). `crew_sessions`: the job, when it began, how long it took (ms), helpers of the server,
  the average and highest tempo, and how much went well and wrong. `crew_session_players`: the name, XP and time of every player. For example:
  `SELECT s.job, p.name, p.xp * 3600000 / p.duration_ms AS xp_per_hour FROM crew_session_players p JOIN crew_sessions s ON s.id = p.session_id WHERE p.duration_ms > 60000`
- Bots measure the XP per hour: `npx tsx src/crew/measure.ts <job> <good|lazy> [seeds] [minutes] [players]` in packages/server. A lazy crew has to stay below 40,000.

## Quests
- A quest is a story with steps. How far a player is, is its own: it is saved with the character and
  kept when dying. The server decides everything.
- E at a place or a person of a quest (within 30 units, like the jobs) does what the step asks. The
  hint above the own name tells so ("Press E to knock"). Only places of the player's own step do something.
- Dialog: a panel at the top of the screen with who speaks, the text and the answers. Click an
  answer or press its number (a number then does not switch element). With one answer E goes on.
  A page can have a picture below the text. Escape, the cross or walking more than 60 units away closes it; nothing is lost by that. The game goes on behind it.
- Quest log (Q): a window with what the player saw and heard, like a diary, and the letters
  it read. It draws no conclusions and does not tell what to do next: the player has to work that out.
  Short messages and dialogs do not spell it out either.
- Dialogs are short and to the point, with some small talk and now and then a small red herring. At most about one
  joke per five dialogs, unless a joke needs a build-up over several dialogs.
- People only tell what they saw, did or heard themselves, from their own point of view. They do not explain the motives of
  somebody else or how everything fits together. Something is always left unsaid: the player puts the story together.
- The stories are for clever adults. What is wrong is clear from the beginning, but not what exactly or why. When the game sees that people
  misunderstand each other, or that something is strange, it does not say so.
- Every player sees the people of a quest where they are in its own story. Somebody can stand at a place for one player and be nowhere
  for another, who then walks through that spot. People do not come or go within 900 units of a player, except in or out of a house.
- The people of a quest are friendly NPCs like the job NPCs: they cannot be fought, and their names are
  not allowed as player names.

### Forty Paces
In Driftmoor Coast, for players with an average level of 35 or more (Aldous says so when he asks).

What happened (no single person tells all of this):
- Ships to the town steer by leading lights: a high lamp that stands fast and a low one that can be lifted. One right
  above the other means: you are in the channel. There are two pairs. The western pair leads a ship from the sea to the coast, until
  the pair on the cape stands in line; that one leads it on, through the pass. Nine people live in the fishing village. A few times a year they move the low lamp
  on the cape forty paces. A ship then runs onto the sand, the village saves the crew and gives them soup, and takes a part of the cargo. In the
  morning the lamp is back. Nobody ever died of it.
- Aldous keeps the lamps and cannot read. His daughter Linne works for a company that insures ships. Maud fetches the post and
  reads him her letters. At the top of each letter Linne draws little gulls, one more than on the last, so that he sees when he misses one.
- In the twelfth letter Linne writes that she knows about the lamp, and that she is coming home. Maud keeps it in her apron. She also says
  nothing when the village moves the lamp again, though Linne can be on any ship. The Grey Gull breaks in a storm, and everybody drowns.
- Maud tells Aldous that everybody knew. Joren, his oldest friend, thinks that he asks about the danger of the trick, and says: "We all
  knew it could happen one day." So Aldous believes it.
- While the village empties the wreck, Aldous does what his grandfather told him never to do: he gives Linne to the sea, names the
  village. He carries her body into the water and says the names: that calls the Tide Warden, who comes to collect the debt. The lamps
  have nothing to do with it: moving them only wrecks ships.

The steps:
1. The village is awake and wet, and everybody has an excuse. Aldous, on the cape, asks whether anybody is alive on the Grey Gull. The quest
   begins when the player promises to look.
2. The ship is empty: the player looks into her hold, at the break. On the beach next to it lies a young woman, with an unfinished letter. Above it is a row of little gulls: there are thirteen, but nobody says so yet. Taking the
   letter puts it in the inventory (it needs a free slot).
3. Aldous counts the gulls: he has eleven at home. The player reads him the letter and gives it to him: it leaves the
   inventory. Without the letter he only asks whether the player looked on the beach. When the talk is over he leaves his lamps:
   he walks along the road to the beach, carries Linne to his house, is inside for 3 seconds and goes to Maud. The player can follow him and
   sees him walk, as fast as a player (200). He does not wait. If the player leaves the map or the game, he is at Maud's door already.
4. In front of her door Aldous asks Maud about the missing letter. She gives it to him, and the player reads it to him. She says that
   everybody knew. Then he asks Joren. The player only listens.
5. Joren asks the player to come along. The whole village, without Aldous, walks to the wreck, as fast as a player. They follow the coast road as a
   group, each a bit next to the others, and do not wait for the player. Who takes a crate before they are there makes them turn around on the way. Who comes back to the village
   now finds only Aldous there, and he is angry. E at the hold takes a crate (it needs a free slot).
   Then Aldous gives Linne to the sea and says the names: the player hears somebody call names over the water. The lamps stay where
   they are. The whole village walks home in the same way.
6. When the player is within 200 units of the middle of the village with the crate, the crate is gone, the screen gets black and the sea comes, in a private battle (see below).
7. After the Tide Warden only Maud is left, in her house. The player knocks, and forces her to open the door and to talk (before he is
   beaten she does not open). She confesses. The player chooses, and it is final:
   - take the chest of the village and say it was a storm: 3,000 coins. Maud leaves;
   - kill her: 40,000 XP in an element of choice. She does not fight back.
   - Both give the Driftmoor Shell, if the player does not have one. It needs a free slot; without one Maud waits.

Things to notice, that nobody points out: the two worn spots at the lamps, the bunk with clean sheets on the ship, the name plate of another ship in
the handcart, Tobias and his forty paces, the door of Aldous' house, and the trail of wet sand from the lamps to the water. After the fight all thirteen letters lie at
the lamps in a row.

The attack on the village:
- It is a private battle: the player goes on at the same place, but in its own copy of the village, with only the sea monsters and, the first time, the people of the village. Nobody else
  sees it or can help, and other players in the village do not see the player. Only the battle is private: in the rest of the quest players
  at different steps see each other, and each sees its own people.
- On the way in the screen of the player gets black in 1.5 seconds, and then normal again in 1.5 seconds. Until then the player stands still,
  nothing can hurt it and it cannot use E or start a recall. The sea comes when the player sees everything. After a won battle it goes back to the
  shared map in the same way, where it stands. Messages of the story stay readable on the black screen.
- Nothing can leave the copy: around the village, its beach and the start of the pier (tile columns 785 to 902, rows 917 to 1033) is an
  invisible wall, for the player and for the monsters. Within 80 units of it the part next to the player shows as a haze of blue, waving water,
  stronger when the player is nearer.
- The first time the people that walked home with the player are there too. They run at the nearest monster of the first wave (70 health, attack
  6, speed 190). Who is against a monster swings at it every second, and the monster hits each of them back with its full attack. They are dead within about 5 seconds; who still lives when the
  Tide Warden comes drowns. They do about a tenth of the damage that the first wave can take. Maud does not fight: she runs into her
  house and bolts the door. When the battle is fought again, or the Warden is summoned, the player is alone.
- First wave: a Deep Crawler, a Tide Brute and 2 Drowned Sailors come out of the shallow water by the pier. When they are beaten it is
  quiet for 12 seconds. Then the Tide Warden comes.
- He has three phases, each with a full health bar of 1,400. In a phase he regenerates like the others, but he never gets back a phase that is
  over. With every next phase he is drawn a bit darker. His attack is 65, then 95, then 130, and in the last phase the player he chases walks
  25% slower. After the first and the second phase he puts up a shield of water and calls 2 Drowned Sailors. They come out of the sea, one on
  each side of the pier, and go right at the player, wherever it is in the village. His health bar is full again, and he takes
  no damage until both are beaten. These sailors are lava, not water: nature is the best element against him, but the worst against
  them, so the player has to switch. They are faster than a player (200), so nobody outruns them.
- When he is beaten the player goes on to the next step.
- Nobody respawns. The battle is lost when the player dies, recalls or disconnects. Who dies starts again in the town, as always. The player can then fetch another crate from the hold, and the battle begins again from the first wave.
- Summon the Warden: a player that finished the quest finds an empty village, with a lantern on the pier. E there begins the same battle again, with the same black screen
  ("Press E to summon the Warden"), as often as it wants. The only new reward is the XP of the fight.

  | Sea monster | Radius | Max health | Attack | Speed | Element level | Combat style |
  |---|---|---|---|---|---|---|
  | Tide Warden | 24 | 3 x 1,400 | 65 / 95 / 130 | 150 | water 75 | melee |
  | Tide Brute | 14 | 1,700 | 65 | 110 | water 60 | melee |
  | Deep Crawler | 9 | 900 | 50 | 140 | water 54 | magic |
  | Drowned Sailor (first wave) | 9 | 400 | 27 | 130 | water 48 | ranged |
  | Drowned Sailor (called by the Warden) | 9 | 400 | 27 | 230 | lava 48 | ranged |

  All have 5% health regen, no armour, an aggro range of 650 and a leash range of 1,100.
- Balance (a test plays out these fights; the user tried it before the combat styles, and for a real player it could be done
  from about level 35): using the terrain to fight the monsters one by one, and health potions, are part of the fight. One
  player who does both well (an inventory full of potions, a rest after each monster of the first wave and after each shield,
  every monster of the first wave in its own combat style, nature in melee against the Warden and air with ranged against
  his sailors, shooting the nearest through the shielded Warden) just wins with level 37 in every element, with no potion
  left, and loses at level 36. (With melee only, before the combat styles, this was level 40 and 39.)

- The Driftmoor Shell: clicking it starts a recall (see Elemental spells) that ends on the pier of the fishing village, next to the
  lantern where the Warden can be summoned, instead of in the town. It works from every map, and is not used up. Who finished the quest and lost it can buy a new one from the Wizard for 500 coins.
- The unfinished letter (with thirteen gulls) is an item: it takes a slot and only exists during step 3. Its text
  stays in the quest log. Who is at that step without it can take it on the beach again.
- The letter with twelve gulls is not an item: Aldous keeps it. Its text is in the quest log after step 4.
- The crate of the Grey Gull takes a slot. Who loses it can take another from the hold. It only exists during step 5 and 6.
- Everybody sees the lamps, the two worn spots and the open hold of the Grey Gull, also without the quest. The high lamps (radius 8) are round and nothing
  can move through them. The lamps stand on their markers on the map image. The other worn spot is where the low lamp of the cape leads ships onto the beach of the
  Grey Gull.
- This quest replaced The Drowned Bell. Who did that one, or was busy with it, can do this one from the beginning; its items are gone,
  except the Driftmoor Shell.

## Friends
- Players become friends by a request that the other accepts. A request goes by name (exactly, as typed,
  case-sensitive) to any character, also one that is not online. It can be declined, and the sender can take
  it back. Between two players there is at most one request; a request to a player who already asked you
  makes you friends right away. Errors: "You cannot be your own friend.", "There is no player with this
  name.", "You already asked Bob.", "You are already friends with Bob.", "Bob did not ask you.".
- A player has at most 100 friends ("You have 100 friends already, the most you can have." or "Bob has 100
  friends already, the most anyone can have."). A friend can be removed (click twice); their messages go too.
- Friends can send each other messages, also when the other is not online; only friends can. They do not go
  through the chat. The same rules as the chat: at most 120 characters, at most one message per second ("You
  are sending messages too fast."). The server keeps the last 100 messages of every two friends.
- Guests can have friends too. Friends and messages go along with a new name (also when a guest saves its
  progress as an account), and go when a character is deleted (also a guest that did not play for 30 days).
- The friends window (in the menu): on the left a field to add a friend by name, the friends (online first,
  with a green dot; not online: a grey one; and the number of unread messages), the requests to answer
  (Accept, Decline) and the sent requests (Cancel). Clicking a friend shows the messages with that friend on
  the right, the oldest at the top, with how long ago each was written, and a line to write a new one (Enter
  or Send sends it). Opening them counts them as read. A new message from the friend shows right away.
- The friends window has two tabs: Friends (the above; it opens on this one) and All: the other players that are online
  now, by name, each with a green dot, kept up to date while the tab is shown. After a name it says "Friend", "Asked"
  (the own request waits) or "Asked you" (its request waits; answer it in Friends); else an Add friend button sends a request.
- A new message or request plays the soft tick of the chat (not for what came in while offline).
- On the title screen the window only says to join the game first.

## Dev board
- A board on the square of the starter town, where players vote on and talk about what comes into the game or should
  change. E within reach opens its window; E, Escape or the cross closes it. The game goes on behind it, and being
  attacked or walking away does not close it; dying does. While typing in it keys do nothing in the game.
- Two tabs to post in. Dev: only developers post there. Community: everybody with an account does. Voting and commenting works the
  same in both. A guest can read everything, but not vote or write.
- A third tab, Implemented: the posts that are in the game now, from both tabs, each with how long ago it was implemented.
  A developer marks a post as implemented (a button on the open post); it leaves its own tab then. "Mark as not
  implemented" puts it back. Nobody posts in this tab or votes on these posts: they keep the votes they had. Commenting goes on, and a
  comment from after the implementation has the label "After implementation". New sorts by the last implemented.
- The list shows 20 posts per page: the votes with an arrow up and down, the title, who wrote it, how long ago, and the
  number of comments. Sorted by Top (highest score first) or New.
- Votes: up, down or neutral; a click on the arrow that is on makes the vote neutral again. The own vote shows in
  green (up) or red (down), on its arrow and the score. A vote counts for the total
  level of the voter (7 for a new player), and grows along with it, also for votes given before. There are no
  votes on comments.
- A click on a post shows its whole text and its comments, the oldest first (at most the last 200). Players who look at
  the same post see a new comment right away.
- A title is at most 80 characters, a text 1,000 and a comment 500; longer ones are cut off. A title is
  needed, a text is not. A player can post as often as it wants, and comment once every 10
  seconds. That wait starts over when the server restarts.
- A player can delete its own posts and comments, a developer all of them. A post goes with its votes and comments.
  Nothing can be changed afterwards.
- Who is a developer is a setting of the server (DEV_ACCOUNTS, see docs/HOSTING.md). What a developer wrote has the mark DEV.
- Everything is kept in the same database as the characters.

## Boss boards
- Close to every boss stands a board where players give feedback about that boss. It works like the dev board (posts, votes
  up and down that count for the total level, comments, Top and New, the same limits and who may delete), with two tabs:
  Feedback, where everybody with an account posts, and Implemented, for the posts of this board that are in the game now.
  Each board has its own posts; none of them show on the dev board. The title of the window is "The Tide Hermit: feedback".
- It is a dark wooden board with a skull between two notes (radius 14), that blocks movement, with "Feedback" above it. Only the hint names
  the boss ("Press E to read the feedback on The Stopped Hour"). They are not on the world map.
- Where they stand:

  | Board | Where |
  |---|---|
  | The Tide Hermit | on the sand, south-west of the upside-down boat |
  | The Wrong Skeleton | west of the pit |
  | The Living Wire | south-east of the iron rod |
  | The Stopped Hour | on the ice, west of the cave |
  | The Dragon | south of the way into its nest, further away than it notices players |
  | The Eldergrove Ancient | next to the path, north of the grove and outside the fight |
  | The Tide Warden | in the fishing village, at the pier |

- The board about the Tide Warden would give the quest away: only who defeated him sees it and can read it. It does not block, and has no name above it.
- The Wizard of the starting zone has no board.

## News board
- A board on the square of the starter town (see Starter town) with the news of the game. E within reach opens its
  window ("Press E to read the news board"); it opens, closes and behaves like the window of the dev board.
- Two tabs: Announcements and Patch notes. The newest post is at the top; there are no votes and no sorting. The list
  shows 20 posts per page: the title, who wrote it, how long ago, and the number of comments.
- Announcements: only developers post there (a title and a text). A developer can change a post (its title and text)
  and delete it.
- Patch notes: one post per version of the game, with the version and what the update is about as its title
  (e.g. "Patch 0.0.27: Play on your phone"; the first versions have only the version) and what changed
  as its text, by "Patch notes". Nobody posts there by hand: they are written before every deploy (see
  docs/HOSTING.md), in simple words for new players, with only what is interesting for players, in groups when there
  is a lot. A developer can change them (title and text) and delete them; what was changed stays, also after the next
  deploy, and deleted patch notes do not come back. The first version is 0.0.1; every deploy adds 1 to the last number, unless the developer chooses another.
- Comments under every post of both tabs, with the rules of the dev board: everybody with an account writes (a
  guest only reads), at most 500 characters, once every 10 seconds, the oldest first (at most the last 200), and
  players who look at the same post see a new comment right away. A player can delete its own comments, a
  developer all of them.
- A text of a post is at most 5,000 characters (a title 80). What a developer wrote has the mark DEV.
- The version of the game (the last patch notes) is shown small at the bottom of the title screen: "Version 0.0.1".
- Everything is kept in the same database as the dev board.

## Leaderboard
- A window from the menu (the trophy) with many rankings. On the left a list of them in groups; on the right the
  chosen one. It opens on Total level.
  - Overall: Total level, Play time, Arena rating (see Arena rating), the XP of every element ("Fire XP", ...: its three combat styles together), and All kills.
  - Bosses: All bosses (the kills of every boss together, also those from before this group came), then one for
    every boss: "Dragons", and "Tide Wardens": how often the player beat the Tide Warden (see Forty Paces), also when it
    was summoned, and "Eldergrove Ancients". Boss kills also count in All kills. Then how often each solo boss was beaten (see Solo bosses): "The Tide Hermit",
    "The Living Wire", "The Wrong Skeleton" (all five skeletons together) and "The Stopped Hour".
  - Bounties: Total bounties, Easy bounties, Normal bounties and Hard bounties: those the Captain paid for.
  - Jobs: Fish caught, Logs chopped, Ore mined, Bars smelted, Meat cooked, Ice blocks sawn and Ale brewed: the
    successful attempts.
  - Other: Deaths, Quests done and Coins earned.
- The kills of every kind of NPC that is not a boss are not on the leaderboard now. They are still counted, and the best
  places in them are still kept, so that these rankings can come back later.
- Every character is in it, accounts and guests, except the developers. In every ranking but Total level only those
  with more than 0 are in it.
- Total level: equal total levels go by all XP together, then by name. A row shows the rank, the name, the total level
  and the best element with its element level (in its color; with equal levels the first in the order of the elements). The
  other rankings: the rank, the name and the number (play time in hours and minutes); equal numbers go by name.
- Before every name a dot: green when the character is in the game now, else grey (like in the friends window).
- 25 rows per page, with Previous and Next; the own row is highlighted, and below the list it says the own place:
  "You: #12, total level 40" (in other rankings: "You: #3, 120"). Not in that ranking: nothing.
- What counts:
  - A kill: a player gets one for every NPC that dies that it fought, also when others fought it too. NPCs of quests
    count as their kind.
  - A death: every time the player dies.
  - Coins earned: the coins a player gets for items at a deposit and for treasure, not what it buys or what a
    developer gives itself.
  - Quests done: the quests it has finished. Play time: the total time it played. These and the XP count from the
    start; the kills, deaths, jobs and coins earned are counted from when the rankings came (they were not kept before).
    The solo bosses and the easy, normal and hard bounties are counted from when those rankings came: bounties from before are only in the total.
- Players in the game count as they are now, the others as they were saved. The rankings are made anew at most every
  2 seconds. On the title screen it only says to join the game first.

## Progression
- A window from the menu that fills the whole screen (the cross, Escape or dying closes it): a board with everything there is to do in the game, as a tree
  that grows from the player in the middle, and how far the player is. It only shows progress: nothing on it gives a reward or
  unlocks something. On the title screen it says to join the game first.
- Drag to move over it, zoom with the wheel, two fingers or the buttons + and -; a third button shows the whole board. Above it
  are the four branches with how many of their goals are done; choosing one goes there. Far away only the branches have a
  picture and a name, and everything else is a dot.
- Choosing a node tells what to do for it and how far the player is. A node is done (filled, with a tick), busy (its ring is as
  full as it is far), open, locked (the one before it comes first) or a secret ("???": the board does not tell what it is
  before it is found). The steps of one number (100, 500, 1,000) are a chain. Lines light up as far as the player came. No line crosses
  another, and branches do not come together again.
- Explorer (do everything once):
  - Town Life: find each of the seven NPCs that teach a job, and hand in 5 for each (see Tutorial tasks).
  - Quests: Forty Paces.
  - Lands: a node for each of the nine zones around the town. A land is explored (done) when the player found every point of interest in it, by
    going there; setting foot in the land only makes it busy. The places are no nodes of their own: choosing a land lists them, each "Found"
    or "Not yet". A place counts for the zone it lies in, and places outside the zones (the town and what is around it) do not count. A
    secret place is "???" in the list until it is found.
    - Driftmoor Coast: Fishing Village, Starting Zone, Lighthouse, Windmill Farm, Whale Bones, Stone Circle, Sunken Harbour, Tide Pools, Old Inn,
      Gallows Tree and a secret (the pirate outpost).
    - Rocky Shore: The Cape, Smugglers' Cave, Old Watchtower, Sirens' Rock and a secret (the Grey Gull).
    - Eldergrove: Forest Lake, Lumber Camp, The Ancient Tree, Witch's Hut, Mushroom Hollow, The Fallen Giant, The Webwood, The Moonwell, Seat of the
      Guardian, Forgotten Graves, Goblin Village, Boar Wallow, Scorched Grove, The Treehouses, Castaway Island, Broken Galleon and a secret (the
      overgrown statues).
    - Delta Marsh: Stilt Village, Sunken Temple, Crocodile Bank and Kraken's Deep.
    - The Great Plain: The Firebreak, Lone Oak, Sleeping Stones, Nomad Camp, Net Mender, Treasure Island and Dragon Bones.
    - Stonecrown: The Ruin, Mountain Lake, Abandoned Mine, The Pass Gate, Hall of the Mountain King and Thunder Peak.
    - Frostpeak: The Black Pond, The Glacier, The Fortress, The City Gate, Crystal Cave, Mammoth Graveyard, The Giant's Throne, Hot Spring and Archers' Lookout.
    - Fire Lands: Obsidian Spires, Geyser Field, Old Forge, Phoenix' Nest, Burnt Village and a secret (the dragon's nest).
    - Lava Lands: Titans' Arena, Sleeping Colossus and a secret (the obsidian altar).
    Who found The Swamp, that is gone, has set foot in the Delta Marsh.
  - Frelyord: unlock teleporting, and the spell of each altar.
  - Bestiary: a node per element, done when every kind of NPC of it was defeated once (without the bosses, and
    without the Giant, who cannot really be defeated). Choosing it lists them, with how
    often each was defeated or "Not yet".
  - The Hunt: the first bounty, the first easy, normal and hard one, and a bounty of each of six kinds of the mountains (Mountain Goat, Harpy, Snow Leopard,
    Storm Spirit, Mountain Troll and Stone Golem).
  - Crew Jobs: good work in each of the seven crew jobs (see Crew jobs).
  - Bosses: the Dragon, the Tide Warden, the Eldergrove Ancient and the four solo bosses, each once. After The Wrong Skeleton: all five skeletons; choosing it
    lists them, with how often each was defeated (counted since this goal came). Which bones they take is not told.
- Disciple (get better):
  - Labour: each job done 100, 500 and 1,000 times.
  - Crew Tempo: tempo 4, 6 and 8 with a crew in every crew job. It rewards playing well, not playing often: a crew begins at 3, and careless crews hardly get higher.
    Everybody who is there when the crew reaches it gets it.
  - Total Level: 100, 250, 500, 1,000, 1,500 and 2,079 (everything at 99).
  - Elements: level 25, 50, 75 and 99 in every element with every combat style.
  - Highest Level: 25, 50, 75, 90 and 99, then level 99 in 3, 7 and all 21 levels.
  - Base Level: the lowest level of the seven elements, per combat style: 10, 25, 50, 75 and 99.
  - Slayer: 100, 1,000 and 10,000 kills, 10, 50 and 100 bounties, and each boss 10, 50 and 100 times, also the solo bosses (all skeletons together).
- Collector (have it all):
  - High Scores: how many rankings of the leaderboard the player was in the top 100, the top 10 and the first of; for all rankings
    together (1, 5, 10 and 25 times a top 100; 1, 3, 5 and 10 times a top 10 and a first place) and per group (1, 3 and 5
    times; Bounties, which has four rankings: 1, 2 and 4 times; Other, which has three: 1, 2 and 3 times). The best place ever counts: it stays when the player drops again.
  - Armoury: per element all five pieces of armour. Relics: the talisman of every element, and a secret (the Giant's Ring).
    Boss Items: the special item of every boss (see Boss items).
    An item counts once the player had it, however it got it (also from a trade), and stays when it is gone.
  - Fortune: 1,000, 10,000, 100,000 and 1,000,000 coins earned (see Leaderboard); a bank account, and all its 140 slots.
- Gladiator (fight players in the arena):
  - Free for All: the first, 25 and 100 players defeated; Untouched: 3 and 5 in a row without dying in a free for all. It counts for
    who hit last.
  - Duels: the first duel, then 1, 10 and 50 won; High Stakes: a duel won with a stake of 100, 1,000 and 10,000.
  - Ranked: the leagues from Silver to Master, by the best rating after the placement matches; the 5 placement
    matches, then 10, 50 and 100 ranked matches won.
  - Feats: 3, 5 and 10 duels and ranked matches won in a row (a draw ends it), Underdog: win a ranked match against
    a higher rating, and Beat the Dev: defeat StressLess, in any mode of the arena.
- The server keeps what it needs and saves it with the character. What was kept before the board came counts too: levels, kills, jobs, coins, spells, the
  bank, the matches in the arena, and items the player still has. Places, kinds of bounties, places on the leaderboard and free
  for alls count from then on. The tempo of crew jobs and the kinds of skeletons count since they are on the board. The places on the leaderboard are looked at every 30 seconds while the player is in the game, and when it opens
  the board. Developers are not on the leaderboard, so they have no High Scores.
- Reaching a goal: whoever reaches a goal of the board gets a popup at the top of the screen, for every goal, with a sound: "Goal reached!", its picture and name, and what had to be done,
  in the color of its branch. It shows for 5 seconds, over the windows, and clicks go through it. At most two show at the same time; the others follow. The server
  looks every second. What was done before the player came into the game gives no popup, and a goal that is lost and reached again gives only one per visit.
  The player can turn the popups off in the settings (see Menu).
- Pets are not on the board: they are a secret.
- The boards are public: every player can look at the board of every character, guests and developers too, also when it is not in the
  game (then as it was saved). A button with the medal of the menu opens it: next to every name on the leaderboard, next to the
  friends and in the tab All of the friends window, and in the menu of a player (see Clicking a player). The title says whose it is. A secret
  that the other found but the player itself did not stays "???", with the tick of what is done.

## Admin
- A window for the developers (DEV_ACCOUNTS) to look at and change everything that is kept: every table of the database
  (the characters; the posts, votes and comments of the boards and the versions of deleted patch notes; the friend
  requests, friendships, messages and what was read of them; the chat lines; how the crew jobs went). Only in the game, also on the real server.
  The server checks every request.
- First the PIN of the own account again, once per connection; wrong PINs count like wrong PINs when logging in.
- A tab per table. The list shows 25 rows per page, the last saved or newest first, with a search field. A click on the
  head of a column sorts the list on it (over all pages, also with a search): first ascending (times, durations and XP per hour:
  the newest, longest or most first), a second click the other way; an arrow shows it. Numbers sort as numbers, names and
  texts without regard to capitals. Another tab starts in the usual order again. A click on a row
  opens its form: change it (only what was changed is sent), or delete it (a second click makes sure). "New row" makes
  one. A value that is not right is refused with what is wrong, and nothing of the change is saved.
- Crew jobs: a row per session (when it began, the job, who played, how long it took, the XP per hour of a player, the average tempo,
  what went well and wrong, and helpers of the server); its form shows the XP and time of every player. The search finds jobs and players.
  Above it the average per job: sessions, different players, time, XP per hour, the best XP per hour of a player that was there for at
  least a minute, and tempo. Longer sessions count for more, and sessions with a helper do not count. It can only be looked at and deleted
  (with its players, e.g. after a test); a session is there once it ended.
- Characters: the name, a new PIN (the PIN itself is never shown, nor its hash or the secret of a guest), coins, health
  (empty: full), the active element, the XP per element, the unlocked spells, the map and the place (empty: the player
  spawn; another map without a place: its player spawn), teleporting unlocked, the teleport scroll bought, and the
  inventory, equipment, quests and bank as JSON (an empty bank: no account), the pet (none or its element), the
  counters of the leaderboard, the tutorial tasks and the bounty as JSON, and how much of Frelyord it explored (a percentage; it
  can only be reset to nothing). A crate of the Grey Gull needs that step of Forty Paces.
  A guest keeps its name and gets no PIN.
  A new character is an account and needs a PIN. The total play time is shown in the list and the form, in hours and
  minutes; it cannot be changed. The form also shows when it was created and its last IP address; neither can be changed.
- Posts: also whether it is implemented (only posts of the dev and community tabs; yes keeps the time it already had,
  else from now) and the version of patch notes (only patch notes; each version once).
- Friend requests and friendships are between two characters that exist and are not the same, once per two (in
  either order), and a request not between friends. A message goes from a character to another one, with a text of
  at most the length of a chat message. A chat line is the JSON of a line of a player or of the server; the chat in
  the game shows a change after a restart of the server. What was read of the messages and the versions of deleted
  patch notes can only be looked at and deleted.
- A player in the game (or dead) is saved first and goes on right away with the change, as if it just joined: what it
  was doing stops. With another name it is told so, like when it changes its name itself. A deleted player loses its
  connection.
- A new name takes the posts, comments, votes and matches in the arena along. A deleted character leaves its posts, comments and votes.
  Deleting a post deletes its votes and comments.
- The accounts of developers cannot be deleted or renamed, and no account can get the name of a developer: whoever has
  that name is a developer.
- Posts, votes and comments: their author or voter is an account that exists, and their post too. A vote counts for
  the total level of the voter again when that one plays.
- Every change is written in the log of the server, with who did it (never a PIN). Nothing can be undone.

## Free camera
- For the developers (DEV_ACCOUNTS) in the game, also on the real server: the eye in the menu turns it on and off.
  The server checks that it is a developer.
- While it is on, the movement keys move the camera instead of the own ball: fast (1500 units a second), through
  everything, over the whole map it watches but not off it. Inside a house the camera stays zoomed in.
- It can also watch another map or a private battle: for developers the window of the map (see World map) has a list
  "Watch with the free camera" with every map (Driftmoor, Frelyord and the insides of the houses) and the private battles
  that are going on, with who fights what ("Bob: the Wizard", "Ann: Forty Paces"). Choosing one turns the camera on when it was off, and closes
  the window. The camera starts at the own ball on its own map, at the player spawn of another map, and at the player
  in a private battle.
- Who is in a private battle does not notice that somebody watches. The server tells only developers which battles there are.
- It cannot be turned on while the own ball is in a private battle or a match, or dead.
- The own ball stays where it is and does nothing: the server ignores walking, elements, spells, items, the shop, the
  bank, jobs and E. Chat and the windows of the menu still work.
- The own ball cannot be hurt by anything and NPCs leave it alone: they do not chase it and do not fight it. Other
  players still see it standing there.
- The server sends what is around the camera instead of around the own ball, with the same size of view.
- It turns off with the eye again, and by itself when the player goes to another map, dies or leaves the game, or when
  the private battle it watches is over: the camera is back on the own ball.

## Open questions (not decided yet, do not fill in yourself)
None now.

## To do (decided, but for later)
- Playing on a phone, held sideways. Done: the sticks (see Controls), the view on a small screen (see World and view),
  the buttons and layout, the inventory, shop, bank and store, the windows and texts, and opening it from the home screen (see On a touch screen). Still to do: trying it on real
  phones.
- An inside for the brewery, like the smithy.
- Pets: a special reward for level 99 in all 7 elements (for example a golden pet that changes color, or two pets at once).
- Landmarks: small recognizable places along the long roads and trails (for example a campfire, a lookout
  or a fallen tree), to bring the world to life and help players find their way.
- Three future bosses for a group, in the open world. Moving sketches and first numbers (a guess, to be tuned) are in
  docs/sketches/new-bosses.html.
  - Old Caldera (lava): a tortoise as big as a hill, that wades through the rivers of lava of the Lava Lands. Nobody wakes her: she
    surfaces once an hour, walks a fixed way and passes three banks where players climb aboard. The fight is on her moving shell. A player who
    stands on a steam vent plugs it. There is always one more vent open than there are players: with all others plugged, the pressure
    bursts the last one, a plate flies off and the core can be hurt for 10 seconds. Every lost plate leaves less ground to stand on.
    It leaves the Caldera Boots (feet): super hot floor does half the damage to who wears them.
  - The Hollow Gale (air): a boss nobody can see, in the Sea of Grass of the Great Plain. Only the tall grass that bends shows where it is, and grass it
    walked over stays flat and shows nothing any more. Holding a kite in the wind for 60 seconds wakes it. In the fight the kite keeps pointing at it;
    who holds it cannot attack, and can hand it over. Fire burns the grass away.
    It leaves the Gale Boots (feet): who wears them does not walk slower while shooting.
  - The Rolling Mountain (earth): a great round rock on a slab that hangs in balance, on a new ledge on the Eastern Shelf of Stonecrown. It wakes when the players
    keep the slab level for 10 seconds. Their weight tilts the slab, and the rock rolls to the lowest side: so they steer it into the stone teeth
    at the edge, and each crash breaks off a layer. The pieces stay on the slab and have weight too. Inside is a quick, angry pangolin.
    It leaves the Mountain Gauntlets (hands): who wears them and has stood still for 2 seconds takes 20% less damage, until it walks.
- The Uncast: a future lava minigame for a group (not an open world boss), in the old forge in the Ember Vale. Players fill the crucible together with iron
  bars of the smelting job. The living metal cannot be hurt while it is liquid; with gates in the channels (E) the players choose the mould it flows into, and it rises
  in that form: a hammer, a serpent or a bell. A defeated form breaks its mould. The mould of the man is always last: small, with the
  blows of all forms before it. Sketch: docs/sketches/new-bosses.html.

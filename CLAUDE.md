# Prymoris
Multiplayer browser game with a top-down camera, like agar.io. Every character is a colored ball
(drawn top-down as what it is with simple shapes, but a ball for the game rules).

## Priorities
- Functionality comes first: things must work well, be logical and be well balanced.
- Visuals come second. Keep them simple: build every visual by combining simple shapes, drawn in
  code (e.g. a little man is a circle for the head and two circles for the arms on an oval body).
  No image assets.
- The game is for adults. Gameplay must be deep and hard to master, never simple. Before proposing a mechanic, look for the
  lazy strategy that always works and for tricks outside the game (such as sharing answers on Discord), and close them in the rules.

## Language
- Everything is in English: code, comments, tests, in-game text and names, documentation
  (including this file and docs/DESIGN.md) and commit messages.
- The only exception: chat communication with me is in Dutch.

## Stack
TypeScript everywhere. Monorepo with npm workspaces.
- packages/shared: types, constants and game rules (no DOM, no Node-specific code)
- packages/server: Node + ws, server-authoritative game logic
- packages/client: Vite + rendering and input

## Commands
- npm run dev:server / npm run dev:client
- npm test / npm run typecheck
- One test file (while working on it): npx vitest run src/<file>.test.ts, in the folder of its package. All tests take
  about 50 seconds: run them at the end of a step.
- npm run generate:map -w @prymoris/shared (after changing docs/frelyord.png or docs/town.png)
- npm run generate:town -w @prymoris/shared: draws docs/town.png with scripts/drawTown.cjs (the land) and scripts/townMarkers.cjs (spawns and
  creatures) and scripts/coastTerrain.cjs (dunes, shingle, cliffs, heath, bog, mudflat, salt marsh and grain fields) and scripts/eldergroveTerrain.cjs (the woods and floors of Eldergrove) and scripts/marshTerrain.cjs (the land of the Delta Marsh) and scripts/plainTerrain.cjs (the land of the Great Plain) and scripts/fireTerrain.cjs (the land of the Fire Lands and the Lava Lands) and scripts/frostTerrain.cjs (the land of Frostpeak) and scripts/stoneTerrain.cjs (the land of Stonecrown) and scripts/rockyTerrain.cjs (the land of the Rocky Shore) and scripts/townLandTerrain.cjs (the land, the roads and the lake around the town) and scripts/mendRoads.cjs (mends the roads that the other scripts left with gaps, spurs and loose ends) and scripts/placesTerrain.cjs (last: the ground of the points of interest), then generates the map data (about 2.5 minutes). Change the scripts, not the image
- npm run generate:frelyord -w @prymoris/shared: draws docs/frelyord.png with scripts/generateFrelyord.ts (Frelyord is
  generated, not drawn by hand: change the script, not the image), then generates the map data
- npm run generate:icons -w @prymoris/shared: draws the icon of the game for phones (packages/client/public) in code
- npm run build / npm start: build the client, then run the server that serves it (production).
  Set NODE_ENV=production to turn the debug features off. Hosting: see docs/HOSTING.md
- npm run deploy: gives the patch notes in docs/next-patch-notes.md (see Patch notes) the next version, commits and tags them, then runs
  flyctl deploy. Always deploy this way, never with a bare flyctl deploy (except to retry a failed one). See docs/HOSTING.md
- Videos (Remotion, in video/, not an npm workspace: run npm install there once). In video/: npm run studio (preview),
  npm run render -- Title out/title.mp4, npm run typecheck

## Where things are
- shared/protocol.ts: the messages between client and server.
- shared/stateDelta.ts: state messages have only what changed; the client fills in the rest.
- shared/frelyordMapData.ts, shared/townMapData.ts: generated from the map images; never edit or read them
  (map.ts parses them).
- shared/scenery.ts: the objects on the points of interest and what of them blocks; sceneryPlaces.ts: where they stand;
  client/scenery/: how they are drawn (pen.ts: the shapes with light and shadow; moving.ts: what moves).
- server/index.ts: the WebSocket server; game.ts: both maps and moving between them;
  world.ts: one map's balls and the order of a tick (the rules are in attacks, fightCredit, npcSpawns, playerItems,
  npcBehaviour, npcMovement, playerMovement, playerChoices, travels, altarUnlocks,
  regeneration, ...); playerProgress.ts: a player to and from what is saved; ballState.ts: a ball as clients see it;
  handleMessage.ts: what a client message does.
- The solo bosses: shared/solo/ (arenas, places, bones and the scene that is sent), server/solo/ (soloFight.ts: what the fights share; one file per boss;
  testSolo.ts: a bot that plays them out) and client/solo/ (soloView.ts draws a fight; one art file per boss).
- The crew jobs (for two to four players): shared/crew/ (names, fields, the scene that is sent), server/crew/ (crews.ts: coming and going;
  crewJob.ts: what the jobs share; one file per job; bots/ and measure.ts for balancing; crewStore.ts: the results) and client/crew/ (one art file per element).
- server tests share setup from testBalls.ts, testKeys.ts and testWorld.ts (the World tests,
  split by topic into world.<topic>.test.ts).
- client/main.ts: connection, windows and game loop; session.ts: what the client knows of the game being played;
  serverMessages.ts: what each message of the server does; mouseInput.ts: the mouse; effects.ts: what moves, fades or
  pops up; render.ts: draws a frame.

## Recipe: adding a job
1. shared/jobs.ts: the job's constants and its JobView (what the client sees of the minigame).
2. server/<job>.ts + test: the minigame (server decides timing and success).
3. server/jobGames.ts: register its factory.
4. client/jobViews/<job>.ts + test: draw the minigame; call it from client/jobViews/index.ts.
5. docs/DESIGN.md: the rules, and the job's row in the Jobs table.

## Promotion
Shorts and other promotion of the game follow the skill promo-short (.claude/skills/promo-short/SKILL.md), not the rules for building the game.
Its code is in video/ and never changes the game: if a video needs something from packages/, import it. Ask before changing the game for a video.

## Architecture rules
- The server is in charge: the client only sends input, the server decides the state.
- Game rules and constants live in shared or server, never in the client.
- New game logic always gets tests (vitest). Keep logic separate from rendering so it can be tested headless.

## Landscape rules (every map or sketch with land)
- Borders of areas never line up: neighbouring areas must not end on the same horizontal or vertical line, and no border
  (also a coast, a mountain edge or a snow line) runs straight for long.
- No recognizable shapes in nature: no squares, rectangles, circles or ovals. Only what people built may have them.
- Areas reach into each other in all directions, with both big and small spurs, bays and loose patches on both sides.
- Trails lead somewhere: a point of interest, the lair of a rare or specific NPC, or another trail. Avoid dead ends.
- Landscapes that belong together lie together, in a few big areas instead of many small ones. What borders on what follows
  the order of landscapes in docs/DESIGN.md ("Order of landscapes"): no grass straight into snow, no forest on the beach.
- Small patches only as a transition, close to a bigger area of the same kind. Never a loose bit of grass in the middle of rock.
- Muted colors for big areas.
- Look at the whole map before showing it, and check these rules.

## Changing a map
Do every bigger change of a map in this order:
1. Measure the map of now with a script: which landscapes touch each other and how often, and how many loose patches there are.
2. Lay out big areas that fit the places in them (a farm in a meadow, a marsh behind a mudflat), and put the transitions between them by
   rule. Do not repair spot by spot. Roads, buildings, special places and creatures stay where they are, unless I ask otherwise.
3. Make a sketch in docs/sketches/ of now and the plan next to each other, with the names of the areas and a legend. Measure it in the same
   way, look at it, and improve it until it is right.
4. Show me the sketch with the areas, the transitions and the numbers before and after, and wait for my approval. Do not touch the real map before.
5. Build it in the script that draws the map, with tests for the forbidden transitions and that every creature can still be reached.

## Game specification
The full game rules are in docs/DESIGN.md. Do not read it whole: list its table of contents
(the `## ` and `### ` headings), then read the sections relevant to the task, and always the
section "Open questions".
Do not invent rules that are not in it. If something is listed as an open question, ask me.
Update docs/DESIGN.md when a rule changes.

## Patch notes
Before every deploy, write docs/next-patch-notes.md from the commits since the last version tag, for players:
- The first line is a title that says what the update is about ("# Play on your phone", at most 60 characters).
- Simple, short sentences that a new player understands: what changed for them, not how it was made. Explain or avoid
  game terms, and leave out exact numbers that do not help.
- Only what is interesting for players. Never the admin window, developer and debug features, the server, tests,
  documentation or refactoring. Put small commits about the same thing in one line, and leave out steps in between.
- Never tell which bones there are, which creatures leave them, or which bones make which skeleton at the Bone Pit: players find
  that out themselves (see Solo bosses in docs/DESIGN.md). The names of the skeletons and what they leave are no secret.
- Not sure whether something belongs in it? Ask me, before deploying.
- With more than about 5 lines, group them: a plain line as the heading ("Fighting"), "- " lines below it, and an empty
  line between groups. The news board shows plain text, so no other markdown.

## Way of working
- For larger tasks, first make a short plan and wait for my approval.
- Work in small steps. Typecheck and tests must pass before you are done (a hook also checks this before every commit).
- Check what is visible in the game in the Claude browser (the built-in browser; servers in .claude/launch.json). No Playwright.
- Commit after every working step with a clear message.

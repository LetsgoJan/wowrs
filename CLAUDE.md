# WoWRS (working title)
Multiplayer browser game with a top-down camera, like agar.io. Every character is a colored ball
(drawn top-down as what it is with simple shapes, but a ball for the game rules).
Focus is 100% functionality, not visuals. Use simple shapes and colors, no assets.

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
- npm run generate:map -w @wowrs/shared (after changing docs/map.png)
- npm run build / npm start: build the client, then run the server that serves it (production).
  Set NODE_ENV=production to turn the debug features off. Hosting: see docs/HOSTING.md

## Architecture rules
- The server is in charge: the client only sends input, the server decides the state.
- Game rules and constants live in shared or server, never in the client.
- New game logic always gets tests (vitest). Keep logic separate from rendering so it can be tested headless.

## Game specification
The full game rules are in docs/DESIGN.md. Read it before working on gameplay.
Do not invent rules that are not in it. If something is listed as an open question, ask me.
Update docs/DESIGN.md when a rule changes.

## Way of working
- For larger tasks, first make a short plan and wait for my approval.
- Work in small steps. Typecheck and tests must pass before you are done.
- Commit after every working step with a clear message.

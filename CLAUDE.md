# WoWRS
Een RuneScape-achtige browsergame.

## Stack
TypeScript overal. Client: Phaser 3 + Vite. Server: Node + ws. Monorepo met npm workspaces.

## Structuur
- packages/shared: types en spelregels (geen DOM, geen Node-specifieke code)
- packages/server: server-autoritatieve spellogica
- packages/client: rendering en input
- content/: items, skills, monsters als JSON

## Commando's
- npm run dev:server / npm run dev:client
- npm test / npm run typecheck

## Regels
- Spelregels staan in shared of server, nooit in de client.
- Nieuwe spellogica krijgt altijd tests.
- Werk in kleine stappen; typecheck en tests moeten slagen voor je klaar bent.
- Windows/PowerShell: gebruik geen bash-only commando's.
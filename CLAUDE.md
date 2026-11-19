# WoWRS (werktitel)
Multiplayer browsergame met een top-down camera, zoals agar.io. Elk personage is een gekleurd balletje.
Focus is 100% functionaliteit, niet visuals. Gebruik simpele vormen en kleuren, geen assets.

## Stack
TypeScript overal. Monorepo met npm workspaces.
- packages/shared: types, constanten en spelregels (geen DOM, geen Node-specifieke code)
- packages/server: Node + ws, server-autoritatieve spellogica
- packages/client: Vite + rendering en input

## Commando's
- npm run dev:server / npm run dev:client
- npm test / npm run typecheck

## Architectuurregels
- De server is de baas: de client stuurt alleen input, de server bepaalt de toestand.
- Spelregels en constanten staan in shared of server, nooit in de client.
- Nieuwe spellogica krijgt altijd tests (vitest). Houd logica los van rendering, zodat ze headless testbaar is.

## Gamespecificatie
De volledige spelregels staan in docs/DESIGN.md. Lees dat voordat je aan gameplay werkt.
Verzin geen regels die daar niet staan. Staat iets als open vraag vermeld, vraag het dan aan mij.
Pas docs/DESIGN.md aan als een regel verandert.

## Werkwijze
- Maak bij grotere taken eerst een kort plan en wacht op mijn akkoord.
- Werk in kleine stappen. Typecheck en tests moeten slagen voordat je klaar bent.
- Commit na elke werkende stap met een duidelijke boodschap.
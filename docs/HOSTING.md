# Hosting

The game runs as one Node process: it runs the game server, accepts WebSockets on `/ws` and serves
the built client. It is hosted on [Fly.io](https://fly.io) as the app `prymoris`, at
https://prymoris.fly.dev, on one machine in Frankfurt (`fra`), with a volume for the character database.
Until 25 December 2026 the game was called WoWRS, at wowrs.fly.dev (see The old address).

## Why exactly one machine that never stops
The game world lives in the server's memory. A second machine would run a second, separate world,
and a stopped machine loses the world. `fly.toml` therefore turns automatic stopping off and keeps
one machine running. Every deploy restarts the server, which also resets the world
(the NPCs); the characters are kept (see below).

## Character database
Characters (name, hashed PIN and progress), the friends and their messages, the matches of the arena, the
last chat lines and the dev and news boards are kept in an SQLite file, `characters.db`, in the folder `DATA_DIR`. Locally that is `data/` in the repository (not committed); on Fly it is `/data`,
where the volume `prymoris_data` is mounted, so it survives deploys and restarts.
The server saves everyone every 30 seconds, on disconnect and when it is stopped (Fly sends SIGINT
on a deploy; `fly logs` then shows "SIGINT: saving characters and stopping"). After an unexpected error
it saves everyone too and stops with exit code 1 ("unexpected error" in the log), so Fly starts it again.

A volume lives on one physical host. Fly makes a daily snapshot of it and keeps it for 5 days:
`fly volumes list` shows the volume, `fly volumes snapshots list <volume id>` its snapshots.

Fly no longer offers new volumes in Amsterdam (`ams`), so the app moved to Frankfurt (`fra`),
the closest region that does. Volumes and machines must be in the same region.

## Developers
`DEV_ACCOUNTS` holds the names of the accounts of the developers, with a comma between them
(case-sensitive). They post under "Dev" on the dev board and can delete everything on it, and they have the
admin window in the menu, to change every table (after giving their PIN again). Give these accounts a long PIN. On Fly it is in
`fly.toml`; locally in the file `.env` in the root of the repository (not committed): `DEV_ACCOUNTS=Name`.
Create the account before its name goes in here: whoever registers that name is a developer.

## Run the production build locally
```
npm run build
npm start
```
Then open http://localhost:2567. Set `NODE_ENV=production` to turn the debug features off, as on Fly.

## First deploy (once)
1. Create an account on fly.io (a credit card is required; billing is pay-as-you-go).
2. Install flyctl: https://fly.io/docs/flyctl/install/
3. Log in: `fly auth login`
4. Create the app: `fly apps create prymoris`
5. Create the volume for the character database: `fly volumes create prymoris_data --region fra --size 1`
6. Deploy: `fly deploy` (the image is built on Fly's servers; Docker is not needed locally)
7. Make sure exactly one machine runs: `fly scale count 1`

## Moving from Amsterdam to Frankfurt (once, for the app that already ran in ams)
1. Create the volume: `fly volumes create prymoris_data --region fra --size 1`
2. Remove the old machine in Amsterdam: `fly machine list` shows its id, then
   `fly machine destroy <id> --force`
3. Deploy: `fly deploy`. It creates a new machine in Frankfurt with the volume mounted.
4. Check: `fly status` shows one machine in `fra`; `fly logs` shows
   "characters database: /data/characters.db".

## Every update
Write the patch notes in `docs/next-patch-notes.md`: `# Title` on the first line, the text below it (how to write them:
Patch notes in CLAUDE.md). Commit everything, then run `npm run deploy`. It:
1. stops when tracked files have changes that are not committed (Fly uploads the files on disk, so they would go
   along without being in the patch notes);
2. takes the next version: 1 more in the last number of the version before (the first is 0.0.1), or the one given:
   `npm run deploy -- 0.1.0`;
3. reads the patch notes from `docs/next-patch-notes.md`, and stops when they are missing or have no title, with a list
   of the commits since the version before (the tag `v<version>`) to write them from. It also lists the commits made
   after the patch notes were written. It moves the patch notes into `packages/shared/src/patchNotesData.ts` and
   removes `docs/next-patch-notes.md`;
4. commits that ("Patch notes 0.0.1"), tags the commit `v0.0.1` and runs `flyctl deploy`.

When the server starts it puts the patch notes of a new version on the news board (see News board in
docs/DESIGN.md). A developer changes them there, in the game, not in the file: what was changed on the board stays,
and patch notes deleted on the board do not come back. `npm run deploy -- --no-deploy` only makes the patch notes.
When `flyctl deploy` fails, the patch notes are committed already: run `flyctl deploy` again, not `npm run deploy`.
The tags stay local unless they are pushed (`git push --tags`).

Players lose the connection while the server restarts. Their page then asks
the server every 3 seconds (for at most 5 minutes) whether it is back; when it serves a newer client (another
hashed script in `index.html`), the page reloads itself and says "The game was updated." A page that was left on
the title screen checks the same before it connects. `index.html` is never cached, the hashed scripts forever.

The server sends the scripts, styles and the page compressed (brotli, or gzip for who does not know that). It compresses
a file at the first request and then keeps it in memory.

## Useful commands
- `fly logs`: the server's output (joins, connection errors)
- `fly status`: the machine and its state
- `fly ssh console`: a shell on the machine
- `fly volumes list`: the volume with the character database

## Files
- `Dockerfile`: builds the client and starts the server (with `node` itself, so it gets the SIGINT of a deploy)
- `packages/shared/scripts/deploy.ts`: `npm run deploy`
- `fly.toml`: region, port, always-on machine, connection limit, health check, machine size,
  the volume and where it is mounted

## itch.io
The page on itch.io gets `itch/index.html`, in a zip with only that file. It shows https://prymoris.fly.dev in an iframe, so
players there always have the version of the server and a deploy needs no new upload. The server must therefore keep allowing
other sites to show the game (no `X-Frame-Options` or `frame-ancestors` header). The browser keeps its storage apart per site:
a guest from prymoris.fly.dev is another guest on itch.io; an account works on both.

## The old address
A Fly app cannot get another name, so the game moved to a new app, `prymoris`, with a volume made from a snapshot of the
old one. The old app, `wowrs`, only shows that the game moved, with a button to the new address (`old-address/`, deployed from that folder with
`flyctl deploy`). Its volume `wowrs_data` still has the characters of the moment of the move, as a backup.
A browser keeps its storage per address, so the button takes the guest of this browser along in the link, after the `#`.
The game saves it, unless that browser has a guest at the new address already. Settings do not come along.
To try it locally: `NEW_ADDRESS=http://localhost:5173/ PORT=8099 node old-address/server.mjs`.

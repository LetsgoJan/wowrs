# Hosting

The game runs as one Node process: it runs the game server, accepts WebSockets on `/ws` and serves
the built client. It is hosted on [Fly.io](https://fly.io) as the app `wowrs`, at
https://wowrs.fly.dev, on one machine in Frankfurt (`fra`), with a volume for the character database.

## Why exactly one machine that never stops
The game world lives in the server's memory. A second machine would run a second, separate world,
and a stopped machine loses the world. `fly.toml` therefore turns automatic stopping off and keeps
one machine running. Every deploy restarts the server, which also resets the world
(the NPCs); the characters are kept (see below).

## Character database
Characters (name, hashed PIN and progress), the last chat lines and the dev board are kept in an SQLite file, `characters.db`, in the
folder `DATA_DIR`. Locally that is `data/` in the repository (not committed); on Fly it is `/data`,
where the volume `wowrs_data` is mounted, so it survives deploys and restarts.
The server saves everyone every 30 seconds, on disconnect and when it is stopped (Fly sends SIGINT
on a deploy; `fly logs` then shows "SIGINT: saving characters and stopping").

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
4. Create the app: `fly apps create wowrs`
5. Create the volume for the character database: `fly volumes create wowrs_data --region fra --size 1`
6. Deploy: `fly deploy` (the image is built on Fly's servers; Docker is not needed locally)
7. Make sure exactly one machine runs: `fly scale count 1`

## Moving from Amsterdam to Frankfurt (once, for the app that already ran in ams)
1. Create the volume: `fly volumes create wowrs_data --region fra --size 1`
2. Remove the old machine in Amsterdam: `fly machine list` shows its id, then
   `fly machine destroy <id> --force`
3. Deploy: `fly deploy`. It creates a new machine in Frankfurt with the volume mounted.
4. Check: `fly status` shows one machine in `fra`; `fly logs` shows
   "characters database: /data/characters.db".

## Every update
Commit, then run `fly deploy`. Players lose the connection while the server restarts. Their page then asks
the server every 3 seconds (for at most 5 minutes) whether it is back; when it serves a newer client (another
hashed script in `index.html`), the page reloads itself and says "The game was updated." A page that was left on
the title screen checks the same before it connects. `index.html` is never cached, the hashed scripts forever.

## Useful commands
- `fly logs`: the server's output (joins, connection errors)
- `fly status`: the machine and its state
- `fly ssh console`: a shell on the machine
- `fly volumes list`: the volume with the character database

## Files
- `Dockerfile`: builds the client and starts the server with `npm start`
- `fly.toml`: region, port, always-on machine, connection limit, health check, machine size,
  the volume and where it is mounted

# Hosting

The game runs as one Node process: it runs the game server, accepts WebSockets on `/ws` and serves
the built client. It is hosted on [Fly.io](https://fly.io) as the app `wowrs`, at
https://wowrs.fly.dev, on one machine in Amsterdam (`ams`).

## Why exactly one machine that never stops
The game world lives in the server's memory. A second machine would run a second, separate world,
and a stopped machine loses the world. `fly.toml` therefore turns automatic stopping off and keeps
one machine running. Every deploy restarts the server, which also resets the world.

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
5. Deploy: `fly deploy` (the image is built on Fly's servers; Docker is not needed locally)
6. Make sure exactly one machine runs: `fly scale count 1`

## Every update
Commit, then run `fly deploy`.

## Useful commands
- `fly logs`: the server's output (joins, connection errors)
- `fly status`: the machine and its state
- `fly ssh console`: a shell on the machine

## Files
- `Dockerfile`: builds the client and starts the server with `npm start`
- `fly.toml`: region, port, always-on machine, connection limit, health check, machine size

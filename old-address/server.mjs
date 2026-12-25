import { createServer } from "node:http";

/** Sends everyone who opens the old address of the game to the new one (see docs/HOSTING.md). */
const NEW_ADDRESS = "https://prymoris.fly.dev/";

// The script is in /assets/, like that of the game: a page of the game that is still open sees another script than
// its own there, takes it for an update and reloads itself, and so it goes to the new address too.
const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Prymoris</title>
    <link rel="canonical" href="${NEW_ADDRESS}" />
    <script src="/assets/moved.js"></script>
    <style>body { background: #000; color: #e8c467; font-family: serif; text-align: center; padding-top: 30vh; } a { color: inherit; }</style>
  </head>
  <body><p>The game moved to <a href="${NEW_ADDRESS}">prymoris.fly.dev</a>.</p></body>
</html>
`;

const server = createServer((req, res) => {
  const script = req.url === "/assets/moved.js";
  res.writeHead(200, {
    "Content-Type": script ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
  });
  res.end(script ? `location.replace(${JSON.stringify(NEW_ADDRESS)});` : PAGE);
});
server.listen(Number(process.env.PORT ?? 8080), "0.0.0.0");
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));

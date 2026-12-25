import { createServer } from "node:http";

/** Tells everyone who opens the old address of the game that it moved to the new one (see docs/HOSTING.md). */
const NEW_ADDRESS = process.env.NEW_ADDRESS ?? "https://prymoris.fly.dev/";

// The script is in /assets/, like that of the game: a page of the game that is still open sees another script than
// its own there, takes it for an update and reloads itself, and so it shows this page too.
const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>We have moved - Prymoris</title>
    <link rel="canonical" href="${NEW_ADDRESS}" />
    <script defer src="/assets/moved.js"></script>
    <style>
      body {
        box-sizing: border-box; min-height: 100vh; margin: 0; padding: 24px;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        background: radial-gradient(circle at 50% 30%, #3a2440, #0d0a14 70%);
        color: #f3e6c8; font: 20px/1.5 Georgia, serif; text-align: center;
      }
      h1 { margin: 0 0 12px; color: #e8c467; font-size: clamp(34px, 8vw, 60px); line-height: 1.1; }
      p { max-width: 560px; margin: 0 0 14px; }
      a {
        margin: 14px 0 22px; padding: 14px 30px; border: 2px solid #2a1608; border-radius: 6px;
        background: linear-gradient(#7a4a22, #55300f); color: #ffe2a0; font-size: 24px; text-decoration: none;
      }
      a:hover, a:focus-visible { background: linear-gradient(#8f5a2c, #6a3f17); outline: 2px solid #e8c467; }
      small { max-width: 480px; color: #b9a98a; font-size: 16px; }
    </style>
  </head>
  <body>
    <h1>We have moved!</h1>
    <p>WoWRS is now called <strong>Prymoris</strong>, and the game has a new address.</p>
    <a id="play" href="${NEW_ADDRESS}">Play at prymoris.fly.dev</a>
    <p>Your account and character moved along: log in with the same name and PIN.</p>
    <small><span id="guests">Guests: open this page in the browser you played in to take your character along.</span> Remember to update your bookmark.</small>
  </body>
</html>
`;

/**
 * Enter goes to the new address right away. A guest of this browser goes along after the #, which browsers do not send
 * to the server (see movedGuest in packages/client/src/guestAccount.ts).
 */
const SCRIPT = `
const play = document.getElementById("play");
play.focus();
try {
  const guest = JSON.parse(localStorage.getItem("wowrs-guest"));
  if (guest && typeof guest.name === "string" && typeof guest.token === "string") {
    play.href += "#guest=" + encodeURIComponent(JSON.stringify({ name: guest.name, token: guest.token }));
    document.getElementById("guests").textContent = "You played here as " + guest.name + ": the button takes your character along.";
  }
} catch {
  // No guest to read, or the browser blocks storage: the button just goes to the new address.
}
`;

const server = createServer((req, res) => {
  const script = req.url === "/assets/moved.js";
  res.writeHead(200, {
    "Content-Type": script ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8",
    "Cache-Control": "no-cache",
  });
  res.end(script ? SCRIPT : PAGE);
});
server.listen(Number(process.env.PORT ?? 8080), "0.0.0.0");
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit(0));

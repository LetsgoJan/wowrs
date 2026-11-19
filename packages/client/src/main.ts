import "./style.css";
import {
  MAX_NAME_LENGTH,
  NAME_ERROR_TEXT,
  SERVER_PORT,
  parseServerMessage,
  type ClientMessage,
} from "@wowrs/shared";
import { listenToKeyboard } from "./input";
import { HealthBarFader } from "./healthBar";
import { XpBarFader } from "./xpBar";
import { LevelUpPopups } from "./levelUpPopups";
import { InspectMode } from "./inspect";
import { ElementInfoPopup } from "./elementInfo";
import { INTERPOLATION_DELAY_MS, SnapshotBuffer } from "./interpolation";
import { render } from "./render";

const form = document.querySelector<HTMLFormElement>("#start")!;
const nameInput = document.querySelector<HTMLInputElement>("#name")!;
const errorText = document.querySelector<HTMLParagraphElement>("#error")!;
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;

nameInput.maxLength = MAX_NAME_LENGTH;

let socket: WebSocket | null = null;
let myId: string | null = null;
const snapshots = new SnapshotBuffer();
const healthBars = new HealthBarFader();
const xpBars = new XpBarFader();
const levelUps = new LevelUpPopups();
const elementInfo = new ElementInfoPopup();

// Inspect mode (hold I): shows all levels and stats. Leaving it dismisses
// XP bars and level up popups and keeps new ones away for a while.
const inspect = new InspectMode();
inspect.onExit(() => {
  xpBars.dismiss();
  levelUps.dismiss();
  elementInfo.dismiss();
});

function send(msg: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN && myId) socket.send(JSON.stringify(msg));
}

function showStartScreen(error: string): void {
  socket = null;
  myId = null;
  snapshots.clear();
  healthBars.clear();
  xpBars.clear();
  levelUps.clear();
  elementInfo.clear();
  inspect.reset();
  canvas.hidden = true;
  form.hidden = false;
  errorText.textContent = error;
  nameInput.focus();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (socket) return; // already connecting
  errorText.textContent = "";

  const ws = new WebSocket(`ws://${location.hostname}:${SERVER_PORT}`);
  socket = ws;
  ws.addEventListener("open", () => {
    ws.send(JSON.stringify({ type: "join", name: nameInput.value } satisfies ClientMessage));
  });
  ws.addEventListener("message", (event) => {
    const msg = parseServerMessage(String(event.data));
    if (!msg) return;
    if (msg.type === "joined") {
      myId = msg.id;
      form.hidden = true;
      canvas.hidden = false;
    } else if (msg.type === "joinError") {
      ws.close();
      showStartScreen(NAME_ERROR_TEXT[msg.error]);
    } else if (msg.type === "died") {
      showStartScreen("You died.");
      ws.close();
    } else if (msg.type === "state") {
      snapshots.push(performance.now(), msg.balls);
    }
  });
  ws.addEventListener("close", () => {
    if (socket === ws) showStartScreen(myId ? "Lost connection to the server." : "Cannot reach the server.");
  });
});

listenToKeyboard({
  onMove: (input) => send({ type: "input", ...input }),
  onElement: (element) => send({ type: "setElement", element }),
  onDebugDamage: () => send({ type: "debugDamage" }),
  onDebugLevel: (change) => send({ type: "debugLevel", change }),
  onInspectStart: () => inspect.press(performance.now()),
  onInspectEnd: () => inspect.release(performance.now()),
});

function frame() {
  if (myId) {
    const now = performance.now();
    const balls = snapshots.sample(now - INTERPOLATION_DELAY_MS);
    healthBars.update(now, balls);
    const me = balls.find((p) => p.id === myId);
    if (me) {
      const showPopups = !inspect.isQuiet(now);
      xpBars.update(now, me.elementXp, showPopups);
      levelUps.update(now, me.elementLevels, showPopups);
      elementInfo.update(now, me.element, showPopups);
    }
    render(
      canvas,
      balls,
      myId,
      (id) => healthBars.alpha(id, now),
      (element) => xpBars.alpha(element, now),
      levelUps.visible(now),
      elementInfo.alpha(now),
      inspect.active,
      now,
    );
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

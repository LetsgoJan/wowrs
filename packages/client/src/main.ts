import "./style.css";
import {
  MAX_NAME_LENGTH,
  NAME_ERROR_TEXT,
  SERVER_PORT,
  parseServerMessage,
  type ClientMessage,
} from "@wowrs/shared";
import { listenToKeyboard } from "./input";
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

function send(msg: ClientMessage): void {
  if (socket?.readyState === WebSocket.OPEN && myId) socket.send(JSON.stringify(msg));
}

function showStartScreen(error: string): void {
  socket = null;
  myId = null;
  snapshots.clear();
  canvas.hidden = true;
  form.hidden = false;
  errorText.textContent = error;
  nameInput.focus();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (socket) return; // al bezig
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
    } else if (msg.type === "state") {
      snapshots.push(performance.now(), msg.players);
    }
  });
  ws.addEventListener("close", () => {
    if (socket === ws) showStartScreen(myId ? "Verbinding met de server verbroken." : "Kan de server niet bereiken.");
  });
});

listenToKeyboard({
  onMove: (input) => send({ type: "input", ...input }),
  onElement: (element) => send({ type: "setElement", element }),
});

function frame() {
  if (myId) render(canvas, snapshots.sample(performance.now() - INTERPOLATION_DELAY_MS), myId);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

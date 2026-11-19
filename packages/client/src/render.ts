import { BALL_RADIUS, ELEMENT_COLORS, WORLD_SIZE, type PlayerState } from "@wowrs/shared";

const GRID_SPACING = 100;

/** Tekent de wereld met de camera gecentreerd op de eigen speler. */
export function render(canvas: HTMLCanvasElement, players: PlayerState[], myId: string | null): void {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  }

  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#ddd"; // buiten de wereld
  ctx.fillRect(0, 0, width, height);

  const me = players.find((p) => p.id === myId);
  const camX = me ? me.x : WORLD_SIZE / 2;
  const camY = me ? me.y : WORLD_SIZE / 2;
  ctx.translate(width / 2 - camX, height / 2 - camY);

  // Wereld + raster, zodat je ziet dat je beweegt.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
  ctx.strokeStyle = "#eee";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= WORLD_SIZE; i += GRID_SPACING) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, WORLD_SIZE);
    ctx.moveTo(0, i);
    ctx.lineTo(WORLD_SIZE, i);
  }
  ctx.stroke();
  ctx.strokeStyle = "#000";
  ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  // Ballen: kleur = element, rand zwart = speler, grijs = NPC.
  ctx.font = "10px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (const p of players) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = ELEMENT_COLORS[p.element];
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.isNpc ? "#888" : "#000";
    ctx.stroke();

    ctx.fillStyle = "#000";
    ctx.fillText(p.name, p.x, p.y - BALL_RADIUS - 4);
  }
}

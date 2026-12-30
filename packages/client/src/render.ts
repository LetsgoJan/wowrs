import {
  type GameMap,
  ALDOUS,
  ANCIENT_TREE,
  BALANCED_XP,
  BULLET_RADIUS,
  ELEMENT_COLORS,
  perElement,
  worldSize,
  type Element,
  type BallState, type Bounds,
  type Bank,
  type PlayerPossessions,
  type Bounty,
  type JobView,
  type QuestView,
  type WorkState,
  STAY_SPEECH,
  capitalize,
} from "@prymoris/shared";
import { drawDragged, drawInventory, type Bag } from "./inventoryScreen";
import type { DraggedItem } from "./inventoryDrag";
import type { VisibleCooldown } from "./potionCooldown";
import { HEALTHBAR_HEIGHT, healthBarPlace } from "./healthBar";
import { drawPopups, type VisibleDamage, type VisibleHitPopup } from "./hitPopups";
import { drawNotice, type VisibleCoinPopup } from "./jobFeedback";
import { drawOwnJob, drawWork } from "./jobViews";
import { drawCarriedBody, drawQuestPlaces, drawShield } from "./questPlaces";
import { drawElementBar, drawRecallSpell, drawStyleButtons } from "./elementBar";
import type { UnlockPhase } from "./spellUnlock";
import { drawShop } from "./shopScreen";
import { bankTooltip, drawBank } from "./bankScreen";
import { drawStore } from "./storeScreen";
import { drawForge, type ForgeView } from "./forgeScreen";
import { drawTooltip, tooltipAt } from "./itemTooltip";
import { drawLevelUpPopups, type VisiblePopup } from "./levelUpPopups";
import { drawZoneTitle } from "./zoneTitle";
import { drawStatsPanel } from "./statsPanel";
import { drawBattleWall } from "./battleWall";
import { drawTerrain } from "./terrain";
import { drawFountainWater, drawMovingLandmarks } from "./landmarkSprites";
import { drawMovingScenery } from "./scenery";
import { drawLabels } from "./labels";
import type { Obstacle } from "./labelLayout";
import { FacingTracker, NPC_OUTLINE, PLAYER_OUTLINE, drawFigure } from "./figure";
import { drawAncientBoss, isAncientBoss } from "./ancientBoss";
import { drawAncientTree } from "./ancientTree";
import { drawNpc } from "./npcSprites";
import { drawSpeechBubble } from "./speechBubbles";
import { PetFollower } from "./petMotion";
import { drawPet } from "./petSprites";
import { drawActionHints, gapAboveBall, type ActionHint } from "./actionHint";
import { drawProjectiles, type VisibleProjectile, type VisibleShooter } from "./projectiles";
import { drawSticks, type VisibleStick } from "./sticks";
import { drawAuraUnder, drawEffectsOver, drawLifeSteal } from "./statusEffects";
import { drawSwing, type VisibleSwing } from "./swings";
import { heldWeapon } from "./weapons";

/** A frozen ball gets a light blue ring this far outside its edge. */
const FROZEN_RING_COLOR = "#9be7ff";
const FROZEN_RING_GAP = 4;

/** Fire bullets: a yellow core with an orange edge. */
const BULLET_COLOR = "#fff176";
const BULLET_EDGE_COLOR = "#ff6d00";

/** What is drawn instead of the world: the arena of a solo boss (SoloPicture), or the field of a crew job (CrewPicture). */
export interface Stage {
  /** The balls without a name and health. */
  readonly quiet: ReadonlySet<string>;
  under(ctx: CanvasRenderingContext2D): void;
  body(ctx: CanvasRenderingContext2D, ball: BallState): boolean;
  over(ctx: CanvasRenderingContext2D): void;
  shots(ctx: CanvasRenderingContext2D, projectiles: readonly VisibleProjectile[]): void;
  screen(ctx: CanvasRenderingContext2D, width: number, height: number): void;
}

export interface OwnOverlay {
  /** The arena of a solo boss or the field of a crew job, instead of the world. */
  solo?: Stage | null;
  /** Where the free camera of a developer looks, when it is on (see Free camera in docs/DESIGN.md). */
  camera?: { x: number; y: number } | null;
  /** The own ball as it was when the player died, until it respawns: the camera stays there. It is not drawn. */
  fallen?: BallState | null;
  /** The own coins and inventory, when the inventory screen is open. */
  inventory?: Bag | null;
  /** The time until the next potion can be drunk, or null: shown on the potions in the inventory. */
  potionCooldown?: VisibleCooldown | null;
  /** The name of the zone the player just walked into. */
  zoneTitle?: { text: string; alpha: number } | null;
  /** The quest "Forty Paces" of the own player: it changes how its places look. */
  quest?: QuestView | null;
  /** A job message above the elemental spells. */
  notice?: { text: string; alpha: number } | null;
  coinPopups?: readonly VisibleCoinPopup[];
  /** The damage that balls just took. */
  damage?: readonly VisibleDamage[];
  /** The XP the own player just earned. */
  xpPopup?: VisibleHitPopup | null;
  /** What everybody sees of the jobs on this map (bubble spots, ...). */
  work?: WorkState | null;
  /** The minigame of the job the own player is doing. */
  job?: JobView | null;
  /** The bounty of the own player, or null. */
  bounty?: Bounty | null;
  /** What E and T do here ("Press E to talk"): tooltips above the own name. */
  hints?: readonly ActionHint[];
  /** Speech bubbles of job NPCs (by ball id), only for the own player. */
  speech?: readonly { npcId: string; text: string }[];
  /** The Wizard's shop, when it is open: drawn with the player's possessions. */
  shop?: PlayerPossessions | null;
  /** The own bank, when its window is open. */
  bank?: Bank | null;
  /** The page of the bank, on a touch screen. */
  bankPage?: number;
  /** The item of the inventory or the bank that is being dragged, if any. */
  dragged?: DraggedItem | null;
  /** Whether the General Store window is open: a click on armour in the inventory sells it. */
  store?: boolean;
  /** What the forge window shows, when it is open. */
  forge?: ForgeView | null;
  /** The elemental spells and the recall spell do not show: the player does not have them yet (its first steps). */
  noSpells?: boolean;
  /** There is nobody to fight: no combat styles, and no weapons (a crew job). */
  noStyles?: boolean;
  /** The edges that the player cannot leave (of a private battle, or of the starting zone), or null. */
  wall?: Bounds | null;
  /** How black the screen is (into and out of a private battle): 0 to 1. */
  black?: number;
  /** Where the mouse is on the screen, or null: hovering over an item shows a tooltip. */
  mouse?: { x: number; y: number } | null;
  /** The sticks under the thumbs on a touch screen. */
  sticks?: readonly VisibleStick[];
  /** The projectiles of ranged and magic flying now. */
  projectiles?: readonly VisibleProjectile[];
  /** The players that shoot now, by ball id. */
  shooters?: ReadonlyMap<string, VisibleShooter>;
  /** The swings of melee going on now, by ball id. */
  swings?: ReadonlyMap<string, VisibleSwing>;
  /** Where the animation of a spell unlocked at an altar is, or null when it has none. */
  unlocking?: (element: Element) => UnlockPhase | null;
  /** When (timeMs) the own job started (see restartsClock), for minigames the client animates itself (the woodcutting ring). */
  jobStartedAt?: number;
}

/** The direction each character faces, from its moves. */
const facing = new FacingTracker();
/** Where the pets of the players are. */
const pets = new PetFollower();
/** The tail of the bubble of a Wizard above the screen ends this far below its top edge (px): two lines of text fit. */
const CALL_FROM_TOP = 62;

/**
 * Draws the world with the camera centered on the own player.
 * `healthBarAlpha` gives per ball how visible the health bar is (0..1).
 */
export function render(
  canvas: HTMLCanvasElement,
  /** The map the player is on. */
  map: GameMap,
  /** How many times bigger the world is drawn (see ViewZoom). */
  zoom: number,
  balls: BallState[],
  bullets: readonly { x: number; y: number }[],
  myId: string | null,
  healthBarAlpha: (id: string) => number,
  xpBarAlpha: (element: Element) => number,
  levelUpPopups: VisiblePopup[],
  inspecting: boolean,
  timeMs: number,
  /** The direction the own character faces (from its movement keys), or null: as it last moved. */
  myFacing: number | null = null,
  /** What only the own player sees: its inventory screen (when open), a job notice and coin popups. */
  own: OwnOverlay = {},
): void {
  const { inventory = null, notice = null, coinPopups = [], work = null, job = null, jobStartedAt = 0 } = own;
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  // Whole pixels: a canvas has no half ones, so comparing with a fraction would make it again every frame.
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#000"; // outside the world: black
  ctx.fillRect(0, 0, width, height);

  const me = balls.find((p) => p.id === myId) ?? own.fallen;
  const world = worldSize(map);
  const camX = own.camera ? own.camera.x : me ? me.x : world.width / 2;
  const camY = own.camera ? own.camera.y : me ? me.y : world.height / 2;
  // Zoomed in, the part of the world on screen is smaller.
  ctx.translate(width / 2, height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  const { solo } = own;
  if (solo) solo.under(ctx);
  else {
    drawTerrain(ctx, map, camX, camY, width / zoom, height / zoom, work);
    if (work) drawWork(ctx, work, timeMs);
    drawQuestPlaces(ctx, map, own.quest ?? null, timeMs);
    drawFountainWater(ctx, map, timeMs);
    drawMovingLandmarks(ctx, map, timeMs);
    drawMovingScenery(ctx, map, camX, camY, width / zoom, height / zoom, timeMs);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, world.width, world.height);
  }

  // Players: a simple figure seen from above in the color of their element. NPCs: drawn as what
  // they are (see npcSprites). Both face the way they last moved.
  facing.keepOnly(balls.map((p) => p.id));
  // Pets float behind their players, under every character.
  const withPet = balls.filter((p) => p.pet && !p.isNpc);
  pets.keepOnly(withPet.map((p) => p.id));
  for (const p of withPet) drawPet(ctx, p.pet!, pets.update(p.id, p.x, p.y, timeMs));
  for (const p of balls) {
    const swing = own.swings?.get(p.id);
    const tracked = facing.update(p.id, p.x, p.y);
    const shooter = own.shooters?.get(p.id);
    // Who swings or shoots looks where it does that. The own character faces the way its keys point, so a correction from the
    // server that moves it back a little does not turn it around.
    const angle = swing && !swing.swing.round ? swing.swing.angle : shooter ? shooter.angle : p.id === myId && myFacing !== null ? myFacing : tracked;
    const { x, y } = p;
    drawAuraUnder(ctx, p, timeMs);
    // Players hold the weapon of their combat style, but not while they work.
    const armed = !p.isNpc && !own.noStyles && !(p.id === myId && job);
    const held = armed ? heldWeapon(p.style, p.element, { swinging: !!swing, shot: shooter?.progress }) : null;
    if (!p.isNpc) drawFigure(ctx, x, y, angle, ELEMENT_COLORS[p.element], PLAYER_OUTLINE, p.recall ?? 0, held);
    else if (solo?.body(ctx, p)) continue;
    else if (p.name === ANCIENT_TREE) drawAncientTree(ctx, p.x, p.y, p.radius);
    else if (isAncientBoss(p)) drawAncientBoss(ctx, p, balls, timeMs);
    else if (!drawNpc(ctx, p.name, x, y, angle, p.radius, p.phase)) {
      // Unknown type: a plain ball.
      ctx.beginPath();
      ctx.arc(x, y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = ELEMENT_COLORS[p.element];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = NPC_OUTLINE;
      ctx.stroke();
    }

    if (p.name === ALDOUS && p.friendly && own.quest?.bodyCarried) drawCarriedBody(ctx, x, y, angle);

    ctx.globalAlpha = 1;
    if (p.shielded) drawShield(ctx, x, y, p.radius, timeMs);
    if (p.evading) drawEvading(ctx, x, y, p.radius);

    if (p.frozen) {
      // Frozen (hit by a Yeti): a light blue ring around the ball.
      ctx.beginPath();
      ctx.arc(x, y, p.radius + FROZEN_RING_GAP, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = FROZEN_RING_COLOR;
      ctx.stroke();
    }
    if (p.holding !== undefined) drawHolding(ctx, x, y, p.radius, p.holding);
    drawEffectsOver(ctx, p, timeMs);
  }
  for (const p of balls) {
    const from = p.drains && balls.find((b) => b.id === p.drains);
    if (from) drawLifeSteal(ctx, from, p, timeMs);
  }

  // Over all characters: their health bars, and then their names, that keep out of the way of the bars and texts.
  const named = balls.filter((p) => p.name !== ANCIENT_TREE && !solo?.quiet.has(p.id)); // scenery, or a part of a solo boss: no name and no health
  const inTheWay: Obstacle[] = [];
  const fighting = new Set<string>();
  for (const p of named) {
    const alpha = healthBarAlpha(p.id);
    if (alpha <= 0) continue;
    fighting.add(p.id);
    const bar = drawHealthBar(ctx, p, alpha);
    inTheWay.push({ id: p.id, left: bar.x * zoom, right: (bar.x + bar.width) * zoom, top: bar.y * zoom, bottom: (bar.y + HEALTHBAR_HEIGHT) * zoom });
  }
  /** A text above a ball, from `gap` pixels above its edge. */
  const textAbove = (b: BallState, gap: number, width: number, height: number) => {
    const bottom = (b.y - b.radius) * zoom - gap;
    inTheWay.push({ id: b.id, left: b.x * zoom - width / 2, right: b.x * zoom + width / 2, top: bottom - height, bottom });
  };

  if (me && job) drawOwnJob(ctx, job, me, timeMs, jobStartedAt);

  // What E and T do here, above the own name; other texts above the own ball go above it.
  const hints = own.hints ?? [];
  if (me && hints.length > 0) {
    atNormalSize(ctx, me.x, me.y - me.radius, zoom, () => {
      const width = drawActionHints(ctx, me.x, me.y - me.radius, hints);
      textAbove(me, gapAboveBall(0), width, gapAboveBall(hints.length) - gapAboveBall(0));
    });
  }

  // What job NPCs say and what players write in the chat, above their name.
  let ownBubble = 0;
  for (const s of own.speech ?? []) {
    const npc = balls.find((b) => b.id === s.npcId);
    if (npc) {
      atNormalSize(ctx, npc.x, npc.y - npc.radius, zoom, () => {
        const gap = gapAboveBall(npc.id === myId ? hints.length : 0);
        // Who comes near the wall of the starting zone hears the Wizard, also when he is just above a small screen.
        const top = s.text === STAY_SPEECH ? npc.y - npc.radius + (camY - height / 2 / zoom - (npc.y - npc.radius)) * zoom + CALL_FROM_TOP : -Infinity;
        const { width, height: bubble } = drawSpeechBubble(ctx, npc.x, Math.max(npc.y - npc.radius - gap, top), s.text);
        textAbove(npc, gap, width, bubble);
        if (npc.id === myId) ownBubble = bubble;
      });
    }
  }

  const pointer = own.mouse ? { x: camX + (own.mouse.x - width / 2) / zoom, y: camY + (own.mouse.y - height / 2) / zoom } : null;
  drawLabels(ctx, { zoom, timeMs, balls: named, myId, middle: { x: camX, y: camY }, pointer, fighting, obstacles: inTheWay });

  solo?.over(ctx);
  // Swings of melee, projectiles of ranged and magic, and fire bullets, go over everything in the world.
  for (const b of balls) {
    const swing = own.swings?.get(b.id);
    if (swing) drawSwing(ctx, b, swing);
  }
  if (own.projectiles) {
    solo?.shots(ctx, own.projectiles);
    drawProjectiles(ctx, own.projectiles);
  }
  for (const b of bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, BULLET_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = BULLET_COLOR;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = BULLET_EDGE_COLOR;
    ctx.stroke();
  }

  // Damage at the health bars; "+12" XP and "+45 coins" above the own name, and above the hints and speech bubble there.
  const above = me && { x: me.x * zoom, top: (me.y - me.radius) * zoom - gapAboveBall(hints.length) - ownBubble, xp: own.xpPopup ?? null, coins: coinPopups };
  drawPopups(ctx, zoom, own.damage ?? [], above || null);

  if (me && own.wall) drawBattleWall(ctx, me, own.wall, timeMs);

  // UI in screen coordinates, on top of the world.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  solo?.screen(ctx, width, height);
  if (own.sticks) drawSticks(ctx, own.sticks);
  // Inspect mode shows every level and XP bar, without fading.
  const elementXpAlpha = inspecting ? () => 1 : xpBarAlpha;
  // With balanced levels (in the arena) the spells show those.
  const styleXp = me?.balanced ? perElement(BALANCED_XP) : me?.styleXp ? me.styleXp[me.style] : (me?.elementXp ?? null);
  const styleLabel = me ? capitalize(me.style) : "Level";
  if (!own.noSpells) drawElementBar(ctx, width, height, me ? me.element : null, styleXp, elementXpAlpha, me ? me.availableSpells : null, own.unlocking, timeMs, styleLabel);
  if (!own.noSpells) drawRecallSpell(ctx, width, height, me?.recall !== undefined);
  if (!own.noStyles) drawStyleButtons(ctx, width, height, me ? me.style : null);
  if (me) drawStatsPanel(ctx, me, inspecting, own.bounty);
  if (own.zoneTitle) drawZoneTitle(ctx, width, height, own.zoneTitle);
  drawLevelUpPopups(ctx, width, height, levelUpPopups);
  if (inventory) drawInventory(ctx, width, height, inventory, own.potionCooldown);
  if (own.shop) drawShop(ctx, width, height, own.shop, own.quest?.done ?? false);
  if (own.bank) drawBank(ctx, width, height, own.bank, own.dragged, own.bankPage);
  if (own.store) drawStore(ctx, width, height);
  if (own.forge) drawForge(ctx, width, height, own.forge);
  if (own.dragged) drawDragged(ctx, own.dragged);
  if (own.mouse) {
    const text =
      (own.bank && bankTooltip(width, height, own.bank, own.mouse.x, own.mouse.y)) ||
      tooltipAt(width, height, own.mouse, !!own.shop, inventory ?? null, !!own.store);
    if (text) drawTooltip(ctx, width, height, own.mouse, text);
  }
  if (own.black) {
    ctx.fillStyle = `rgba(0, 0, 0, ${own.black})`;
    ctx.fillRect(0, 0, width, height);
  }
  // What the story tells stays readable on a black screen.
  if (notice) drawNotice(ctx, width, height, notice);
}

/** Health bar below the ball: red = lost, green = remaining. Returns where it is. */
function drawHealthBar(ctx: CanvasRenderingContext2D, p: BallState, alpha: number): { x: number; y: number; width: number } {
  const fraction = Math.max(0, Math.min(1, p.health / p.maxHealth));
  const { x, y, width } = healthBarPlace(p);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#d32f2f";
  ctx.fillRect(x, y, width, HEALTHBAR_HEIGHT);
  ctx.fillStyle = "#43a047";
  ctx.fillRect(x, y, width * fraction, HEALTHBAR_HEIGHT);
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, HEALTHBAR_HEIGHT);
  ctx.restore();
  return { x, y, width };
}

/**
 * Draws texts above a ball (names, hints, speech, coins) at their normal size when the camera zooms in (see ViewZoom):
 * `draw` draws in world coordinates around the top of the ball (x, y), with its distances to it in pixels.
 */
function atNormalSize(ctx: CanvasRenderingContext2D, x: number, y: number, zoom: number, draw: () => void): void {
  if (zoom === 1) return draw();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 / zoom, 1 / zoom);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

/** Holding the action key at the place of a solo boss: a ring that fills up. */
function drawHolding(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, part: number): void {
  ctx.save();
  for (const [color, width, to] of [["rgba(0, 0, 0, 0.55)", 7, 1], ["#ffe082", 4, part]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * to);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.restore();
}

/** An NPC that evades (it was cheesed and goes home, see Evading in docs/DESIGN.md): a blue circle around it. */
function drawEvading(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius + 6, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(66, 133, 244, 0.18)";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(30, 110, 255, 0.9)";
  ctx.stroke();
  ctx.restore();
}

/** Server tick in milliseconds (20 ticks per second). */
export const TICK_MS = 50;

/** Size of one map tile (one pixel of the map image) in world units. */
export const TILE_SIZE = 10;

/** Radius of every ball. */
export const BALL_RADIUS = 10;

/** Altars are round stones of this radius, centered on their tile; nothing can move through them. */
export const ALTAR_RADIUS = 18;

/** Movement speed in units per second (diagonal too). */
export const MOVE_SPEED = 200;
/** Players move in fixed steps of this many ms (60 per second; 3 per server tick), on client and server alike. */
export const MOVE_STEP_MS = TICK_MS / 3;
/** From standing still to MOVE_SPEED (and from MOVE_SPEED to standing still) takes this long (ms). */
export const ACCELERATION_MS = 200;
/** The server runs at most this many steps of a player beyond the time that has passed (0.2 s). */
export const MAX_LATE_STEPS = 12;

/** Default NPC movement speed in units per second (it can differ per NPC type). */
export const DEFAULT_NPC_SPEED = 150;

/**
 * Default aggro range: an NPC at home or returning starts chasing a player within this
 * distance (center to center). It can differ per NPC type.
 */
export const DEFAULT_NPC_AGGRO_RANGE = 100;

/**
 * Default leash range: a chasing NPC gives up and returns home when its target is further
 * away than this. It can differ per NPC type.
 */
export const DEFAULT_NPC_LEASH_RANGE = 300;

/**
 * Repeat XP: every time a player killed the NPC of a spawn, or it reset after a fight with the player, that spawn gives
 * this many percent less XP and chance of loot, down to nothing. REPEAT_XP_MS after the last time it gives full XP again (see Experience
 * and levels in docs/DESIGN.md).
 */
export const REPEAT_XP_STEP_PERCENT = 10;
export const REPEAT_XP_MS = 2 * 60 * 1000;

/** Maximum length of a name. */
export const MAX_NAME_LENGTH = 16;

/** A guest is asked once, after playing this long, to choose a name and a PIN (ms). */
export const GUEST_PROMPT_MS = 15 * 60 * 1000;
/** Guests that did not play for this long are removed (ms). */
export const GUEST_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/** Length limits of a PIN (in characters). */
export const MIN_PIN_LENGTH = 4;
export const MAX_PIN_LENGTH = 20;

/** At most this many wrong PINs per IP address within PIN_ATTEMPT_WINDOW_MS. */
export const MAX_WRONG_PINS = 10;
export const PIN_ATTEMPT_WINDOW_MS = 5 * 60 * 1000;

/** At most this many new characters (accounts and guests) per IP address within NEW_CHARACTER_WINDOW_MS. */
export const MAX_NEW_CHARACTERS = 20;
export const NEW_CHARACTER_WINDOW_MS = 60 * 60 * 1000;

/** Every player in the world is saved this often. */
export const SAVE_INTERVAL_MS = 30000;

/**
 * The server closes the connection of a client that sends a bigger message (bytes), so nobody can fill its memory.
 * The longest news and the biggest change in the admin window fit.
 */
export const MAX_MESSAGE_BYTES = 128 * 1024;

/** Port of the game server when no PORT environment variable is set (local development). */
export const SERVER_PORT = 2567;

/** Path on the game server that accepts the WebSocket connection. */
export const WS_PATH = "/ws";

/** Regeneration starts after this long without taking damage. */
export const REGEN_DELAY_MS = 3000;

/** A recall takes this long; then the player is on the player spawn of the starter town. */
export const RECALL_MS = 3000;

/** Unlocking a spell at its altar takes this long, standing still and without damage (as long as its animation grows). */
export const ALTAR_UNLOCK_MS = 1300;

/** A dead NPC comes back on its spawn position after this long for every level it has, within the minimum and maximum (see npcRespawnMs). */
export const NPC_RESPAWN_MS_PER_LEVEL = 600;
export const MIN_NPC_RESPAWN_MS = 5000;
export const MAX_NPC_RESPAWN_MS = 60_000;
/** A boss that lives on a spawn tile comes back after this long, whatever its level: players defeat it many times in a row for its drop. */
export const BOSS_RESPAWN_MS = 15_000;

/** Two balls count as touching when their distance is at most the sum of their radii plus this tolerance. */
export const COMBAT_CONTACT_TOLERANCE = 0.5;

/** Coins the debug button gives. */
export const DEBUG_COINS = 10_000;

/** Damage the debug key (U) deals to yourself. */
export const DEBUG_DAMAGE = 20;

/** With the debug key (T) switched on, a player walks this many times faster. */
export const DEBUG_FAST_FACTOR = 5;
/** With the debug feature for it switched on, a player deals this many times more damage. */
export const DEBUG_STRONG_FACTOR = 10;
/** How fast the free camera of a developer moves (units per second, see Free camera in docs/DESIGN.md). */
export const FREE_CAMERA_SPEED = 1500;

/** Health bar: after being at max health this long it starts to fade... */
export const HEALTHBAR_FADE_DELAY_MS = 3000;

/** ...and the fade takes this long. */
export const HEALTHBAR_FADE_MS = 500;

/** XP bar: visible this long after the last XP gain, then it fades... */
export const XP_BAR_FADE_DELAY_MS = 3000;

/** ...and the fade takes this long. */
export const XP_BAR_FADE_MS = 500;

/** Into and out of a private battle: the screen of the player gets black in this time, and normal again in this time (ms). */
export const SCREEN_FADE_MS = 1500;

/** Level up popup: total duration... */
export const LEVEL_UP_POPUP_MS = 2000;

/** ...how far it rises in that time (pixels)... */
export const LEVEL_UP_POPUP_RISE = 60;

/** ...and the fraction of the duration after which it starts fading. */
export const LEVEL_UP_POPUP_FADE_START = 0.4;

/** A player whose center is on super hot floor loses this percentage of max health per second. */
export const SUPER_HOT_FLOOR_DAMAGE_PERCENT = 10;

/** A player whose center is on snow moves this percentage slower. */
export const SNOW_SLOW_PERCENT = 30;

/** A player whose center is on bog moves this percentage slower. */
export const BOG_SLOW_PERCENT = 30;

/** A player whose center is on a mudflat moves this percentage slower. */
export const MUD_SLOW_PERCENT = 15;

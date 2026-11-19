/** Server-tick in milliseconden (20 ticks per seconde). */
export const TICK_MS = 50;

/** De wereld is vierkant: WORLD_SIZE x WORLD_SIZE. */
export const WORLD_SIZE = 2000;

/** Straal van elke bal. */
export const BALL_RADIUS = 10;

/** Beweegsnelheid in eenheden per seconde (ook diagonaal). */
export const MOVE_SPEED = 200;

/** Maximale lengte van een naam. */
export const MAX_NAME_LENGTH = 16;

/** Poort van de gameserver. */
export const SERVER_PORT = 2567;

/** Standaard maximale health (later afhankelijk van o.a. level). */
export const DEFAULT_MAX_HEALTH = 100;

/** Zonder schade gedurende deze tijd begint de regeneratie. */
export const REGEN_DELAY_MS = 3000;

/** Regeneratie per seconde, als fractie van de maximale health. */
export const REGEN_FRACTION_PER_SECOND = 0.05;

/** Schade die de testtoets (U) op jezelf doet. */
export const DEBUG_DAMAGE = 20;

/** Healthbar: na zo lang op maximum begint hij te vervagen... */
export const HEALTHBAR_FADE_DELAY_MS = 3000;

/** ...en zo lang duurt het vervagen. */
export const HEALTHBAR_FADE_MS = 500;

// Ember Clash: the numbers every other file agrees on.
// One screen, one keyboard, two fighters. The arena is a fixed 1280x720 stage;
// the canvas scales it to the window, so a screenshot is always the same frame.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const FLOOR_Y = 620;
export const GRAVITY = 2600;
export const JUMP_V = 880;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const STEP = 1 / 60;

/** Seconds a hit freezes both fighters (hitstop): a jab stops the action briefly, a kick longer. */
export const HITSTOP_JAB = 0.055;
export const HITSTOP_KICK = 0.09;

/** Chip damage a blocked hit still deals. */
export const CHIP_DAMAGE = 1;

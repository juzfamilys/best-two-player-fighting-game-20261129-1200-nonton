// Ember Clash: the two fighters. Both are original characters drawn by the game's
// own renderer from these shapes and colours — no commercial game is copied here.
//
// KAIRO, the Ember Fox: short, quick, fights up close with fast paws.
// MIRA, the Tide Heron: tall, slow, keeps distance with a long beak and longer legs.

/**
 * One move: how long it takes to come out, how long its hitbox lives, how long the
 * fighter is stuck afterwards, how far it reaches, and what it does when it lands.
 */
function move({ startup, active, recovery, reach, damage, knockback, hitstun, height, lift }) {
  return { startup, active, recovery, reach, damage, knockback, hitstun, height, lift };
}

export const FIGHTERS = {
  kairo: {
    id: 'kairo',
    name: 'KAIRO',
    title: 'the Ember Fox',
    body: '#e8641e',
    bodyDark: '#b34a12',
    belly: '#ffe8c9',
    accent: '#ffcf3d',
    dark: '#7a2d08',
    width: 62,
    height: 148,
    walkSpeed: 345,
    // Quick paws, short reach: Kairo has to get in close, then stays there.
    jab: move({ startup: 0.07, active: 0.08, recovery: 0.13, reach: 78, damage: 5, knockback: 130, hitstun: 0.22, height: 0.72, lift: 0 }),
    kick: move({ startup: 0.15, active: 0.10, recovery: 0.24, reach: 126, damage: 9, knockback: 330, hitstun: 0.36, height: 0.45, lift: 0 }),
  },
  mira: {
    id: 'mira',
    name: 'MIRA',
    title: 'the Tide Heron',
    body: '#1f8f8f',
    bodyDark: '#146666',
    belly: '#d8f4ef',
    accent: '#7fe3d0',
    dark: '#0a3d3d',
    width: 58,
    height: 182,
    walkSpeed: 300,
    // Long beak and longer legs: Mira wins at range and pays for it up close.
    jab: move({ startup: 0.09, active: 0.08, recovery: 0.17, reach: 96, damage: 6, knockback: 160, hitstun: 0.24, height: 0.78, lift: 0 }),
    kick: move({ startup: 0.18, active: 0.11, recovery: 0.30, reach: 158, damage: 11, knockback: 390, hitstun: 0.38, height: 0.42, lift: 0 }),
  },
};

/** The two fighters, in the order they stand on the title screen. */
export const FIGHTER_LIST = [FIGHTERS.kairo, FIGHTERS.mira];

/** A fresh fighter state for one side of a match. */
export function createFighter(def, side) {
  return {
    def,
    side, // -1: player one, on the left; 1: player two, on the right
    x: side < 0 ? 380 : 900,
    y: 620, // feet on the floor
    vx: 0,
    vy: 0,
    facing: -side, // each fighter faces the other
    hp: 100,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | attack | block | hit | ko | win
    stateT: 0,
    move: null, // the move being performed, or null
    moveT: 0,
    moveHit: false, // whether this attack has already landed
    blocking: false,
    onGround: true,
    walkPhase: 0,
    koT: 0,
  };
}

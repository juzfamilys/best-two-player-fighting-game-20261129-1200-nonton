// Ember Clash: the screenshot scenes behind ?shot=select|fight|range|ko.
// Each one stages a real world state — the same state a live match reaches — and
// lets the renderer paint it, so the frame is what a short game really looks like.
// Nothing here edits pixels or composites images: the game draws every frame.
import { FLOOR_Y, ROUND_TIME } from './config.js';
import { PHASE_FIGHT, PHASE_ROUND_END, PHASE_TITLE } from './world.js';

/** Put a fighter at `x`, in `state`, with `hp`, facing the other fighter. */
function pose(f, x, stateName, hp) {
  f.x = x;
  f.y = FLOOR_Y;
  f.vx = 0;
  f.vy = 0;
  f.state = stateName;
  f.stateT = 0;
  f.move = null;
  f.moveT = 0;
  f.moveHit = false;
  f.blocking = false;
  f.onGround = true;
  f.hp = hp;
  f.koT = 0;
  f.hitstun = 0.3;
  f.blockedHit = false;
}

export function stageShot(name, world) {
  const s = world.state;
  const [f1, f2] = s.fighters;
  s.particles.length = 0;
  s.shake = 0;
  s.hitstop = 0;
  f1.roundsWon = 0;
  f2.roundsWon = 0;
  s.round = 1;
  s.matchWinner = null;
  s.winner = null;
  s.timeLeft = ROUND_TIME;

  if (name === 'fight') {
    // Mid-fight: Kairo's kick is landing on Mira, sparks flying, both bars hurt.
    s.phase = PHASE_FIGHT;
    s.phaseT = 5;
    s.banner = '';
    s.bannerSub = '';
    s.timeLeft = 47;
    pose(f1, 560, 'attack', 82);
    f1.move = f1.def.kick;
    f1.moveT = f1.def.kick.startup + 0.02;
    f1.moveHit = true;
    f1.facing = 1;
    pose(f2, 700, 'hit', 68);
    f2.facing = -1;
    f2.stateT = 0.05;
    world.spawnSparks(688, 540, '#ffd23d', 16, 420);
    world.spawnSparks(688, 540, '#ffb347', 8, 300);
    return;
  }
  if (name === 'range') {
    // The reach read: Kairo's kick stretched to its full range against Mira's block.
    s.phase = PHASE_FIGHT;
    s.phaseT = 5;
    s.banner = '';
    s.bannerSub = '';
    s.timeLeft = 52;
    pose(f1, 520, 'attack', 100);
    f1.move = f1.def.kick;
    f1.moveT = f1.def.kick.startup + 0.02;
    f1.moveHit = true;
    f1.facing = 1;
    pose(f2, 700, 'block', 96);
    f2.facing = -1;
    f2.blocking = true;
    world.spawnSparks(676, 545, '#8fd8ff', 10, 280);
    return;
  }
  if (name === 'ko') {
    // The round's end: Mira down, Kairo standing tall, K.O. on the screen.
    s.phase = PHASE_ROUND_END;
    s.phaseT = 0.35;
    s.banner = 'K.O.!';
    s.bannerSub = 'KAIRO takes round 1';
    s.timeLeft = 38;
    s.winner = f1;
    f1.roundsWon = 1;
    pose(f1, 560, 'win', 64);
    f1.facing = 1;
    pose(f2, 780, 'ko', 0);
    f2.facing = -1;
    f2.koT = 0.5;
    f2.vx = 0;
    world.spawnSparks(740, 560, '#ffd23d', 12, 360);
    return;
  }
  // 'select' and anything else: the title screen, both fighters posed, controls shown.
  s.phase = PHASE_TITLE;
  s.phaseT = 0;
  s.banner = '';
  s.bannerSub = '';
  pose(f1, 380, 'idle', 100);
  f1.facing = 1;
  pose(f2, 900, 'idle', 100);
  f2.facing = -1;
}

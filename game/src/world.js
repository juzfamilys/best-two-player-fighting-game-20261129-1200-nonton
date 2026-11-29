// Ember Clash: the fight itself. Fixed 1/60 s steps, no randomness in the rules —
// the same inputs always give the same fight. Screenshots stage a world state and
// let the renderer paint it; the live game drives it from the keyboard (or the AI).
import { FLOOR_Y, GRAVITY, HITSTOP_JAB, HITSTOP_KICK, JUMP_V, ROUND_TIME, ROUNDS_TO_WIN, CHIP_DAMAGE } from './config.js';
import { createFighter, FIGHTERS } from './fighters.js';

export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const ARENA_LEFT = 70;
const ARENA_RIGHT = 1210;
const MIN_GAP = 52;
const INTRO_SECONDS = 1.3;
const ROUND_END_SECONDS = 2.4;
const BLOCKSTUN = 0.16;

function bodyRect(f) {
  const h = f.def.height;
  return { x: f.x - f.def.width / 2, y: f.y - h, w: f.def.width, h };
}

function attackRect(f) {
  const m = f.move;
  if (!m) return null;
  const reach = m.reach;
  const yTop = f.y - f.def.height * m.height - 26;
  return {
    x: f.facing > 0 ? f.x + f.def.width / 2 - 6 : f.x - f.def.width / 2 + 6 - reach,
    y: yTop,
    w: reach,
    h: 52,
  };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWorld(audio) {
  const state = {
    fighters: [createFighter(FIGHTERS.kairo, -1), createFighter(FIGHTERS.mira, 1)],
    phase: PHASE_TITLE,
    phaseT: 0,
    round: 1,
    timeLeft: ROUND_TIME,
    time: 0,
    hitstop: 0,
    shake: 0,
    banner: '',
    bannerSub: '',
    winner: null, // the fighter who won the round, or null on a draw
    matchWinner: null,
    particles: [],
    ai: { enabled: false, nextThink: 0, held: { left: false, right: false, jump: false, block: false }, attack: null, blockUntil: 0 },
  };

  function spawnSparks(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      state.particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0, maxLife: 0.28 + Math.random() * 0.18, size: 2 + Math.random() * 3.5, color,
      });
    }
  }

  function spawnDust(x, y, count) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        kind: 'dust', x: x + (Math.random() - 0.5) * 40, y: y - 2,
        vx: (Math.random() - 0.5) * 120, vy: -20 - Math.random() * 40,
        life: 0, maxLife: 0.4 + Math.random() * 0.2, size: 3 + Math.random() * 4, color: '#c9a37e',
      });
    }
  }

  function spawnEmber() {
    state.particles.push({
      kind: 'ember', x: 40 + Math.random() * 1200, y: FLOOR_Y + 10,
      vx: (Math.random() - 0.5) * 12, vy: -26 - Math.random() * 30,
      life: 0, maxLife: 3 + Math.random() * 2, size: 1.5 + Math.random() * 2.5,
      color: Math.random() < 0.5 ? '#ffb347' : '#ff7a3d',
    });
  }

  function resetPositions() {
    const [a, b] = state.fighters;
    a.x = 380; b.x = 900;
    for (const f of state.fighters) {
      f.y = FLOOR_Y; f.vx = 0; f.vy = 0; f.hp = 100; f.state = 'idle'; f.stateT = 0;
      f.move = null; f.moveT = 0; f.moveHit = false; f.blocking = false; f.onGround = true; f.koT = 0;
    }
    state.timeLeft = ROUND_TIME;
    state.hitstop = 0;
    state.shake = 0;
    state.winner = null;
  }

  function startRound() {
    resetPositions();
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.banner = `ROUND ${state.round}`;
    state.bannerSub = '';
    audio.bell();
  }

  function endRound(winner, reason) {
    state.winner = winner;
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    if (winner) {
      winner.roundsWon += 1;
      state.banner = reason === 'ko' ? 'K.O.!' : 'TIME!';
      state.bannerSub = `${winner.def.name} takes round ${state.round}`;
      if (reason === 'ko') audio.ko();
    } else {
      state.banner = 'DRAW';
      state.bannerSub = 'Nobody takes the round — fight it again';
    }
  }

  function endMatch() {
    state.phase = PHASE_MATCH_END;
    state.phaseT = 0;
    state.matchWinner = state.fighters.find((f) => f.roundsWon >= ROUNDS_TO_WIN) ?? null;
    if (state.matchWinner) state.matchWinner.state = 'win';
    state.banner = state.matchWinner ? `${state.matchWinner.def.name} WINS!` : '';
    state.bannerSub = state.matchWinner ? `${state.matchWinner.def.title} — champion of the ember arena` : '';
    audio.bell();
  }

  function applyHit(attacker, defender) {
    const m = attacker.move;
    const blocked = defender.state === 'block' && defender.facing === -attacker.facing;
    const hitX = attacker.x + attacker.facing * (attacker.def.width / 2 + m.reach * 0.6);
    const hitY = defender.y - defender.def.height * m.height;
    if (blocked) {
      defender.hp = Math.max(1, defender.hp - CHIP_DAMAGE);
      defender.state = 'hit';
      defender.stateT = 0;
      defender.hitstun = BLOCKSTUN;
      defender.blockedHit = true;
      defender.vx = attacker.facing * 90;
      spawnSparks(hitX, hitY, '#8fd8ff', 8, 260);
      audio.block();
      return;
    }
    defender.hp = Math.max(0, defender.hp - m.damage);
    defender.state = 'hit';
    defender.stateT = 0;
    defender.hitstun = m.hitstun;
    defender.blockedHit = false;
    defender.vx = attacker.facing * m.knockback;
    defender.vy = m.lift ? -m.lift : defender.vy;
    defender.move = null;
    const heavy = m.damage >= 9;
    state.hitstop = heavy ? HITSTOP_KICK : HITSTOP_JAB;
    state.shake = heavy ? 9 : 4;
    spawnSparks(hitX, hitY, heavy ? '#ffd23d' : '#ffb347', heavy ? 16 : 10, heavy ? 420 : 320);
    audio.hit(heavy);
    if (defender.hp <= 0) {
      defender.state = 'ko';
      defender.koT = 0;
      defender.vx = attacker.facing * 160;
      endRound(attacker, 'ko');
    }
  }

  function tryAttack(f, other, kind) {
    if (f.state !== 'idle' && f.state !== 'walk') return;
    if (!f.onGround) return;
    f.move = kind === 'kick' ? f.def.kick : f.def.jab;
    f.moveT = 0;
    f.moveHit = false;
    f.state = 'attack';
    f.vx = 0;
    audio.whiff();
  }

  function updateFighter(f, other, ctl, dt) {
    f.stateT += dt;
    f.walkPhase += dt * (f.state === 'walk' ? 11 : 0);
    if (f.state === 'ko') {
      f.koT += dt;
      f.vx *= 0.86;
      f.x += f.vx * dt;
      f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x));
      return;
    }
    // Face the opponent whenever free to turn.
    if (f.onGround && (f.state === 'idle' || f.state === 'walk' || f.state === 'block')) {
      f.facing = other.x >= f.x ? 1 : -1;
    }
    if (f.state === 'hit') {
      f.x += f.vx * dt;
      f.vx *= 0.88;
      if (f.stateT >= (f.hitstun ?? 0.25)) {
        f.state = 'idle';
        f.stateT = 0;
        f.vx = 0;
      }
      f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x));
      return;
    }
    if (f.state === 'attack') {
      const m = f.move;
      f.moveT += dt;
      const inActive = f.moveT >= m.startup && f.moveT < m.startup + m.active;
      if (inActive && !f.moveHit) {
        const box = attackRect(f);
        if (box && rectsOverlap(box, bodyRect(other)) && other.state !== 'ko') {
          f.moveHit = true;
          applyHit(f, other);
        }
      }
      if (f.moveT >= m.startup + m.active + m.recovery) {
        f.state = 'idle';
        f.stateT = 0;
        f.move = null;
      }
      return;
    }
    // Free states: idle, walk, jump, block.
    const wantBlock = ctl.block && f.onGround;
    if (wantBlock) {
      f.state = 'block';
      f.blocking = true;
      f.vx = 0;
    } else {
      f.blocking = false;
      if (f.onGround) {
        const dir = (ctl.right ? 1 : 0) - (ctl.left ? 1 : 0);
        f.vx = dir * f.def.walkSpeed;
        f.state = dir !== 0 ? 'walk' : 'idle';
        if (ctl.jump) {
          f.vy = -JUMP_V;
          f.onGround = false;
          f.state = 'jump';
          audio.jump();
        }
      }
    }
    if (!f.onGround) {
      f.vy += GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y >= FLOOR_Y) {
        f.y = FLOOR_Y;
        f.vy = 0;
        f.onGround = true;
        f.state = 'idle';
        spawnDust(f.x, FLOOR_Y, 5);
        audio.land();
      }
    }
    f.x += f.vx * dt;
    f.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, f.x));
  }

  /** The CPU opponent for player two: walks in, strikes in range, blocks sometimes. */
  function aiControl(dt) {
    const ai = state.ai;
    const me = state.fighters[1];
    const foe = state.fighters[0];
    const held = { left: false, right: false, jump: false, block: false };
    let attack = null;
    ai.nextThink -= dt;
    const dist = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 'right' : 'left';
    if (state.time > ai.blockUntil) ai.blockUntil = 0;
    if (ai.nextThink <= 0) {
      ai.nextThink = 0.14 + Math.random() * 0.12;
      ai.plan = ai.plan ?? {};
      const foeAttacking = foe.state === 'attack' && foe.moveT < (foe.move?.startup ?? 0) + 0.05;
      if (foeAttacking && dist < 220 && Math.random() < 0.45) {
        ai.blockUntil = state.time + 0.35;
      } else if (dist > me.def.kick.reach + 40) {
        ai.plan.move = toward;
      } else if (dist > me.def.jab.reach + 30) {
        ai.plan.move = Math.random() < 0.6 ? toward : null;
        if (Math.random() < 0.35) ai.plan.attack = 'kick';
      } else {
        ai.plan.move = null;
        ai.plan.attack = Math.random() < 0.55 ? 'jab' : 'kick';
        if (Math.random() < 0.08) ai.plan.jump = true;
      }
    }
    const plan = ai.plan ?? {};
    if (state.time < ai.blockUntil) held.block = true;
    else if (plan.move === 'left') held.left = true;
    else if (plan.move === 'right') held.right = true;
    if (plan.jump) { held.jump = true; plan.jump = false; }
    if (plan.attack) { attack = plan.attack; plan.attack = null; }
    return { held, attack };
  }

  function step(dt, p1, p2) {
    state.time += dt;
    // Ambient embers drift up through the arena on every screen.
    if (Math.random() < dt * 6) spawnEmber();
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 500 * dt;
      if (p.kind === 'dust') { p.vx *= 0.94; p.vy *= 0.94; }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 34);
    if (state.phase === PHASE_TITLE) return;
    if (state.phase === PHASE_INTRO) {
      state.phaseT += dt;
      if (state.phaseT >= INTRO_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
        state.banner = 'FIGHT!';
        state.bannerSub = '';
        audio.bell();
      }
      return;
    }
    if (state.phase === PHASE_ROUND_END) {
      state.phaseT += dt;
      updateFighter(state.fighters[0], state.fighters[1], { left: false, right: false, jump: false, block: false }, dt);
      updateFighter(state.fighters[1], state.fighters[0], { left: false, right: false, jump: false, block: false }, dt);
      if (state.phaseT >= ROUND_END_SECONDS) {
        if (state.fighters.some((f) => f.roundsWon >= ROUNDS_TO_WIN)) endMatch();
        else { state.round += 1; startRound(); }
      }
      return;
    }
    if (state.phase === PHASE_MATCH_END) {
      state.phaseT += dt;
      return;
    }
    // PHASE_FIGHT
    state.phaseT += dt;
    if (state.phaseT > 0.7) { state.banner = ''; state.bannerSub = ''; }
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      const [a, b] = state.fighters;
      if (a.hp === b.hp) endRound(null, 'time');
      else endRound(a.hp > b.hp ? a : b, 'time');
      return;
    }
    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return;
    }
    const [f1, f2] = state.fighters;
    // Player two is driven by the CPU when the toggle is on.
    let ctl2 = p2.held;
    let atk2 = p2.attack;
    if (state.ai.enabled) {
      const ai = aiControl(dt);
      ctl2 = ai.held;
      atk2 = ai.attack;
    }
    if (p1.attack === 'jab') tryAttack(f1, f2, 'jab');
    else if (p1.attack === 'kick') tryAttack(f1, f2, 'kick');
    if (atk2 === 'jab') tryAttack(f2, f1, 'jab');
    else if (atk2 === 'kick') tryAttack(f2, f1, 'kick');
    updateFighter(f1, f2, p1.held, dt);
    updateFighter(f2, f1, ctl2, dt);
    // Fighters cannot walk through each other.
    if (Math.abs(f1.x - f2.x) < MIN_GAP && f1.onGround && f2.onGround) {
      const mid = (f1.x + f2.x) / 2;
      const dir = f1.x < f2.x ? -1 : 1;
      f1.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, mid + dir * MIN_GAP / 2));
      f2.x = Math.min(ARENA_RIGHT, Math.max(ARENA_LEFT, mid - dir * MIN_GAP / 2));
    }
  }

  return {
    state,
    /** Begin a fresh match from the title screen. */
    startMatch() {
      for (const f of state.fighters) f.roundsWon = 0;
      state.round = 1;
      state.matchWinner = null;
      startRound();
    },
    /** Back to the title screen. */
    toTitle() {
      state.phase = PHASE_TITLE;
      state.phaseT = 0;
      resetPositions();
      for (const f of state.fighters) f.roundsWon = 0;
      state.round = 1;
      state.matchWinner = null;
    },
    toggleAI() {
      state.ai.enabled = !state.ai.enabled;
      return state.ai.enabled;
    },
    step,
    spawnSparks,
    spawnDust,
    startRound,
    endRound,
  };
}

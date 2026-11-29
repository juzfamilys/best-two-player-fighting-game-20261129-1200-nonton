// Ember Clash: boot and the one loop. Input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five phases: title, round intro, fight, round end and match end.
//
// ?shot=select|fight|range|ko stages that scene instead of running the loop, paints
// it twice with a fixed clock and sets window.__shotReady for a screenshot — the
// same code path the live game paints through, with a staged world state.
import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_REMATCH, ACTION_TOGGLE_AI, createInput } from './input.js';
import { createWorld, PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE } from './world.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const SHOT_TIME = 1.234;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(audio);
const renderer = createRenderer(canvas);

// Any script error is reported in the title, so a headless check can see it.
const errors = [];
window.addEventListener('error', (event) => errors.push(String(event.message || event.error || 'error')));
window.addEventListener('unhandledrejection', (event) => errors.push(String(event.reason || 'rejection')));

function reportErrors() {
  if (errors.length > 0) document.title = `ERRORS: ${errors.slice(0, 3).join(' | ')}`;
}

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, SHOT_TIME, { aiEnabled: world.state.ai.enabled });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      reportErrors();
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = PHASE_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_TOGGLE_AI) {
      const on = world.toggleAI();
      announce(on ? 'CPU opponent on: player two is computer-controlled.' : 'CPU opponent off: two humans, one keyboard.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === PHASE_TITLE) {
        audio.unlock();
        world.startMatch();
        screen = PHASE_FIGHT;
        announce('Round 1. Kairo, the Ember Fox, against Mira, the Tide Heron.');
      } else if (screen === PHASE_MATCH_END) {
        world.toTitle();
        screen = PHASE_TITLE;
        announce('Ember Clash. Press Enter to fight.');
      }
    }
    if (actions & ACTION_REMATCH && screen === PHASE_MATCH_END) {
      audio.unlock();
      world.startMatch();
      screen = PHASE_FIGHT;
      announce('Rematch. Round 1.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const phase = world.state.phase;
    if (phase !== screen && (phase === PHASE_TITLE || phase === PHASE_MATCH_END)) screen = phase;
    if (phase === PHASE_FIGHT || phase === PHASE_INTRO || phase === PHASE_ROUND_END) screen = phase;
    if (screen !== PHASE_TITLE && screen !== PHASE_MATCH_END) {
      while (accumulator >= STEP) {
        const p1 = { held: input.p1, attack: null };
        const atk1 = input.takeAttacks(input.p1);
        if (atk1.jab) p1.attack = 'jab';
        else if (atk1.kick) p1.attack = 'kick';
        const p2 = { held: input.p2, attack: null };
        const atk2 = input.takeAttacks(input.p2);
        if (atk2.jab) p2.attack = 'jab';
        else if (atk2.kick) p2.attack = 'kick';
        world.step(STEP, p1, p2);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // The title screen still breathes: embers drift, fighters idle.
      world.step(STEP, { held: input.p1, attack: null }, { held: input.p2, attack: null });
    }
    renderer.draw(world.state, now / 1000, { aiEnabled: world.state.ai.enabled });
    reportErrors();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.phase === PHASE_FIGHT) {
      // A hidden tab stops the clock: the loop's MAX_FRAME cap drops the stall.
      announce('Paused — tab hidden.');
    }
  });

  announce('Ember Clash. Two players, one keyboard. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

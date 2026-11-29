// Ember Clash: the keyboard. One keyboard, two players, one screen.
// Player one: A/D move, W jump, S block, F jab, G kick.
// Player two: arrows move/jump/block, K jab, L kick.
// Enter starts, R rematches, 1 toggles a CPU opponent for player two, M mutes.

const KEY_P1 = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  jab: ['KeyF'],
  kick: ['KeyG'],
};
const KEY_P2 = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  jab: ['KeyK'],
  kick: ['KeyL'],
};

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_REMATCH = 1 << 1;
export const ACTION_TOGGLE_AI = 1 << 2;
export const ACTION_MUTE = 1 << 3;

/** One player's held keys plus the attacks pressed since the last read. */
function blankPlayer() {
  return { left: false, right: false, jump: false, block: false, jabPressed: false, kickPressed: false };
}

export function createInput() {
  const held = new Set();
  const p1 = blankPlayer();
  const p2 = blankPlayer();
  let actions = 0;

  function refresh(map, player) {
    player.left = map.left.some((c) => held.has(c));
    player.right = map.right.some((c) => held.has(c));
    player.jump = map.jump.some((c) => held.has(c));
    player.block = map.block.some((c) => held.has(c));
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyR') actions |= ACTION_REMATCH;
    if (event.code === 'Digit1') actions |= ACTION_TOGGLE_AI;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (KEY_P1.jab.includes(event.code)) p1.jabPressed = true;
    if (KEY_P1.kick.includes(event.code)) p1.kickPressed = true;
    if (KEY_P2.jab.includes(event.code)) p2.jabPressed = true;
    if (KEY_P2.kick.includes(event.code)) p2.kickPressed = true;
    refresh(KEY_P1, p1);
    refresh(KEY_P2, p2);
    // The game owns these keys: arrows and space must not scroll the page.
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
    refresh(KEY_P1, p1);
    refresh(KEY_P2, p2);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    p1,
    p2,
    /** One-shot actions (start, rematch, toggles) pressed since the last read. */
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    /** One-shot attacks pressed since the last read, cleared after reading. */
    takeAttacks(player) {
      const out = { jab: player.jabPressed, kick: player.kickPressed };
      player.jabPressed = false;
      player.kickPressed = false;
      return out;
    },
    /** Test and screenshot helpers: press a key as if the player did. */
    press(code) {
      onKeyDown({ code, repeat: false, preventDefault() {} });
    },
    release(code) {
      onKeyUp({ code });
    },
  };
}

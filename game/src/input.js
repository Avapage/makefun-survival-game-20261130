// Input: keyboard + mouse, read as plain state the loop polls each frame.
// Actions are edge-triggered (pressed once per keydown); movement is level.
// Digits ride a separate queue so the crafting menu can read them after the
// action mask is taken. Nothing here knows about the game rules.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_CRAFT_MENU = 8;
export const ACTION_EAT = 16;
export const ACTION_BANDAGE = 32;
export const ACTION_TORCH = 64;
export const ACTION_INTERACT = 128;
export const ACTION_SWING = 256;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyC: ACTION_CRAFT_MENU,
  KeyQ: ACTION_EAT,
  KeyB: ACTION_BANDAGE,
  KeyT: ACTION_TORCH,
  KeyE: ACTION_INTERACT,
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const digits = [];
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let mouseMoved = false;

  function onKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    if (/^Digit[1-9]$/.test(event.code)) digits.push(event.code.slice(5));
    pressed.add(event.code);
    keys.add(event.code);
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseDown = true;
    pressed.add('Mouse');
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseMoved = true;
  }
  function onMouseUp() {
    mouseDown = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  /** Movement vector from WASD / arrows, each axis -1..1. */
  function direction() {
    let x = 0, y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  /** Actions pressed since the last call, as a bitmask; the mouse counts as a swing. */
  function takeActions() {
    let flags = 0;
    for (const code of pressed) {
      if (code === 'Mouse') flags |= ACTION_SWING | ACTION_CONFIRM;
      else if (code === 'Space') flags |= ACTION_CONFIRM | ACTION_SWING;
      else if (KEY_ACTIONS[code]) flags |= KEY_ACTIONS[code];
    }
    pressed.clear();
    return flags;
  }

  return {
    direction,
    takeActions,
    /** The next digit key (1-9) pressed since the last call, or null. */
    takeDigit() { return digits.shift() ?? null; },
    isMouseDown: () => mouseDown,
    mouse: () => ({ x: mouseX, y: mouseY }),
    mouseMoved: () => mouseMoved,
    /** Peek at held keys without consuming presses. */
    held(code) { return keys.has(code); },
  };
}

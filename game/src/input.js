// input.js — keyboard, mouse and touch controls.
// One job: turn raw device events into a per-frame wish (throttle, pitch,
// bank, boost) plus edge-triggered actions (start, restart, mute) that the
// main loop consumes exactly once.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    queued: [],
    pointer: { x: 0, y: 0, down: false, active: false },
    canvas,
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.keys.add(event.code);
      input.queued.push(event.code);
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pointer.down = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.pointer.down = true;
    input.pointer.active = true;
    trackPointer(input, event);
  });
  window.addEventListener('pointerup', () => {
    input.pointer.down = false;
  });
  window.addEventListener('pointermove', (event) => {
    if (input.pointer.down) trackPointer(input, event);
  });
  return input;
}

function trackPointer(input, event) {
  const rect = input.canvas.getBoundingClientRect();
  input.pointer.x = ((event.clientX - rect.left) / rect.width) * 1280;
  input.pointer.y = ((event.clientY - rect.top) / rect.height) * 720;
}

// Edge-triggered actions: Enter starts, R restarts, M mutes, click starts too.
export function consumeAction(input, code) {
  const index = input.queued.indexOf(code);
  if (index === -1) return false;
  input.queued.splice(index, 1);
  return true;
}

export function consumeAnyStart(input) {
  if (consumeAction(input, 'Enter') || consumeAction(input, 'NumpadEnter')) return true;
  if (input.pointer.down) {
    input.pointer.down = false;
    return true;
  }
  return false;
}

// The per-frame wish. Keyboard wins; a held pointer steers toward itself.
export function pollFlightInput(input, planeScreenX, planeScreenY) {
  const keys = input.keys;
  const wish = {
    throttleDelta: 0,
    pitchTarget: 0,
    bankTarget: 0,
    boost: false,
  };
  if (keys.has('KeyW')) wish.throttleDelta += 0.55;
  if (keys.has('KeyS')) wish.throttleDelta -= 0.55;
  if (keys.has('ArrowUp')) wish.pitchTarget += 1;
  if (keys.has('ArrowDown')) wish.pitchTarget -= 1;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) wish.bankTarget -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) wish.bankTarget += 1;
  if (keys.has('Space')) wish.boost = true;

  // Mouse steering: hold the pointer and the plane follows it, gently.
  if (input.pointer.active && input.pointer.down && wish.pitchTarget === 0 && wish.bankTarget === 0) {
    const dx = input.pointer.x - planeScreenX;
    const dy = planeScreenY - input.pointer.y;
    wish.bankTarget = Math.max(-1, Math.min(1, dx / 260));
    wish.pitchTarget = Math.max(-1, Math.min(1, dy / 220));
  }
  return wish;
}

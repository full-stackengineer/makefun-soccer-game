// Harbor Cup — input: keyboard and mouse, one job. It reports what the player
// is doing this frame and never decides what the game does with it.

/**
 * Keys: WASD or arrows to move, Shift to sprint, X to pass, Space to shoot
 * (hold to charge power), C or click to tackle, R to restart at full time,
 * P to pause, M to mute. A mouse click on the pitch passes toward that spot
 * (or shoots when the player aims at the goal); a click is also a tackle
 * when the other team has the ball.
 */
export function createInput(canvas) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    tacklePressed: false,
    restartPressed: false,
    pausePressed: false,
    mutePressed: false,
    click: null, // {x, y} in canvas pixels, consumed by the game loop
    shootPower: 0,
  };
  let shootHoldTime = 0;
  let lastFrame = 0;

  const KEYMAP = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyX') state.passPressed = true;
    if (e.code === 'Space') {
      state.shootHeld = true;
      shootHoldTime = 0;
      e.preventDefault();
    }
    if (e.code === 'KeyC') state.tacklePressed = true;
    if (e.code === 'KeyR') state.restartPressed = true;
    if (e.code === 'KeyP') state.pausePressed = true;
    if (e.code === 'KeyM') state.mutePressed = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  }

  function onKeyUp(e) {
    keys.delete(e.code);
    if (e.code === 'Space' && state.shootHeld) {
      state.shootHeld = false;
      state.shootReleased = true;
    }
  }

  function onClick(e) {
    const r = canvas.getBoundingClientRect();
    state.click = {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onClick);

  /** Call once per frame: refresh the move vector and the shot-charge meter. */
  function poll(dt, now) {
    let mx = 0;
    let my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    const l = Math.hypot(mx, my);
    state.moveX = l > 0 ? mx / l : 0;
    state.moveY = l > 0 ? my / l : 0;
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (state.shootHeld) {
      shootHoldTime += dt;
      state.shootPower = Math.min(1, shootHoldTime / 0.7);
    }
    lastFrame = now;
  }

  /** The game loop calls this after reading the frame's input: edge triggers clear. */
  function consume() {
    state.passPressed = false;
    state.shootReleased = false;
    state.tacklePressed = false;
    state.restartPressed = false;
    state.pausePressed = false;
    state.mutePressed = false;
    state.click = null;
    state.shootPower = 0;
  }

  return { state, poll, consume, _lastFrame: () => lastFrame };
}

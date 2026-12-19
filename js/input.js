/* ========================================================================
 * input.js - User input
 *
 * Section 8: keyboard (WASD / arrows / C / M / ESC) and mouse (click + drag) handling.
 *
 * Depends on: config.js
 * ======================================================================== */

// ==================== 8. USER INTERACTION ====================
// Input state: pressed keys (by KeyboardEvent.code), the active camera mode
// (0 = 3rd person, 1 = hood, 2 = orbit), orbit angles and nitro timers.
const keys = {};
let cameraMode = 0;
let orbitYaw = 0, orbitPitch = 0.34, isDragging = false, prevMouse = { x: 0, y: 0 };
let nitroTimer = 0, nitroCooldown = 0;

// Keyboard: ESC = pause, C = cycle camera, M = toggle sound.
// Every other key is only recorded in `keys` and read by the game loop.
window.addEventListener('keydown', e => {
  // Ignore browser key-repeat so toggles (camera/audio) change only once per press.
  if (e.repeat && (e.code === 'KeyC' || e.code === 'KeyM' || e.code === 'Escape')) return;
  // ESC pauses the active race and opens the Continue / Restart menu.
  if (e.code === 'Escape' && gameRunning) {
    e.preventDefault();
    Object.keys(keys).forEach(key => { keys[key] = false; });
    pauseGame();
    return;
  }
  keys[e.code] = true;
  if (e.code === 'KeyC') {
    cameraMode = (cameraMode + 1) % 3;
    document.getElementById('camMode').textContent = ['3rd Person', 'Hood (1st Person)', 'Mouse Orbit'][cameraMode];
  }
  if (e.code === 'KeyM') {
    toggleGameSound();
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// Mouse buttons: left click = Nitro boost, right button drag = orbit the camera.
renderer.domElement.addEventListener('mousedown', e => {
  if (e.button === 0 && gameRunning && nitroCooldown <= 0) {
    nitroTimer = 2.1;
    nitroCooldown = 4.2;
    playTone(180, 620, 0.32, 'sawtooth', 0.06);
  }
  // Right mouse drag is reserved for orbiting, so Nitro and camera control never conflict.
  if (e.button === 2 && cameraMode === 2) {
    isDragging = true;
    prevMouse = { x: e.clientX, y: e.clientY };
  }
});
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('mouseup', () => { isDragging = false; });
// Dragging rotates the orbit camera: horizontal = yaw, vertical = pitch (clamped).
window.addEventListener('mousemove', e => {
  if (!isDragging || cameraMode !== 2) return;
  orbitYaw -= (e.clientX - prevMouse.x) * 0.007;
  orbitPitch = Math.max(0.1, Math.min(1.2, orbitPitch + (e.clientY - prevMouse.y) * 0.007));
  prevMouse = { x: e.clientX, y: e.clientY };
});
// Release all keys if the window loses focus, so the car never keeps driving by itself.
window.addEventListener('blur', () => {
  Object.keys(keys).forEach(key => { keys[key] = false; });
  isDragging = false;
});

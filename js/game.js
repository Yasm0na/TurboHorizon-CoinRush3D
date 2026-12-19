/* ========================================================================
 * game.js - Game state, HUD and race flow
 *
 * Section 9a: state variables, crash feedback, start / pause / continue / end logic.
 *
 * Depends on: input.js, entities.js, audio.js
 * ======================================================================== */

// ==================== 9. MAIN GAME LOOP (SILKY STEERING + 60 FPS) ====================
// Core game state: running / paused flags, speed, steering, timer and score values.
let gameRunning = false;
let isPaused = false;
const CRUISE_SPEED = 55 / 3.5; // Displays 55 km/h during automatic cruising.
let speed = CRUISE_SPEED, lateralVel = 0, steerSmooth = 0, carVelocityY = 0;
let timeLeft = TOTAL_TIME, raceElapsed = 0;
let coinsCollected = 0, score = 0, hitCooldown = 0, shakeMag = 0, hudAccum = 0;

// Cached references to HUD elements (avoids DOM look-ups every frame).
const domCoins = document.getElementById('coins');
const domScore = document.getElementById('score');
const domDiff = document.getElementById('difficulty');
const domTimer = document.getElementById('timer');
const domDist = document.getElementById('dist');
const domProgFill = document.getElementById('progressBarFill');
const domTraffic = document.getElementById('trafficCount');
const domSpeed = document.getElementById('speedometer');
const domNitro = document.getElementById('nitroStatus');

// Crash feedback: camera shake, sound, sparks, red screen flash and a "-N COINS" popup.
let popupTimeout = null;
function triggerCrashFeedback(coinsLost = 2) {
  shakeMag = 0.55;
  playCrashSound();
  spawnSparks(car.position.x, car.position.y, car.position.z);
  const flash = document.getElementById('damageFlash');
  flash.style.opacity = '1';
  setTimeout(() => { flash.style.opacity = '0'; }, 220);

  const popup = document.getElementById('penaltyPopup');
  popup.textContent = `-${coinsLost} COINS!`; 
  popup.style.opacity = '1';
  popup.style.transform = 'translateX(-50%) scale(1.15)';
  clearTimeout(popupTimeout);
  popupTimeout = setTimeout(() => {
    popup.style.opacity = '0';
    popup.style.transform = 'translateX(-50%) scale(1)';
  }, 750);
}

// Starts a new race: resets the car, stats, camera and HUD, rebuilds the world,
// hides the menu overlay and starts the music.
function resetGame() {
  initAudio();
  stopBackgroundMusic();
  car.position.set(3.1, 0, 0);
  car.rotation.set(0, 0, 0);
  car.visible = true;
  speed = CRUISE_SPEED; lateralVel = 0; steerSmooth = 0; carVelocityY = 0;
  timeLeft = TOTAL_TIME; raceElapsed = 0;
  coinsCollected = 0; score = 0; nitroTimer = 0; nitroCooldown = 0; hitCooldown = 0; shakeMag = 0;
  cameraMode = 0; orbitYaw = 0; orbitPitch = 0.34; isDragging = false;
  camera.fov = 64; camera.updateProjectionMatrix();
  document.getElementById('camMode').textContent = '3rd Person';
  domCoins.textContent = `0 / ${COIN_TARGET}`; domCoins.className = 'gold';
  domScore.textContent = '0'; domDiff.textContent = 'LVL 1 (Normal)'; domDiff.className = 'green';
  domTimer.textContent = TOTAL_TIME.toFixed(1); domTimer.className = 'cyan';
  domDist.textContent = `0 / ${TRACK_LENGTH}m`; domProgFill.style.width = '0%';
  domTraffic.textContent = `${INITIAL_TRAFFIC} Cars`; domSpeed.textContent = '0';
  domNitro.textContent = 'READY (Click)';
  resetWorld();
  gameRunning = true;
  isPaused = false;
  document.getElementById('exitBtn').style.display = 'block';
  document.getElementById('restartBtn').style.display = 'none';
  document.getElementById('startBtn').textContent = 'START RACE';
  document.getElementById('overlay').classList.add('hidden');
  startBackgroundMusic();
}

// Pauses the race (ESC or EXIT button) and shows the Continue / Restart menu.
function pauseGame() {
  if (!gameRunning) return;
  gameRunning = false;
  stopBackgroundMusic();
  isPaused = true;
  document.getElementById('overlayTitle').textContent = 'GAME PAUSED';
  document.getElementById('overlayTitle').style.color = '#fbbf24';
  document.getElementById('overlayMsg').innerHTML = 'Your race is paused. You can continue from where you stopped or restart the race.';
  document.getElementById('startBtn').textContent = 'CONTINUE';
  document.getElementById('restartBtn').style.display = 'inline-block';
  document.getElementById('overlay').classList.remove('hidden');
}

// Resumes a paused race from where it stopped.
function continueGame() {
  if (!isPaused) return;
  initAudio();
  isPaused = false;
  gameRunning = true;
  document.getElementById('overlay').classList.add('hidden');
  startBackgroundMusic();
}

// Menu buttons: START / CONTINUE / PLAY AGAIN, RESTART and EXIT (pause).
document.getElementById('startBtn').addEventListener('click', () => {
  if (isPaused) continueGame();
  else resetGame();
});
document.getElementById('restartBtn').addEventListener('click', resetGame);
document.getElementById('exitBtn').addEventListener('click', pauseGame);

// Ends the race and shows the result screen. reason is one of:
//   'win'   - crossed the finish line with enough coins (time bonus added)
//   'coins' - crossed the finish line with too few coins
//   'time'  - the timer ran out before the finish
function endGame(reason) {
  gameRunning = false;
  stopBackgroundMusic();
  isPaused = false;
  document.getElementById('exitBtn').style.display = 'none';
  document.getElementById('restartBtn').style.display = 'none';
  car.visible = true;
  const overlay = document.getElementById('overlay');
  const titleEl = document.getElementById('overlayTitle');
  const msgEl = document.getElementById('overlayMsg');
  overlay.classList.remove('hidden');

  if (reason === 'win') {
    playTone(523, 1046, 0.4, 'triangle', 0.1);
    const bonus = Math.floor(timeLeft * 35);
    titleEl.textContent = 'VICTORY! FINISH LINE REACHED!';
    titleEl.style.color = '#4ade80';
    msgEl.innerHTML = `Coins: <b>${coinsCollected} / ${COIN_TARGET}</b> | Time Bonus: <b>${bonus}</b> | Final Score: <b>${score + bonus}</b>`;
  } else if (reason === 'coins') {
    playTone(300, 120, 0.4, 'sawtooth', 0.08);
    titleEl.textContent = 'MISSION FAILED — NOT ENOUGH COINS!';
    titleEl.style.color = '#f87171';
    msgEl.innerHTML = `You crossed the 3000m finish line with only <b>${coinsCollected} / ${COIN_TARGET}</b> coins.<br>Dodge traffic and grab more coins next run!`;
  } else {
    playTone(260, 100, 0.45, 'sawtooth', 0.08);
    titleEl.textContent = 'TIME EXPIRED!';
    titleEl.style.color = '#f87171';
    msgEl.innerHTML = `Time ran out at <b>${Math.round(-car.position.z)}m / ${TRACK_LENGTH}m</b> with <b>${coinsCollected} / ${COIN_TARGET}</b> coins.`;
  }
  document.getElementById('startBtn').textContent = 'PLAY AGAIN';
}

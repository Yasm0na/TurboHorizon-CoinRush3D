/* ========================================================================
 * audio.js - Procedural sound effects and music
 *
 * All audio is synthesized at runtime with the Web Audio API,
 * so the game needs no external sound files.
 *
 * Depends on: nothing (loaded first)
 * ======================================================================== */

// ==================== 0. SYNTHESIZED SOUND FX (ZERO EXTERNAL FILES) ====================
// Web Audio API context. It is created lazily after the first user click,
// because browsers block audio until the user interacts with the page.
let audioCtx = null;
let soundEnabled = true;

function initAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

// Plays one oscillator tone whose pitch sweeps from `freq` to `endFreq`
// while its volume fades out. Used for coin pickup, nitro, win/lose jingles.
function playTone(freq, endFreq, duration, type = 'sine', vol = 0.08) {
  if (!soundEnabled || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

// Short, punchy vehicle-impact sound: bass thud + sharp body-hit + rattling debris.
function playCrashSound() {
  if (!soundEnabled || !audioCtx) return;
  try {
    const now = audioCtx.currentTime;
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.95, now);
    master.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    master.connect(audioCtx.destination);

    // Low-frequency body impact.
    const boom = audioCtx.createOscillator();
    const boomGain = audioCtx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(88, now);
    boom.frequency.exponentialRampToValueAtTime(28, now + 0.28);
    boomGain.gain.setValueAtTime(0.9, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    boom.connect(boomGain);
    boomGain.connect(master);
    boom.start(now);
    boom.stop(now + 0.31);

    // Sharp metallic knock, like two car panels striking.
    const knock = audioCtx.createOscillator();
    const knockGain = audioCtx.createGain();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(520, now + 0.008);
    knock.frequency.exponentialRampToValueAtTime(115, now + 0.19);
    knockGain.gain.setValueAtTime(0.42, now + 0.008);
    knockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    knock.connect(knockGain);
    knockGain.connect(master);
    knock.start(now + 0.008);
    knock.stop(now + 0.22);

    // Filtered impact noise gives the hit a rough, physical crunch.
    const length = Math.floor(audioCtx.sampleRate * 0.42);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.4);
    }
    const hitNoise = audioCtx.createBufferSource();
    const filter = audioCtx.createBiquadFilter();
    const noiseGain = audioCtx.createGain();
    hitNoise.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1050, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.32);
    filter.Q.value = 0.8;
    noiseGain.gain.setValueAtTime(0.55, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    hitNoise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    hitNoise.start(now);

    // A smaller delayed rattle after the main impact.
    const rattle = audioCtx.createOscillator();
    const rattleGain = audioCtx.createGain();
    rattle.type = 'square';
    rattle.frequency.setValueAtTime(230, now + 0.12);
    rattle.frequency.exponentialRampToValueAtTime(75, now + 0.34);
    rattleGain.gain.setValueAtTime(0.13, now + 0.12);
    rattleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    rattle.connect(rattleGain);
    rattleGain.connect(master);
    rattle.start(now + 0.12);
    rattle.stop(now + 0.37);
  } catch (_) {}
}

// Original procedural synthwave racing soundtrack (no external/copyrighted audio files).
let musicTimer = null;
let musicBus = null;
let musicStep = 0;
// Music settings: tempo plus the note tables for the lead melody and bass line.
const MUSIC_BPM = 112;
const MUSIC_STEP_MS = 60000 / MUSIC_BPM / 4;
const leadNotes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.00, 698.46,
                   523.25, 659.25, 783.99, 987.77, 880.00, 783.99, 659.25, 587.33];
const bassNotes = [65.41, 65.41, 73.42, 73.42, 58.27, 58.27, 87.31, 87.31];

// Schedules one synth note on the music bus (short attack, exponential decay).
function musicNote(freq, start, duration, volume, wave, destination, endFreq = null) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(start);
  osc.stop(start + duration + 0.025);
}

// Kick drum: a sine wave that drops quickly in pitch.
function musicKick(start) {
  musicNote(125, start, 0.18, 0.22, 'sine', musicBus, 42);
}

// Snare drum: short burst of high-passed white noise.
function musicSnare(start) {
  const length = Math.floor(audioCtx.sampleRate * 0.13);
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();
  source.buffer = buffer;
  filter.type = 'highpass'; filter.frequency.value = 1400;
  gain.gain.setValueAtTime(0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
  source.connect(filter); filter.connect(gain); gain.connect(musicBus);
  source.start(start);
}

// Called once per 16th note by a timer. Kick + bass on every beat,
// snare on steps 4 and 12, and the lead melody on every second step.
function scheduleMusicStep() {
  if (!audioCtx || !musicBus || !soundEnabled || !gameRunning) return;
  const now = audioCtx.currentTime + 0.025;
  const step = musicStep % 16;
  if (step % 4 === 0) {
    musicKick(now);
    musicNote(bassNotes[(musicStep >> 2) % bassNotes.length], now, 0.34, 0.085, 'triangle', musicBus);
  }
  if (step === 4 || step === 12) musicSnare(now);
  if (step % 2 === 0) musicNote(leadNotes[step], now, 0.22, 0.038, 'sawtooth', musicBus);
  musicStep++;
}

// Creates the music gain bus (with a short fade-in) and starts the step timer.
function startBackgroundMusic() {
  if (!soundEnabled || !audioCtx || !gameRunning || musicTimer) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  musicBus = audioCtx.createGain();
  musicBus.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  musicBus.gain.linearRampToValueAtTime(0.22, audioCtx.currentTime + 0.8);
  musicBus.connect(audioCtx.destination);
  musicStep = 0;
  scheduleMusicStep();
  musicTimer = setInterval(scheduleMusicStep, MUSIC_STEP_MS);
}

// Stops the step timer and fades the music bus out before disconnecting it.
function stopBackgroundMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (musicBus && audioCtx) {
    const oldBus = musicBus;
    oldBus.gain.cancelScheduledValues(audioCtx.currentTime);
    oldBus.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.055);
    setTimeout(() => { try { oldBus.disconnect(); } catch (_) {} }, 350);
    musicBus = null;
  }
}

// Turns all sound on/off (bound to the M key in input.js).
function toggleGameSound() {
  soundEnabled = !soundEnabled;
  if (!soundEnabled) stopBackgroundMusic();
  else if (gameRunning) startBackgroundMusic();
}

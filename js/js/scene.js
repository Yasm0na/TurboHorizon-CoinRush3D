/* ========================================================================
 * scene.js - Renderer, camera, scene and sky
 *
 * Section 1: creates the Three.js scene, camera and WebGL renderer,
 * generates the sunset sky, and defines a small damping helper.
 *
 * Depends on: libs/three.min.js
 * ======================================================================== */

// Frame-rate independent smooth damping helper (exponential smoothing).
// Moves `current` towards `target`; higher `sharpness` = faster response.
const smoothLerp = (current, target, sharpness, dt) =>
  THREE.MathUtils.lerp(current, target, 1 - Math.exp(-sharpness * dt));

// ==================== 1. RENDERER, SCENE & PBR SKY ====================
// Core objects: the scene graph and a perspective camera
// (64 degree vertical FOV, near plane 0.2, far plane 440).
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 440);

// WebGL renderer: antialiasing, PCF shadow maps, ACES filmic tone mapping
// and sRGB output. Pixel ratio is capped to keep the frame rate high.
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.display = 'block';
renderer.domElement.style.touchAction = 'none';
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputEncoding = THREE.sRGBEncoding;
document.body.appendChild(renderer.domElement);

// Paints a sunset gradient with soft cloud streaks on a 2D canvas.
// The same texture is used as the sky background AND as the
// environment map that metallic materials reflect.
function createSkyEnvironment() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#091128');
  grad.addColorStop(0.28, '#1d356b');
  grad.addColorStop(0.45, '#7c3a62');
  grad.addColorStop(0.51, '#e87742');
  grad.addColorStop(0.55, '#fde08d');
  grad.addColorStop(0.60, '#33292a');
  grad.addColorStop(1.00, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 30; i++) {
    const cx = Math.random() * 512, cy = 88 + Math.random() * 42;
    const rx = 25 + Math.random() * 48, ry = 4 + Math.random() * 8;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    g.addColorStop(0, 'rgba(255,215,170,0.28)');
    g.addColorStop(1, 'rgba(255,160,110,0)');
    ctx.fillStyle = g;
    ctx.save(); ctx.scale(1, ry / rx);
    ctx.beginPath(); ctx.arc(cx, cy * (rx / ry), rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// Convert the sky into a PMREM environment map so PBR materials
// (car paint, chrome, coins) show realistic sunset reflections.
const skyTex = createSkyEnvironment();
const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
scene.environment = pmrem.fromEquirectangular(skyTex).texture;
scene.background = skyTex;
pmrem.dispose();
// Exponential fog blends distant objects into the horizon colour (depth cue).
scene.fog = new THREE.FogExp2(0xc46b4c, 0.003);

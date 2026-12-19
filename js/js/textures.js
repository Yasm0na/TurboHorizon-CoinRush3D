/* ========================================================================
 * textures.js - Procedural textures
 *
 * Section 4: every texture is drawn on a 2D <canvas> and converted to a
 * THREE.CanvasTexture, so no image files are needed.
 *
 * Depends on: config.js
 * ======================================================================== */

// ==================== 4. PROCEDURAL TEXTURES ====================
// Builds the road texture set: a colour map (asphalt, lane markings, tyre wear)
// and a grey-scale bump map that gives the asphalt a rough micro-surface.
// Returns { map, bumpMap }.
function createRoadTextures() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, 512, 512);

  // Darker tyre-track bands inside each lane.
  [72, 190, 322, 440].forEach(tx => {
    const g = ctx.createLinearGradient(tx - 28, 0, tx + 28, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(10,12,16,0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 28, 0, 56, 512);
  });

  // Bump map canvas: mid-grey = flat; lighter / darker specks = bumps.
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256; bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);

  // Scatter random light/dark specks over both canvases to simulate asphalt grain.
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = bright ? '#9a9a9a' : '#646464';
    bCtx.fillRect(x * 0.5, y * 0.5, 2, 2);
  }

  // Lane markings: white edge lines, double yellow centre line, white dashed lane dividers.
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(13, 0, 6, 512);
  ctx.fillRect(493, 0, 6, 512);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);
  ctx.fillStyle = '#e2e8f0';
  for (let y = 18; y < 512; y += 102) {
    ctx.fillRect(131, y, 5, 52);
    ctx.fillRect(376, y, 5, 52);
  }

  // Colour map repeats along the whole road; anisotropic filtering keeps it
  // sharp at grazing viewing angles.
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, TRACK_LENGTH / 16);
  map.anisotropy = 4;
  map.encoding = THREE.sRGBEncoding;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, TRACK_LENGTH / 14);
  return { map, bumpMap };
}

// Tileable terrain texture: dark green base with random lighter/darker patches.
function createTerrainTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#253b27';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#2f4b2f' : '#1b2d1d';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(45, TRACK_LENGTH / 12);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// Building facade: base colour plus a grid of randomly lit / glass / dark windows.
function createBuildingTexture(facadeHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = facadeHex;
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 10; y < 246; y += 16) {
    for (let x = 8; x < 120; x += 16) {
      const r = Math.random();
      ctx.fillStyle = r > 0.65 ? '#fde68a' : (r > 0.45 ? '#93c5fd' : '#111827');
      ctx.fillRect(x, y, 10, 9);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// Green highway sign with a white border and centred label text.
function createSignTexture(label) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

// Black/white chequered pattern used on the finish-line banner.
function createCheckerTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 2; y++)
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(x * 32, y * 32, 32, 32);
    }
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

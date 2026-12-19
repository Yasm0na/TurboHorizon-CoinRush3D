/* ========================================================================
 * lighting.js - Light sources and shading demo
 *
 * Section 2: hemisphere + directional (sun) lights with shadows, a custom
 * Gouraud-shaded demo object, and the glowing sun sprite.
 *
 * Depends on: scene.js
 * ======================================================================== */

// ==================== 2. LIGHTING ====================
// Ambient fill light: warm sky colour from above, cool dark-blue bounce from below.
scene.add(new THREE.HemisphereLight(0xffddb0, 0x1e293b, 0.72));

// Main light: a directional "sun" that casts real-time shadows.
// It gives diffuse + specular shading on Standard/Phong materials.
// Its position and shadow box follow the player every frame (see loop.js).
const sunLight = new THREE.DirectionalLight(0xffe6c2, 1.75);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.bias = -0.0006;
sunLight.shadow.camera.left = -24;
sunLight.shadow.camera.right = 24;
sunLight.shadow.camera.top = 58;
sunLight.shadow.camera.bottom = -24;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 140;
scene.add(sunLight);
scene.add(sunLight.target);

// Explicit Gouraud-shaded demonstration object. Lighting is calculated per vertex
// and interpolated across the surface (Gouraud shading).
// Custom ShaderMaterial implementing the lighting model in GLSL.
const gouraudMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uBaseColor: { value: new THREE.Color(0x38bdf8) },
    uLightDirection: { value: new THREE.Vector3(24, 42, -10).normalize() }
  },
  vertexShader: `
    uniform vec3 uBaseColor;
    uniform vec3 uLightDirection;
    varying vec3 vLitColor;
    void main() {
      // // Transform the vertex to view space and compute the lighting vectors:
      // // n = normal, l = light direction, v = view direction, h = half vector.
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vec3 n = normalize(normalMatrix * normal);
      vec3 l = normalize(mat3(viewMatrix) * uLightDirection);
      vec3 v = normalize(-mvPosition.xyz);
      vec3 h = normalize(l + v);
      // // Lambert diffuse + Blinn-Phong specular, evaluated ONCE PER VERTEX (Gouraud).
      // // The resulting colour is interpolated across the triangle by the rasterizer.
      float diffuse = max(dot(n, l), 0.0);
      float specular = pow(max(dot(n, h), 0.0), 28.0);
      vLitColor = uBaseColor * (0.22 + 0.78 * diffuse) + vec3(0.85) * specular * 0.55;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    varying vec3 vLitColor;
    void main() {
      gl_FragColor = vec4(vLitColor, 1.0);
    }
  `
});

// Showcase object: a sphere on a pedestal with a text label,
// placed beside the road near the start line.
const gouraudShowcase = new THREE.Group();
const gouraudSphere = new THREE.Mesh(new THREE.SphereGeometry(1.05, 32, 24), gouraudMaterial);
gouraudSphere.position.y = 2.05;
gouraudSphere.castShadow = true;
const showcasePedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(0.9, 1.05, 0.55, 24),
  new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.28 })
);
showcasePedestal.position.y = 0.28;
// Draw the label texture ("GOURAUD SHADING") on a 2D canvas.
const showcaseLabelCanvas = document.createElement('canvas');
showcaseLabelCanvas.width = 512; showcaseLabelCanvas.height = 128;
const showcaseLabelCtx = showcaseLabelCanvas.getContext('2d');
showcaseLabelCtx.fillStyle = '#082f49';
showcaseLabelCtx.fillRect(0, 0, 512, 128);
showcaseLabelCtx.strokeStyle = '#38bdf8'; showcaseLabelCtx.lineWidth = 8;
showcaseLabelCtx.strokeRect(5, 5, 502, 118);
showcaseLabelCtx.fillStyle = '#e0f2fe';
showcaseLabelCtx.font = 'bold 48px Segoe UI, sans-serif';
showcaseLabelCtx.textAlign = 'center'; showcaseLabelCtx.textBaseline = 'middle';
showcaseLabelCtx.fillText('GOURAUD SHADING', 256, 66);
const showcaseLabel = new THREE.Mesh(
  new THREE.PlaneGeometry(5.2, 1.3),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(showcaseLabelCanvas), transparent: false })
);
showcaseLabel.position.set(0, 4.35, -0.2);
gouraudShowcase.add(gouraudSphere, showcasePedestal, showcaseLabel);
gouraudShowcase.position.set(15.7, 0, -34);
scene.add(gouraudShowcase);

// Radial gradient texture used for the glowing sun sprite.
function createGlowTexture(inner, mid) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Additive-blended sprite that fakes the glowing sun on the horizon.
// It follows the player so it always stays at the end of the road (loop.js).
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: createGlowTexture('rgba(255,252,220,1)', 'rgba(255,200,110,0.45)'),
  color: 0xfff3b0, transparent: true, blending: THREE.AdditiveBlending, fog: false
}));
sunSprite.scale.set(125, 125, 1);
scene.add(sunSprite);

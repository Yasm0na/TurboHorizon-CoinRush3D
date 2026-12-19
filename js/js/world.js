/* ========================================================================
 * world.js - Highway, scenery and finish line
 *
 * Section 5: builds the static world. Repeated objects (studs, mountains,
 * buildings, lamps, trees) use InstancedMesh, so thousands of objects
 * cost only a few draw calls.
 *
 * Depends on: textures.js, config.js
 * ======================================================================== */

// ==================== 5. 3000m HIGHWAY & FULLY INSTANCED SCENERY ====================
// Ground plane: a huge terrain quad with the tiled grass texture (Lambert shading).
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(760, TRACK_LENGTH + 800),
  new THREE.MeshLambertMaterial({ map: createTerrainTexture() })
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -TRACK_LENGTH / 2 - 175;
scene.add(ground);

// Road surface: PBR material (MeshStandardMaterial) using the colour map + bump map.
// It receives the sun shadows cast by the cars.
const roadTex = createRoadTextures();
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(ROAD_WIDTH, TRACK_LENGTH + 460),
  new THREE.MeshStandardMaterial({
    map: roadTex.map, bumpMap: roadTex.bumpMap, bumpScale: 0.07,
    roughness: 0.55, metalness: 0.08
  })
);
road.rotation.x = -Math.PI / 2;
road.position.set(0, 0.02, -TRACK_LENGTH / 2 - 170);
road.receiveShadow = true;
scene.add(road);

// Custom GLSL shader: subtle animated neon guide strips along both road edges.
// Kept on separate meshes so the original road material and gameplay remain unchanged.
const roadEdgeShaderMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0x38bdf8) }
  },
  vertexShader: `
    // // Pass the UV coordinates to the fragment shader.
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
      // // dash: scrolling on/off pattern, pulse: soft brightness wave over time,
      // // edgeFade: fades the strip towards its left/right borders.
      float dash = step(0.48, fract(vUv.y * 95.0 - uTime * 1.8));
      float pulse = 0.58 + 0.22 * sin(uTime * 2.2 + vUv.y * 35.0);
      float edgeFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
      float alpha = (0.16 + dash * 0.34) * pulse * edgeFade;
      gl_FragColor = vec4(uColor, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending
});
// Two thin quads (left and right) use the shader above as animated neon guide strips.
const roadEdgeGeometry = new THREE.PlaneGeometry(0.34, TRACK_LENGTH + 460);
const roadEdgeLeft = new THREE.Mesh(roadEdgeGeometry, roadEdgeShaderMaterial);
roadEdgeLeft.rotation.x = -Math.PI / 2;
roadEdgeLeft.position.set(-ROAD_WIDTH / 2 + 0.42, 0.055, -TRACK_LENGTH / 2 - 170);
scene.add(roadEdgeLeft);
const roadEdgeRight = new THREE.Mesh(roadEdgeGeometry, roadEdgeShaderMaterial);
roadEdgeRight.rotation.x = -Math.PI / 2;
roadEdgeRight.position.set(ROAD_WIDTH / 2 - 0.42, 0.055, -TRACK_LENGTH / 2 - 170);
scene.add(roadEdgeRight);

// Metal guard rails and concrete shoulders on both sides of the road.
const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.3 });
const concreteMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
[-1, 1].forEach(side => {
  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, TRACK_LENGTH + 460), concreteMat);
  shoulder.position.set(side * (ROAD_WIDTH / 2 + 1.0), 0.08, -TRACK_LENGTH / 2 - 170);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, TRACK_LENGTH + 460), railMat);
  rail.position.set(side * (ROAD_WIDTH / 2 + 0.65), 0.72, -TRACK_LENGTH / 2 - 170);
  scene.add(shoulder, rail);
});

// Helper object used to compose per-instance matrices (position / rotation / scale)
// for every InstancedMesh below.
const dummy = new THREE.Object3D();

// Instanced Center Cat's Eyes (1 Draw Call)
const studCount = Math.floor((TRACK_LENGTH + 400) / 15);
const studInst = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.24, 0.07, 0.28),
  new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  studCount
);
for (let i = 0; i < studCount; i++) {
  dummy.position.set(0, 0.04, -i * 15);
  dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  studInst.setMatrixAt(i, dummy.matrix);
}
scene.add(studInst);

// Instanced Mountains (1 Draw Call)
const mtnPositions = [];
for (let z = 40; z > -TRACK_LENGTH - 220; z -= 115) {
  [-1, 1].forEach(side => {
    mtnPositions.push({
      x: side * (130 + Math.random() * 60), z,
      r: 58 + Math.random() * 45, h: 48 + Math.random() * 64, rot: Math.random() * Math.PI
    });
  });
}
const mtnInst = new THREE.InstancedMesh(
  new THREE.ConeGeometry(1, 1, 5),
  new THREE.MeshLambertMaterial({ color: 0x2c2538, flatShading: true }),
  mtnPositions.length
);
mtnPositions.forEach((m, i) => {
  dummy.position.set(m.x, m.h / 2 - 4, m.z);
  dummy.rotation.set(0, m.rot, 0);
  dummy.scale.set(m.r, m.h, m.r);
  dummy.updateMatrix();
  mtnInst.setMatrixAt(i, dummy.matrix);
});
scene.add(mtnInst);

// Instanced Buildings (3 Draw Calls for ALL buildings across 3000m!), Lights & Trees
// Procedurally generate street-light spots, buildings and trees along both
// sides of the highway (random sizes and positions each run).
const lightSpots = [], treeSpots = [];
const buildingGroups = [[], [], []];
const buildingMats = ['#263244', '#334155', '#1e293b'].map(
  c => new THREE.MeshStandardMaterial({ map: createBuildingTexture(c), roughness: 0.4, metalness: 0.3 })
);

for (let z = -25; z > -TRACK_LENGTH - 380; z -= 36) {
  [-1, 1].forEach(side => {
    if (Math.abs(z) % 72 < 36) lightSpots.push({ side, z });
    if (Math.random() > 0.36) {
      const styleIdx = Math.floor(Math.random() * 3);
      buildingGroups[styleIdx].push({
        x: side * (ROAD_WIDTH / 2 + 13 + Math.random() * 14),
        z,
        w: 10 + Math.random() * 6,
        h: 18 + Math.random() * 32
      });
    } else {
      treeSpots.push({ x: side * (ROAD_WIDTH / 2 + 6 + Math.random() * 3), z });
    }
  });
}

// One InstancedMesh per building style: a unit cube scaled to each building size.
const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
buildingGroups.forEach((list, idx) => {
  const inst = new THREE.InstancedMesh(unitBoxGeo, buildingMats[idx], list.length);
  list.forEach((b, i) => {
    dummy.position.set(b.x, b.h / 2, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.w, b.h, 11);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  scene.add(inst);
});

// Street lamps (pole + arm + glowing lamp head), all instanced for speed.
const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });
const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 9, 6), poleMat, lightSpots.length);
const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.14, 0.14), poleMat, lightSpots.length);
const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.2, 0.45), new THREE.MeshBasicMaterial({ color: 0xfff8dc }), lightSpots.length);

lightSpots.forEach((l, i) => {
  const px = l.side * (ROAD_WIDTH / 2 + 1.45);
  dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
  dummy.position.set(px, 4.5, l.z); dummy.updateMatrix(); poleInst.setMatrixAt(i, dummy.matrix);
  dummy.position.set(px - l.side * 1.25, 8.9, l.z); dummy.updateMatrix(); armInst.setMatrixAt(i, dummy.matrix);
  dummy.position.set(px - l.side * 2.25, 8.75, l.z); dummy.updateMatrix(); lampInst.setMatrixAt(i, dummy.matrix);
});
scene.add(poleInst, armInst, lampInst);

// Trees: instanced trunk (cylinder) and foliage (cone).
const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3.2, 6), new THREE.MeshLambertMaterial({ color: 0x4a2c18 }), treeSpots.length);
const coneInst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.5, 6.2, 6), new THREE.MeshLambertMaterial({ color: 0x1d5b34 }), treeSpots.length);
treeSpots.forEach((t, i) => {
  dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
  dummy.position.set(t.x, 1.6, t.z); dummy.updateMatrix(); trunkInst.setMatrixAt(i, dummy.matrix);
  dummy.position.set(t.x, 5.4, t.z); dummy.updateMatrix(); coneInst.setMatrixAt(i, dummy.matrix);
});
scene.add(trunkInst, coneInst);

// Distance Signs Every 500m (2500m -> 500m)
[500, 1000, 1500, 2000, 2500].forEach(rem => {
  const g = new THREE.Group();
  [-1, 1].forEach(s => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 10, 6), poleMat);
    p.position.set(s * (ROAD_WIDTH / 2 + 1.2), 5, 0);
    g.add(p);
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 3, 0.45, 0.45), poleMat);
  beam.position.set(0, 9.6, 0);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(11, 2.6, 0.35),
    new THREE.MeshLambertMaterial({ map: createSignTexture(`FINISH  ${rem}m`) })
  );
  sign.position.set(0, 9.4, 0.3);
  g.add(beam, sign);
  g.position.z = -(TRACK_LENGTH - rem);
  scene.add(g);
});

// Finish Line Arch
const finishGroup = new THREE.Group();
const archMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5, roughness: 0.3 });
[-1, 1].forEach(s => {
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 11, 1.4), archMat);
  p.position.set(s * (ROAD_WIDTH / 2 + 0.7), 5.5, 0);
  finishGroup.add(p);
});
const banner = new THREE.Mesh(
  new THREE.BoxGeometry(ROAD_WIDTH + 2.6, 2.6, 1.4),
  new THREE.MeshBasicMaterial({ map: createCheckerTexture() })
);
banner.position.set(0, 9.8, 0);
const finishLight = new THREE.PointLight(0xfbbf24, 3.0, 50);
finishLight.position.set(0, 7.5, 4);
finishGroup.add(banner, finishLight);
finishGroup.position.z = -TRACK_LENGTH;
scene.add(finishGroup);

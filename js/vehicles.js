/* ========================================================================
 * vehicles.js - Car builder
 *
 * Section 6: creates the shared materials and the createVehicle() factory
 * used for the player car and all traffic cars.
 *
 * Depends on: lighting.js (scene)
 * ======================================================================== */

// ==================== 6. SHARED-MATERIAL PBR VEHICLE BUILDER ====================
// Shared wheel geometries (rotated so the wheels spin around the X axis).
const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.38, 14);
tireGeo.rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.40, 10);
rimGeo.rotateZ(Math.PI / 2);

// Shared materials: re-using materials and geometries keeps memory and draw calls low.
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85, metalness: 0.05 });
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.14, metalness: 0.92 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.5, metalness: 0.4 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x090f1a, roughness: 0.08, metalness: 0.9 });
const hlMat = new THREE.MeshBasicMaterial({ color: 0xfffce8 });
const trafficTailMat = new THREE.MeshBasicMaterial({ color: 0xff2e2e });

const playerPaintMat = new THREE.MeshPhongMaterial({ color: 0xdc2626, specular: 0xffffff, shininess: 95 }); // Explicit Phong diffuse + specular lighting
const playerTailMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xef4444, emissiveIntensity: 1.4, roughness: 0.2 });
const trafficPaintMats = [0x1d4ed8, 0xe2e8f0, 0x15803d, 0x7e22ce, 0xeab308, 0x0e7490, 0xea580c, 0x334155].map(
  col => new THREE.MeshStandardMaterial({ color: col, metalness: 0.7, roughness: 0.2, envMapIntensity: 1.25 })
);

// Builds a low-poly car from boxes and cylinders.
//   paintMat : body paint material
//   type     : 'sedan' | 'suv' | 'sports' (changes body and cabin size)
//   isPlayer : adds a rear wing, mirrors and steerable wheel groups
// Returns a THREE.Group; wheel meshes are stored in group.userData.wheels.
function createVehicle(paintMat, type = 'sedan', isPlayer = false) {
  const group = new THREE.Group();
  const isSUV = type === 'suv';
  const bodyLen = isSUV ? 4.85 : 4.65;
  const bodyH = isSUV ? 0.82 : 0.64;

  // Main body of the car.
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.22, bodyH, bodyLen), paintMat);
  chassis.position.y = 0.42 + bodyH / 2;
  chassis.castShadow = true;

  // Cabin (glass), roof panel and slanted windshield. Sizes depend on the vehicle type.
  const cabLen = isSUV ? 2.7 : 2.0;
  const cabH = isSUV ? 0.74 : 0.56;
  const cabZ = isSUV ? 0.32 : 0.18;
  const cabBaseY = 0.42 + bodyH;

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.84, cabH, cabLen), glassMat);
  cabin.position.set(0, cabBaseY + cabH / 2 - 0.03, cabZ);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.10, cabLen - 0.28), paintMat);
  roof.position.set(0, cabBaseY + cabH - 0.02, cabZ);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.78), glassMat);
  windshield.position.set(0, cabBaseY + cabH * 0.45, cabZ - cabLen / 2 - 0.24);
  windshield.rotation.x = 0.72;

  // Front grille.
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.26, 0.10), darkTrimMat);
  grille.position.set(0, 0.66, -bodyLen / 2 - 0.01);

  // Headlights (white) at the front and tail lights at the rear.
  // The player tail lights glow brighter when braking (see loop.js).
  const tailMat = isPlayer ? playerTailMat : trafficTailMat;
  [-0.76, 0.76].forEach(lx => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.20, 0.10), hlMat);
    hl.position.set(lx, 0.76, -bodyLen / 2 - 0.01);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.10), tailMat);
    tl.position.set(lx, 0.80, bodyLen / 2 + 0.01);
    group.add(hl, tl);
  });

  group.add(chassis, cabin, roof, windshield, grille);

  // Player-only parts: rear wing with two struts and two side mirrors.
  if (isPlayer) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.10, 0.46), darkTrimMat);
    wing.position.set(0, 1.38, 2.08);
    [-0.76, 0.76].forEach(sx => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, 0.24), darkTrimMat);
      strut.position.set(sx, 1.18, 2.08);
      group.add(strut);
    });
    [-1.18, 1.18].forEach(mx => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.20), paintMat);
      mirror.position.set(mx, cabBaseY + 0.12, cabZ - cabLen / 2 - 0.05);
      group.add(mirror);
    });
    group.add(wing);

  }

  // Four wheels. Player wheels are groups (tyre + chrome rim) so the front pair can steer;
  // traffic wheels are plain tyre meshes.
  const wheels = [];
  const wz = bodyLen * 0.31;
  [[-1.12, 0.46, -wz], [1.12, 0.46, -wz], [-1.12, 0.46, wz], [1.12, 0.46, wz]].forEach(pos => {
    if (isPlayer) {
      const wg = new THREE.Group();
      wg.position.set(...pos);
      wg.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, chromeMat));
      group.add(wg);
      wheels.push(wg);
    } else {
      const w = new THREE.Mesh(tireGeo, tireMat);
      w.position.set(...pos);
      group.add(w);
      wheels.push(w);
    }
  });

  group.userData = { wheels, dir: 1, baseSpeed: 20 };
  return group;
}

// Create the player car (red Phong-shaded sports car) and add it to the scene.
const car = createVehicle(playerPaintMat, 'sports', true);
scene.add(car);

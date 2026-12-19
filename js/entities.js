/* ========================================================================
 * entities.js - Sparks, coins and traffic
 *
 * Section 7: all dynamic objects are created once ("pooled") at start-up and
 * only shown / moved during play, which avoids garbage-collection lag.
 *
 * Depends on: vehicles.js, config.js
 * ======================================================================== */

// ==================== 7. PRE-POOLED SPARKS, COINS & 28 TRAFFIC CARS ====================
// Spark particles: a pool of 14 small boxes re-used for every crash
// (no objects are created while playing).
const sparks = [];
const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.32);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
for (let i = 0; i < 14; i++) {
  const s = new THREE.Mesh(sparkGeo, sparkMat);
  s.visible = false;
  s.userData = { vx: 0, vy: 0, vz: 0, life: 0 };
  scene.add(s);
  sparks.push(s);
}
// Launches every spark from the crash point with a random velocity and lifetime.
// Their movement and gravity are simulated in loop.js.
function spawnSparks(x, y, z) {
  sparks.forEach(s => {
    s.visible = true;
    s.position.set(x, y + 0.8, z - 1.5);
    s.userData.vx = (Math.random() - 0.5) * 18;
    s.userData.vy = 4 + Math.random() * 10;
    s.userData.vz = (Math.random() - 0.5) * 18;
    s.userData.life = 0.42 + Math.random() * 0.25;
  });
}

// Pre-Pool ~160 Metallic Coins across 3000m (Target = 40)
const coinGeo = new THREE.CylinderGeometry(0.86, 0.86, 0.22, 16);
coinGeo.rotateX(Math.PI / 2);
const coinMat = new THREE.MeshStandardMaterial({
  color: 0xfbbf24, emissive: 0x713f12, emissiveIntensity: 0.45,
  metalness: 0.95, roughness: 0.14, envMapIntensity: 1.4
});
// Create the coins once; their lane is randomised in resetWorld().
const coinsList = [];
for (let z = -30; z > -TRACK_LENGTH + 28; z -= 18.5) {
  const coin = new THREE.Mesh(coinGeo, coinMat);
  coin.userData.origZ = z;
  scene.add(coin);
  coinsList.push(coin);
}

// Pre-Pool ALL 28 Traffic Cars at Startup (Zero Mid-Race Lag)
const trafficPool = [];
for (let i = 0; i < MAX_TRAFFIC; i++) {
  const mat = trafficPaintMats[i % trafficPaintMats.length];
  const vType = i % 3 === 0 ? 'suv' : 'sedan';
  const tCar = createVehicle(mat, vType, false);
  tCar.visible = false;
  scene.add(tCar);
  trafficPool.push(tCar);
}

// How many traffic cars are currently active (grows with the difficulty level).
let activeTrafficCount = INITIAL_TRAFFIC;

// Places a traffic car ahead of the player in a random lane without overlapping others.
// Left lanes = oncoming traffic (rotated 180 degrees, moves towards +Z).
// Right lanes = same direction (moves towards -Z).
// speedMult scales the speed with the current difficulty.
function placeTrafficCar(tCar, minAhead, maxAhead, speedMult = 1) {
  const isLeftSide = Math.random() < 0.52;
  let lane, zPos;
  for (let attempt = 0; attempt < 10; attempt++) {
    lane = isLeftSide
      ? LEFT_LANES[Math.floor(Math.random() * LEFT_LANES.length)]
      : RIGHT_LANES[Math.floor(Math.random() * RIGHT_LANES.length)];
    zPos = car.position.z - (minAhead + Math.random() * (maxAhead - minAhead));
    const clash = trafficPool.some(
      o => o.visible && o !== tCar && Math.abs(o.position.x - lane) < 1.2 && Math.abs(o.position.z - zPos) < 22
    );
    if (!clash) break;
  }

  tCar.position.set(lane, 0, Math.max(-TRACK_LENGTH + 40, zPos));
  if (isLeftSide) {
    tCar.rotation.y = Math.PI;
    tCar.userData.dir = 1;
    tCar.userData.baseSpeed = (22 + Math.random() * 14) * speedMult;
  } else {
    tCar.rotation.y = 0;
    tCar.userData.dir = -1;
    tCar.userData.baseSpeed = (18 + Math.random() * 12) * speedMult;
  }
}

// Resets coins (new random lane each) and traffic to the starting state of a race.
function resetWorld() {
  coinsList.forEach(c => {
    c.visible = true;
    c.position.set(ALL_LANES[Math.floor(Math.random() * ALL_LANES.length)], 1.15, c.userData.origZ);
  });

  activeTrafficCount = INITIAL_TRAFFIC;
  trafficPool.forEach((tCar, i) => {
    if (i < INITIAL_TRAFFIC) {
      tCar.visible = true;
      placeTrafficCar(tCar, 85 + i * 34, 115 + i * 38, 1);
    } else {
      tCar.visible = false;
    }
  });
}

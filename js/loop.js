/* ========================================================================
 * loop.js - Main loop, physics-like effects and cameras
 *
 * Section 9b: per-frame update: speed / steering physics, coin pickup, traffic AI,
 * collision checks, sparks, sun + shadow tracking, three camera modes and rendering.
 *
 * Depends on: every other js file (this file must be loaded last)
 * ======================================================================== */

// Reusable vectors for the camera (avoids creating new objects every frame).
const camTargetVec = new THREE.Vector3();
const camLookVec = new THREE.Vector3();
const clock = new THREE.Clock();

// FPS counter state (the value is shown in the bottom-left corner).
const fpsElement = document.getElementById('fpsCounter');
let fpsFrames = 0;
let fpsLastUpdate = performance.now();

// MAIN LOOP (runs every frame via requestAnimationFrame).
// dt = seconds since the last frame, clamped to 50 ms so the game
// does not "jump" after a tab switch or a slow frame.
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  // Live FPS measurement (updated twice per second).
  fpsFrames++;
  const fpsNow = performance.now();
  if (fpsNow - fpsLastUpdate >= 500) {
    const measuredFps = Math.round(fpsFrames * 1000 / (fpsNow - fpsLastUpdate));
    fpsElement.textContent = `FPS: ${measuredFps}`;
    fpsElement.style.color = measuredFps >= 50 ? '#4ade80' : measuredFps >= 30 ? '#fbbf24' : '#f87171';
    fpsFrames = 0;
    fpsLastUpdate = fpsNow;
  }
  roadEdgeShaderMaterial.uniforms.uTime.value = elapsed;

  // Game logic (timer, difficulty, driving, coins, traffic, collisions) only runs during a race.
  if (gameRunning) {
    timeLeft -= dt;
    raceElapsed += dt;
    if (timeLeft <= 0) { timeLeft = 0; endGame('time'); }
    else {
    // After a crash the car blinks (short invulnerability) for about 1.15 seconds.
    if (hitCooldown > 0) {
      hitCooldown -= dt;
      car.visible = Math.floor(elapsed * 18) % 2 === 0;
    } else {
      car.visible = true;
    }

    // Progressive 5-Level Difficulty across the 3000m Highway (7 -> 28 Cars)
    const diffRatio = Math.min(1, raceElapsed / 60);
    const desiredTraffic = Math.min(MAX_TRAFFIC, INITIAL_TRAFFIC + Math.floor(raceElapsed / 2.7));
    const speedMultiplier = 1 + diffRatio * 0.78;

    if (activeTrafficCount < desiredTraffic && car.position.z > -TRACK_LENGTH + 190) {
      const nextCar = trafficPool[activeTrafficCount];
      nextCar.visible = true;
      placeTrafficCar(nextCar, 170, 300, speedMultiplier);
      activeTrafficCount++;
    }

    // Nitro Boost + Smooth FOV Transition
    const nitroActive = nitroTimer > 0;
    if (nitroActive) {
      nitroTimer -= dt;
      shakeMag = Math.max(shakeMag, 0.045);
    }
    if (nitroCooldown > 0) nitroCooldown = Math.max(0, nitroCooldown - dt);

    const targetFov = nitroActive ? 82 : 64;
    if (Math.abs(camera.fov - targetFov) > 0.06) {
      camera.fov = smoothLerp(camera.fov, targetFov, 7, dt);
      camera.updateProjectionMatrix();
    }

    // Holding W / Up builds speed; exhaust flame effects have been removed.
    const braking = keys['KeyS'] || keys['ArrowDown'];
    const accelerating = keys['KeyW'] || keys['ArrowUp'];
    playerTailMat.emissiveIntensity = braking ? 4.2 : 1.3;

    const maxSpeed = 400 / 3.5; // Maximum displayed speed: 400 km/h, with or without Nitro.
    if (accelerating) {
      speed = smoothLerp(speed, maxSpeed, 1.15, dt);
    } else if (braking) {
      speed = smoothLerp(speed, 0, 3.8, dt);
    } else {
      speed = smoothLerp(speed, CRUISE_SPEED, 1.4, dt);
    }

    // ==================== SILKY-SMOOTH LATERAL STEERING PHYSICS ====================
    let rawSteer = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) rawSteer -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) rawSteer += 1;

    steerSmooth = smoothLerp(steerSmooth, rawSteer, 11, dt);
    const speedSteerScale = Math.min(1, 0.25 + Math.abs(speed) / 28);
    const maxLateralSpeed = 23.5 * speedSteerScale;
    const targetLatVel = steerSmooth * maxLateralSpeed;
    lateralVel = smoothLerp(lateralVel, targetLatVel, rawSteer !== 0 ? 9.5 : 8.0, dt);

    car.position.x += lateralVel * dt;
    const roadLimit = ROAD_WIDTH / 2 - 1.65;
    if (car.position.x < -roadLimit) {
      car.position.x = -roadLimit;
      lateralVel = Math.max(0, lateralVel * -0.2);
    } else if (car.position.x > roadLimit) {
      car.position.x = roadLimit;
      lateralVel = Math.min(0, lateralVel * -0.2);
    }

    const latNorm = lateralVel / 23.5;
    car.rotation.y = smoothLerp(car.rotation.y, -latNorm * 0.16, 12, dt);
    car.rotation.z = smoothLerp(car.rotation.z, latNorm * 0.085, 10, dt);
    car.rotation.x = smoothLerp(car.rotation.x, (braking && speed > 5) ? -0.025 : (nitroActive ? 0.03 : 0), 8, dt);
    car.position.z -= speed * dt;


    // Player Wheels Spin & Smooth Front Steering Angle
    car.userData.wheels.forEach((w, idx) => {
      w.rotation.x -= speed * dt * 1.95;
      if (idx < 2) w.rotation.y = smoothLerp(w.rotation.y, -steerSmooth * 0.36, 14, dt);
    });

    // Coins Animation, Subtle Magnetic Pull & Pickup
    for (let i = 0; i < coinsList.length; i++) {
      const c = coinsList[i];
      if (!c.visible) continue;
      const dz = c.position.z - car.position.z;
      if (dz > 12 || dz < -220) continue;
      c.rotation.y += 3.8 * dt;
      c.position.y = 1.15 + Math.sin(elapsed * 4.2 + i) * 0.24;

      const dx = car.position.x - c.position.x;
      const distSq = dx * dx + dz * dz;
      if (distSq < 18 && distSq > 4) {
        c.position.x = smoothLerp(c.position.x, car.position.x, 7, dt);
      }
      if (distSq < 7.2 && Math.abs(car.position.y - c.position.y) < 2.4) {
        c.visible = false;
        coinsCollected++;
        score += 100;
        playTone(880, 1320, 0.1, 'sine', 0.06);
      }
    }

    // Active Pooled Two-Way Traffic
    for (let i = 0; i < activeTrafficCount; i++) {
      const tCar = trafficPool[i];
      const moveSpeed = tCar.userData.baseSpeed * (1 + diffRatio * 0.25);
      tCar.position.z += tCar.userData.dir * moveSpeed * dt;

      const dzSigned = tCar.position.z - car.position.z;
      if (dzSigned < 20 && dzSigned > -200) {
        tCar.userData.wheels.forEach(w => { w.rotation.x -= moveSpeed * dt * 1.85; });
      }

      if ((dzSigned > 28 || dzSigned < -320) && car.position.z > -TRACK_LENGTH + 180) {
        placeTrafficCar(tCar, 155, 300, speedMultiplier);
      }

      if (hitCooldown <= 0) {
        if (Math.abs(car.position.x - tCar.position.x) < 2.1 && Math.abs(dzSigned) < 4.2 && car.position.y < 1.65) {
          score = Math.max(0, score - 150);
          const coinsLost = Math.min(2, coinsCollected);
          coinsCollected = Math.max(0, coinsCollected - 2);
          domCoins.textContent = `${coinsCollected} / ${COIN_TARGET}`;
          domCoins.className = coinsCollected >= COIN_TARGET ? 'green' : 'gold';
          speed = Math.min(speed * 0.25, -8);
          lateralVel *= -0.4;
          hitCooldown = 1.15;
          triggerCrashFeedback(coinsLost);
        }
      }
    }

    // Finish Line Check
    if (car.position.z <= -TRACK_LENGTH) {
      endGame(coinsCollected >= COIN_TARGET ? 'win' : 'coins');
    }

    // Throttled HUD Updates (Every 80ms)
    hudAccum += dt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      domCoins.textContent = `${coinsCollected} / ${COIN_TARGET}`;
      domCoins.className = coinsCollected >= COIN_TARGET ? 'green' : 'gold';
      domScore.textContent = score;
      domTraffic.textContent = `${activeTrafficCount} Cars`;
      domSpeed.textContent = Math.max(0, Math.round(speed * 3.5));
      domTimer.textContent = timeLeft.toFixed(1);
      domTimer.className = timeLeft < 14 ? 'danger' : 'cyan';

      const meters = Math.min(TRACK_LENGTH, Math.max(0, Math.round(-car.position.z)));
      domDist.textContent = `${meters} / ${TRACK_LENGTH}m`;
      domProgFill.style.width = `${(meters / TRACK_LENGTH) * 100}%`;

      if (nitroActive) domNitro.textContent = 'BOOSTING!';
      else if (nitroCooldown > 0) domNitro.textContent = `Recharging (${nitroCooldown.toFixed(1)}s)`;
      else domNitro.textContent = 'READY (Click)';

      if (raceElapsed < 14) { domDiff.textContent = 'LVL 1 (Normal)'; domDiff.className = 'green'; }
      else if (raceElapsed < 28) { domDiff.textContent = 'LVL 2 (Hard)'; domDiff.className = 'gold'; }
      else if (raceElapsed < 42) { domDiff.textContent = 'LVL 3 (Very Hard)'; domDiff.className = 'orange'; }
      else if (raceElapsed < 56) { domDiff.textContent = 'LVL 4 (Extreme)'; domDiff.className = 'purple'; }
      else { domDiff.textContent = 'LVL 5 (INSANE!)'; domDiff.className = 'danger'; }
    }
    }
  }

  // Sparks Update
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i];
    if (!s.visible) continue;
    s.userData.life -= dt;
    if (s.userData.life <= 0) { s.visible = false; continue; }
    s.position.x += s.userData.vx * dt;
    s.position.y += s.userData.vy * dt;
    s.position.z += s.userData.vz * dt;
    s.userData.vy -= 28 * dt;
  }

  // Sun & Shadow Frustum Tracking
  sunSprite.position.set(0, 34, car.position.z - 370);
  sunLight.position.set(car.position.x + 24, 42, car.position.z - 25);
  sunLight.target.position.set(car.position.x, 0, car.position.z - 15);

  // Camera Shake & Silky Frame-Rate-Independent Camera Follow
  shakeMag *= Math.pow(0.05, dt);
  const sx = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag : 0;
  const sy = shakeMag > 0.01 ? (Math.random() - 0.5) * shakeMag : 0;

  if (cameraMode === 0) {
    camTargetVec.set(
      car.position.x * 0.78 - lateralVel * 0.05 + sx,
      car.position.y + 4.5 + sy,
      car.position.z + 10.2 + (speed > 68 ? 0.6 : 0)
    );
    camera.position.lerp(camTargetVec, 1 - Math.exp(-9.5 * dt));
    camLookVec.set(car.position.x + lateralVel * 0.06, car.position.y + 1.3, car.position.z - 20);
    camera.lookAt(camLookVec);
  } else if (cameraMode === 1) {
    camera.position.set(car.position.x + sx * 0.25, car.position.y + 1.82 + sy * 0.25, car.position.z - 0.6);
    camera.lookAt(car.position.x + lateralVel * 0.08, car.position.y + 1.35, car.position.z - 32);
  } else {
    const dist = 13.5;
    camera.position.set(
      car.position.x + Math.sin(orbitYaw) * Math.cos(orbitPitch) * dist,
      car.position.y + Math.sin(orbitPitch) * dist + 2,
      car.position.z + Math.cos(orbitYaw) * Math.cos(orbitPitch) * dist
    );
    camera.lookAt(car.position.x, car.position.y + 1.1, car.position.z);
  }

  renderer.render(scene, camera);
}

// Keep the camera aspect ratio and renderer size in sync with the browser window.
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start-up: place coins and traffic, then start the render loop.
// The menu overlay waits for the START button (see game.js).
resetWorld();
animate();

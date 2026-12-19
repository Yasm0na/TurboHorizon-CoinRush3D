/* ========================================================================
 * config.js - Game constants
 *
 * Section 3: tweak these values to change the length, difficulty and rules of the game.
 *
 * Depends on: scene.js
 * ======================================================================== */

// ==================== 3. GAME CONSTANTS (3000m LONG HIGHWAY) ====================
// World units are metres. The player drives from z = 0 towards z = -TRACK_LENGTH.
const TRACK_LENGTH = 3000;
// Total road width (4 lanes of ~6.2 m each plus shoulders).
const ROAD_WIDTH = 26;
const LEFT_LANES = [-9.2, -3.1];   // Oncoming traffic (+Z)
const RIGHT_LANES = [3.1, 9.2];    // Same-direction traffic (-Z)
// Lane centre positions on the X axis (used for traffic and coin placement).
const ALL_LANES = [...LEFT_LANES, ...RIGHT_LANES];

const TOTAL_TIME = 90;             // Balanced for 3000m
const COIN_TARGET = 40;            // Required coins to win
const INITIAL_TRAFFIC = 7;         // Starting traffic cars
const MAX_TRAFFIC = 28;            // Peak traffic cars

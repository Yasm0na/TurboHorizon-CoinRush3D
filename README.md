

# Turbo Horizon: Coin Rush 3D

A real-time 3D arcade racing game that runs in the browser (WebGL / Three.js r128).
Drive a sports car down a 3000 m highway, collect coins, dodge two-way traffic and
reach the finish line before the time runs out.

> CSC317 Computer Graphics - Final Project
>  - Members: `<yasmeen abdelhamid  (320240089)>`, `Amir Ahmed  (320250112)`, `Yahia Mohamed (320240087)>`

## Objective

Collect at least **40 coins** and cross the **3000 m** finish line within **90 seconds**.
Crashing into a car costs score and up to 2 coins. Traffic grows from 7 to 28 cars and gets
faster across 5 difficulty levels.

## How to run

No installation or build step is needed. All textures and sounds are generated in code,
and a local copy of Three.js is included in `libs/`.

**Option 1 - open the file**
1. Download / clone this repository.
2. Double-click `index.html` (use a recent Chrome, Edge or Firefox).

**Option 2 - local web server (recommended if something does not load)**
- Windows: double-click `run_server.bat`
- macOS / Linux: run `./run_server.sh`
- or manually: `python -m http.server 8000`, then open <http://localhost:8000>

Click **START RACE** to begin.

## Controls

| Input | Action |
|---|---|
| `W` / `Up` | Accelerate |
| `S` / `Down` | Brake |
| `A` `D` / `Left` `Right` | Steer |
| Left mouse click | Nitro boost (has a cooldown) |
| Right mouse button + drag | Orbit the camera (in *Mouse Orbit* mode) |
| `C` | Switch camera: 3rd person / Hood (1st person) / Mouse Orbit |
| `M` | Sound on / off |
| `Esc` | Pause (Continue / Restart) |

## Graphics techniques (where to find them)

| Requirement | Implementation | File |
|---|---|---|
| Real-time 3D scene | Three.js WebGL renderer, live FPS counter (bottom-left) | `js/scene.js`, `js/loop.js` |
| Dynamic cameras | 3rd person (smooth follow + shake), hood view, mouse orbit; FOV widens during nitro | `js/loop.js`, `js/input.js` |
| Model / view / projection | `THREE.PerspectiveCamera`, `lookAt`, per-object transforms, resize handling | `js/scene.js`, `js/loop.js` |
| Phong shading | Player car paint uses `MeshPhongMaterial` (diffuse + specular) | `js/vehicles.js` |
| Gouraud shading | Custom GLSL `ShaderMaterial`, lighting computed per vertex (blue sphere on a pedestal near the start, right side of the road) | `js/lighting.js` |
| Lighting | Directional sun with shadows, hemisphere light, point light at the finish line | `js/lighting.js`, `js/world.js` |
| Textures | Procedural canvas textures: asphalt (colour + bump map), terrain, building facades, signs, finish checker | `js/textures.js` |
| Materials | PBR metal car paint, chrome, glass, tyres, coins with environment reflections | `js/vehicles.js`, `js/entities.js` |
| Custom shaders | Animated neon road-edge strips (GLSL) and the Gouraud shader | `js/world.js`, `js/lighting.js` |
| Animation / physics-like effects | Spinning coins, rotating and steering wheels, smooth steering and speed damping, car tilt, crash sparks with gravity, camera shake, blinking invulnerability | `js/loop.js`, `js/entities.js` |
| Performance | InstancedMesh for buildings, trees, lamps, studs, mountains; pooled traffic, coins and sparks | `js/world.js`, `js/entities.js` |
| Audio | Procedural music and sound effects (Web Audio API) | `js/audio.js` |

## Project structure

```
TurboHorizon_CoinRush3D/
├── index.html          HUD / menu markup and script loading order
├── css/style.css       HUD, overlay and button styling
├── js/
│   ├── audio.js        Synthesized sound effects and music
│   ├── scene.js        Renderer, camera, scene, sky, smoothing helper
│   ├── lighting.js     Lights, shadows, Gouraud demo object, sun sprite
│   ├── config.js       Game constants (track length, lanes, time, targets)
│   ├── textures.js     Procedural textures
│   ├── world.js        Road, scenery, finish line
│   ├── vehicles.js     Car builder and shared materials
│   ├── entities.js     Sparks, coins, traffic pool, world reset
│   ├── input.js        Keyboard and mouse input
│   ├── game.js         Game state, HUD helpers, start/pause/end logic
│   └── loop.js         Main loop: physics, collisions, cameras, rendering
└── libs/
    ├── three.min.js    Three.js r128 (MIT licence, see three.LICENSE)
    └── three.LICENSE
```

The scripts are plain (non-module) scripts and share global variables, so the order in
`index.html` must be kept: `audio, scene, lighting, config, textures, world, vehicles,
entities, input, game, loop`.

## Tools

- Language: JavaScript (ES6), GLSL, HTML5, CSS3
- Graphics: Three.js r128 (WebGL), HTML5 Canvas (procedural textures), Web Audio API
- No external image, model or audio assets are used.

## Division of work

## Division of Work

The work was divided equally between the three team members.

| Member | Student ID | Responsibilities | Main files | Contribution |
|---|---|---|---|---|
| `yahia mohamed` | `320240087` | **Graphics & World** – renderer, scene, camera setup, sunset sky; lighting (sun, hemisphere, point light) and shadows; Gouraud shader demo and neon road-edge shader; procedural textures; road, buildings, trees, lamps, finish line | `scene.js`, `lighting.js`, `textures.js`, `world.js` | 33.3% |
| `amir ahmed ` | `320250112` | **Gameplay & Vehicles** – player and traffic car models, Phong / PBR materials; driving physics, steering, nitro, collisions, crash effects; coins, traffic pool, difficulty levels, game flow (win / lose / pause); camera mode logic and main loop | `vehicles.js`, `entities.js`, `game.js`, `loop.js` | 33.3% |
| `yasmeen abdelhamid` | `320240089` | **Input, UI, Audio & Documentation** – keyboard and mouse input, camera switching and orbit control; HUD, menus, styling, sound; game constants, testing and bug fixing; README, report, demo video and GitHub repository | `input.js`, `audio.js`, `config.js`, `index.html`, `style.css`, `README.md` | 33.4% |

A signed Team Contribution Sheet is included in the repository: `docs/CSC317_Team_Contribution_Sheet.pdf`.

## Licence

Game code: for educational use (course project). Three.js is MIT licensed (`libs/three.LICENSE`).

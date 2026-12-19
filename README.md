# Gesture Birds 🐦

**A playable 2D slingshot physics game controlled by real hand gestures.** Use a webcam to pinch, pull back, aim, and release birds at green pig towers. Mouse and touch controls are included as a fallback.

![Gesture Birds game](https://img.shields.io/badge/gameplay-webcam%20%2B%20mouse-32a852?style=for-the-badge)
![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript)
![Physics](https://img.shields.io/badge/Physics-Matter.js-ff7a45?style=flat-square)

## Download the game source

The complete Vite project (React components, TypeScript game engine, MediaPipe hand tracker, Matter.js physics, assets/configuration, and package files) is included in [`gesture-birds-source.zip`](./gesture-birds-source.zip). Download it from the repository, extract it, open the extracted `gesture-birds` folder, and run the commands below.

## Run locally

Requirements: Node.js 18+ and npm. A webcam is optional; mouse/touch mode works without one.

```bash
# After extracting gesture-birds-source.zip:
cd gesture-birds
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). `localhost` is treated as a secure origin by modern browsers and allows camera access. For a deployed site, use HTTPS.

Useful scripts:

```bash
npm run dev        # start the Vite development server
npm run typecheck  # TypeScript type-check
npm run build      # type-check and create the production build in dist/
npm run preview    # preview the production build locally
```

## Play

### Webcam / hand gestures

1. Select **Hand tracking** from the main menu and start a level.
2. Allow camera access when the browser asks. Keep your hand visible in front of the camera.
3. Move the midpoint between your thumb tip and index-finger tip near the slingshot bird.
4. Pinch to grab, pull left and slightly down to aim, then open your fingers to launch.
5. Pinch again while a bird is in flight to trigger its special ability.

The game mirrors the webcam image so hand movement feels like a mirror. It draws all 21 MediaPipe landmarks and the hand skeleton on the game canvas. Hand detection runs locally in the browser; the video stream is not uploaded by this app.

**Camera setup:** the first start downloads the MediaPipe Tasks Vision WebAssembly runtime and hand-landmarker model from their hosting URLs. An internet connection is needed for this initial download. The browser caches downloaded files. Camera access requires `localhost` or an HTTPS origin.

### Mouse / touch fallback

Choose **Mouse or touch**, then drag the bird backwards and release. Pointer controls work on touchscreens too. The camera button in the HUD can be used to enable or disable the webcam while playing.

### Controls

| Action | Gesture | Mouse / keyboard |
|---|---|---|
| Grab the bird | Pinch near the slingshot | Pointer down on the bird / sling area |
| Aim | Move pinched fingers backwards | Drag backwards |
| Launch | Release the pinch | Release pointer |
| Bird special ability | Pinch again while bird is flying | Click again or press `Space` |
| Pause / resume | — | `P` or `Esc` |
| Restart level | — | `R` |

## Birds

- **Red bird:** reliable all-rounder.
- **Blue bird:** splits into three birds when its ability is triggered.
- **Yellow bird:** gets a speed boost when its ability is triggered.
- **Bomb bird:** explodes on impact after a short fuse, or immediately when its ability is triggered.

## Gameplay systems

- Six handcrafted levels with progressive structure complexity and unlockable progression.
- Matter.js rigid-body physics: gravity, rotation, collisions, and falling structures.
- Three destructible materials: glass is fragile, wood is medium strength, and stone is durable.
- Green enemies take damage from impacts and explosions. Eliminate all enemies to finish the level.
- Score popups, material debris, impact particles, screen shake, and procedural Web Audio sound effects.
- Star ratings, unused-bird bonus, and best scores / unlocked levels saved in `localStorage`.
- Pause, restart, mute, camera toggle, and live camera-background toggle.

## Technology

- React 18 + TypeScript
- Vite
- HTML5 Canvas rendering
- Matter.js physics engine
- MediaPipe Tasks Vision `HandLandmarker` in `VIDEO` mode (GPU delegate with CPU fallback)
- Web Audio API for procedural sound effects

## Project structure

```text
src/
  App.tsx
  main.tsx
  styles.css
  components/       React menu, HUD, status chip, and overlays
  hand/
    HandTracker.ts MediaPipe HandLandmarker lifecycle and video inference
    gesture.ts     pinch measurement, hysteresis, and skeleton connections
  game/
    Game.ts        game loop, input state machine, webcam, score, and progression
    physics.ts     Matter.js world, materials, impacts, damage, and bird abilities
    renderer.ts    canvas drawing for world, birds, pigs, hand, and effects
    levels.ts      six level layouts
    audio.ts       procedural sound effects
    storage.ts     local progress persistence
    constants.ts   logical world and slingshot tuning
    types.ts       shared game types
```

## Tuning

- Pinch sensitivity: `PINCH_ON` and `PINCH_OFF` in `src/hand/gesture.ts`. Lower values require a tighter pinch; the two thresholds provide hysteresis to prevent flicker.
- Sling force / grab radius: `LAUNCH_K`, `MAX_PULL`, `MIN_PULL`, and `GRAB_RADIUS` in `src/game/constants.ts`.
- Material durability and impact damage: `MATERIALS`, `DMG_THRESHOLD`, and `DMG_FACTOR` in `src/game/physics.ts`.
- Level layouts and bird queues: `LEVELS` in `src/game/levels.ts`.

## Troubleshooting

- **Camera permission denied:** allow camera access in the browser's site settings, then tap the camera icon to retry. Mouse/touch mode remains available.
- **No camera found:** connect a webcam or choose Mouse or touch.
- **Hand tracking does not finish loading:** check the internet connection and make sure the browser can access `cdn.jsdelivr.net` and `storage.googleapis.com`.
- **Hand landmarks do not appear:** improve front lighting, keep the full hand in frame, and move to about an arm's length from the camera.
- **Low frame rate:** close other camera apps and heavy browser tabs. MediaPipe tries GPU inference first and falls back to CPU.

## GitHub Pages

The Vite build uses relative asset paths, so it can be hosted from a GitHub Pages project subpath. Run `npm run build` and publish the generated `dist/` directory using GitHub Pages (for example, with the official GitHub Actions Pages workflow). The deployed site must use HTTPS for webcam access.

## License

Add a license before redistributing the project. No external game art or audio asset files are required; visuals are drawn on Canvas and sounds are synthesized in the browser.

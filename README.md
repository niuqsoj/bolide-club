# Bolide Club

**Tiny cars. Big drifts.** A local couch-multiplayer, top-down arcade drift racer that runs entirely in the browser.

**Play online:** [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) · **Source:** [github.com/niuqsoj/bolide-club](https://github.com/niuqsoj/bolide-club)

- **1–2 players on one shared screen** with a follow camera that pans around four big circuits
- **Force-based arcade drift handling** at a fixed 120 Hz simulation step with interpolated rendering
- **Tiny customizable cars**: 5 bodies, 12 paints, 9 accents, 7 decals, 4 spoilers, 6 roof extras, 5 wheel styles and 7 rim colors
- **4 large diorama circuits**: Rookie Ring, Study Hall, Dusty Drawers and Midnight Mat — roughly 4,300–5,600 px per lap, several screens across
- **Couch-ready controls**: two keyboards or up to two standard-mapping gamepads (a gamepad can take either seat)
- **English & French UI with fullscreen**: browser-language default, saved language selector in Settings, every screen and catalog localized, plus a fullscreen button, Settings toggle and `F` shortcut
- **Procedural everything**: vector cars and tabletop scenes, particles and skid marks, synthesized engines, tires, impacts and a four-bar synth soundtrack
- **No backend and no binary art/audio assets**: the production build is static HTML, CSS, JS and two font families

## Project docs

| File | Purpose |
| --- | --- |
| `README.md` | This document: how to play, design, architecture and verification |
| `PROMPT.md` | A self-contained product/engineering brief for briefing an AI agent to recreate or extend Bolide Club |
| `AGENTS.md` | Repository guide for coding agents: commands, invariants, gotchas and the definition of done |

## Play it

Requires Node.js 20.19+ (or 22.12+). Built and tested on Node 24.

```bash
npm install
npm run dev
# open http://localhost:5199
```

Production build:

```bash
npm run build
npm run serve      # static preview on http://localhost:5205
```

Desktop-first: Chrome or Edge is recommended. Two drivers can share one keyboard, or either/both seats can be taken by standard-mapping gamepads. There are **two seats maximum**. Everything in the pit lane, garage, pause menu and settings is also pointer-clickable. The whole interface is available in **English and French** (`Français`), and a **fullscreen** toggle is available from the top-right tools, Settings and the `F` key.

### GitHub Pages

The game is live at **[https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/)** from **[niuqsoj/bolide-club](https://github.com/niuqsoj/bolide-club)**, with the repository's Pages source set to **GitHub Actions**. Every push to `main` (or a manual run from **Actions → Deploy to GitHub Pages → Run workflow**) executes `.github/workflows/deploy.yml`: install with `npm ci` on Node 22, run all tests, build `dist/`, upload it and deploy through the official GitHub Pages actions. Vite uses `base: './'`, so the built assets are relative and the same build works on any project site such as `https://<user>.github.io/<repo>/` without editing any config.

To deploy a fork under your own account:

1. Push this repository to GitHub (recommended repo name `bolide-club`; no README, `.gitignore` or license when creating it).
2. Open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**. Do not leave it on **Deploy from a branch**: that publishes the raw source `index.html`/`src/main.ts` instead of the built `dist/` bundle.
3. Run **Actions → Deploy to GitHub Pages → Run workflow**, or push a commit to `main`. The game publishes at `https://<your-github-username>.github.io/<repo>/`. No SPA fallback rules are needed because the build is a single static page.

## How to play

Press **START ENGINE** (or `Space` / `Enter` / gamepad `A`), join the pit lane, set up your car, ready up, then race.

### Driving controls

| Action | P1 keyboard | P2 keyboard | Gamepad (standard mapping) |
| --- | --- | --- | --- |
| Steer | `A` / `D` | `←` / `→` | Left stick or D-pad |
| Throttle | `W` | `↑` | `RT` |
| Brake / reverse | `S` | `↓` | `LT` |
| Handbrake | `Space` | `Right Shift` | `A` or `RB` |
| Reset car to track | `R` | `Right Ctrl` or `/` | `Select` / Back |
| Pause | `Esc` | `Esc` | `Start` |
| Fullscreen (any screen) | `F` | `F` | — |

`RT` accelerates; holding `LT` brakes to a stop and then reverses. `M` toggles mute outside the Settings dialog. `F` toggles fullscreen anywhere, including during a race (it does not pause the game).

### Pit lane (lobby)

| Action | P1 keyboard | P2 keyboard | Gamepad |
| --- | --- | --- | --- |
| Join an open seat | `Space` | `Right Shift` | `A` |
| Open own garage | `Space` | `Enter` | `A` |
| Toggle Ready | `Enter` | `Right Shift` | `Start` |
| Leave seat | `Backspace` | `Backspace` | `B` |

- Joining is seat-based and capped at two: the first device to join gets P1, the next gets P2. A gamepad can take either open seat; once both seats are filled, extra devices are ignored.
- The **host** is the lowest occupied seat. Keyboard keys `Q` / `E` change the track and `Z` / `X` change the lap count (1, 2, 3 or 5, default **2**). A gamepad host uses `LB` / `RB` for track and `Y` for laps. On-screen arrows, lap buttons and track pips also work with a mouse.
- Changing the track or lap count un-readies the host.
- Once everyone is ready, the **START RACE!** button pulses. The host presses `Enter` (P1) / `Right Shift` (P2) / `Start` (gamepad) again, or clicks the button, to launch the race.
- Unused join prompts disappear as devices are seated; when both seats are filled the join hint reads "BOTH SEATS FILLED".

### Garage

Each driver controls only their own car card. `EDIT CAR` (or the confirm key) opens the garage:

| Action | P1 keys | P2 keys | Gamepad |
| --- | --- | --- | --- |
| Change option | `A` / `D` | `←` / `→` | Left stick / D-pad left-right |
| Switch tab | `W` / `S` | `↑` / `↓` | Up / Down, `LB` / `RB` |
| Randomize car | `R` | `.` | `Y` |
| Save & close | `Backspace` (or `Esc`) | `Backspace` (or `Esc`) | `B` |

Tabs: Body, Paint, Accent, Decals, Spoiler, Roof, Wheels, Rim Color. The preview updates live; changes save immediately. Everything is cosmetic — all bodies share the same collision footprint and physics, and every option is available from the start.

### Pause, settings, results

- **Pause** (`Esc`, or gamepad `Start`): Resume, Restart Race, Settings, Quit to Pit Lane. Navigate with `↑` / `↓`, confirm with `A` / `Space` / `Enter` (or gamepad `A`), go back with `B` / `Esc` / `Start`.
- **Settings**: Master, Music and Engine & Effects sliders; a Language selector (`English` / `Français`); a Fullscreen toggle when the browser supports it; and a Screen Shake toggle. With keys or gamepad: `↑` / `↓` pick a row, `←` / `→` adjust a slider, switch language or toggle fullscreen/shake; `A` / `Space` / `Enter` toggles language/fullscreen/shake or closes on Done; `B` / `Esc` closes. Mouse and touch work on every control.
- **Fullscreen**: use the top-right expand button (title, lobby and results; hidden during active racing), the Settings toggle, or press `F` anywhere. The icon, aria labels and toggle reflect the real browser state, so `Esc` / `F11` exits sync too. Browsers require a user gesture, so the game never enters fullscreen automatically on load; where element fullscreen is unsupported both controls are hidden and `F` does nothing.
- **Language / Langue**: first launch follows the browser preference (French browser → French, otherwise English). Switch at any time in Settings: `<html lang>`, document title/meta, ARIA labels, tooltips, HUD cards, toasts, pause text, results, garage content, track names/blurbs and car names/blurbs update immediately, even behind an open Pause overlay. The explicit choice is saved. Canonical internal/simulation names and the `?debug` tuning panel stay English; decorative lettering painted into the desk/track art remains art.
- **Results**: Race Again, Pit Lane, Title. Choose with arrow keys / D-pad / left stick, confirm with `Enter` / `Space` / gamepad `A`, or leave to Pit Lane with `Esc` / gamepad `B`.
- Settings and saves persist in `localStorage` under `bolide-club-save-v1`: `{ configs: CarConfig[2], audio: { master, music, sfx, muted }, shake, locale }`. Missing `locale` follows the browser language; configs beyond two seats are truncated to seats 1–2. Only this save key is read; fullscreen state is never saved.

### Driving tips

- **Tap** the handbrake while turning in, then release and counter-steer. Steering is preloaded and rear grip drops, so the tail steps out; steering response also speeds up while the handbrake is held. Holding it too long rotates you further and scrubs speed.
- Without the handbrake the car is planted and grippy. Steering lock reduces with speed, so brake (or breathe off) before tight corners.
- Off the throttle the car sheds speed promptly through engine braking. On dirt, grip and drive drop and dust and dirt grooves appear.
- Learn a corner with a short tap first: about 150–250 ms of handbrake is a controlled slide; a long hold is a rotation move that kills speed.
- Stuck, spun or facing backwards? Reset puts you back on the centre line at your current track position, briefly ghosted, without gifting checkpoints.
- Finished cars turn into translucent ghosts and cruise slowly on autopilot, so they can't block racers still fighting for position. The camera shifts to the racer still on track.
- A `↺ WRONG WAY` badge appears in the HUD if you keep travelling against the track direction for about a second. Use the race minimap (bottom-right) to see both cars and the camera viewport.

## Race rules

- A staggered front-row start grid (P1 slightly ahead of P2, lateral ±19 px) just past the start line. Cars are locked during a 3-second `3… 2… 1… GO!` countdown but can rev and steer their front wheels.
- 1–2 human drivers, 1/2/3/5 selected laps, default 2. Solo runs are allowed and treated as a single-driver race.
- Eight ordered gates (every 12.5% of the lap, finish at u=0). Gates only count in order and only when crossed in the forward direction inside the track width, so cutting the infield or reversing over the line cannot count a lap.
- Live positions sort finished cars first (by finish order), then unfinished cars by completed laps + continuous progress around the circuit.
- Each HUD card shows position, current lap, best lap and a finished state. The HUD also shows the race leader's lap, elapsed time, timer, wrong-way warning and a live minimap with car dots and the camera viewport.
- Once all cars finish, a short cool-down plays out (confetti, fanfare) and the results panel shows total time and best lap for every driver.
- Results offers Race Again (same roster, cars, track and laps), Pit Lane (ready states reset) or Title.

## Tracks

| Track | Theme | Shape | Width / lap | Character |
| --- | --- | --- | --- | --- |
| **Rookie Ring** | Sunny tabletop — warm wood, notebook, mug, crayons | Flowing spline loop | 116 px / 4,491 px | Wide, forgiving sweep with a long back straight. Best place to learn the handbrake. |
| **Study Hall** | Cutting-mat study desk — pencil, ruler, sticky notes, clips | Rounded corners + deep filleted infield bay | 104 px / 5,607 px | Brake, rotate through the long hairpin bay, get back on the power early. |
| **Dusty Drawers** | Workbench — plywood, tools, paint cans, cardboard | Flowing spline loop with an S-bend | 108 px / 4,298 px | Tarmac then a loose dirt section (56–82% of the lap) with less grip and drive, more drag and flying dust. |
| **Midnight Mat** | Neon living-room carpet — glowsticks, cassette, headphones | Rounded corners + filleted bays on both sides | 96 px / 5,265 px | Sprawling technical double-bay rhythm circuit; glowing neon curbs, headlight cones and taillight glow. |

All four tracks live in a **2300×1400 world** with generous backdrop margins. Including road width, the circuit footprints span roughly 1,600–1,870 px wide and 990–1,060 px tall, so a single camera view never shows the whole lap. Each is roughly twice the footprint and lap length of the earlier compact versions while cars keep their size. Autopilot lap times run roughly 22–30 s depending on the circuit.

Track construction (`src/sim/track.ts`):

- **Spline tracks** use a closed centripetal Catmull-Rom curve resampled to equal 5 px arc-length spacing.
- **Fillet tracks** use straight edges joined by constant-radius circular arcs ("slot car" geometry), which keeps tight hairpins mathematically free of offset folds.
- Every track is forced clockwise so the right-hand normal always points infield; inner/outer walls, curbs, edge lines and checkpoints all derive from the same sample table.
- Start line = sample 0 (rotated to `startAt`); optional surface ranges are stored per sample.
- Grid slots are a staggered front row just past the line (at 60/53 px, lateral ±19 px).
- Tests enforce no self-intersecting wall polylines, bounds inside the world with backdrop margin, two grid slots on the road, eight ordered gates, at least 6 px of clearance inside the tightest corner after offsetting, large lap and footprint minimums, and the advertised dirt section.
- Each track scene is rendered as world tiles (`SCENE_TILE = 768`, 2× resolution, one track cached at a time), so bigger dioramas do not need a single giant canvas.

## Follow camera and rendering

- The camera is north-up and follows the active racers with damped pan/zoom and speed-based lookahead (up to 108 world px). It never rotates, keeping drift orientation and the minimap easy to read.
- **Solo:** centres on the player's car; the default view shows 600 world units of height, so the car reads slightly larger than before while only part of the big lap is visible.
- **Two players:** one shared camera centres on both cars and zooms out only when needed to keep both plus their lookahead and a framing margin in view. The view is clamped inside the track world and never zooms past the whole world. When one racer finishes, the camera focuses on the unfinished racer. No player is ever left off-screen.
- Lookahead is capped and zoom changes are asymmetric (zoom-out is faster than zoom-in) so the framing stays responsive without pumping. Framing is frame-rate independent, snaps for a new session, and freezes during pause, settings, the lobby and results.
- The title's two-car autopilot demo uses the same camera. The lobby shows its frozen frame.
- **Rendering:** Canvas 2D. World tiles are pre-rendered lazily at 2× and cached for the active track; visible tiles draw each frame. The vignette/night falloff is a screen-space overlay. Skid marks persist on a world-sized offscreen canvas at 1.5× resolution. Cars, headlights, particles and tags are vector-drawn each frame. `devicePixelRatio` caps at 2. There is no WebGL/WebGPU requirement.
- **HUD minimap:** a bottom-right canvas mirrors the full circuit, live car dots and the visible camera rectangle. The lobby minimap uses the same builder without markers.
- **Audio panning:** engine and impact stereo pan are computed relative to the camera view, so left/right still matches the screen when the camera pans.
- **Fixed timestep:** the app accumulates frame time and runs up to 6 simulation steps per animation frame (clamped frame delta), then renders with an interpolation alpha. Pausing freezes the step loop and camera; countdown ticks are driven by the same simulation.
- **Effects:** the shared `RaceEffects` reacts to every fixed step — rear/front wheel skid marks, tire smoke on slip, dust on dirt, sparks/smoke/camera shake on impacts, finish confetti and reset rings. Shake is applied after camera smoothing and never feeds back into the rig.

## Handling model

The simulation lives in `src/sim/physics.ts` and `src/sim/collision.ts`, runs at **120 Hz** (`FIXED_DT = 1/120`), and render interpolation happens in `src/render/renderer.ts` via `prev*` anchors.

### Car dynamics

- Rigid 2D body state: position, heading, world velocity, yaw rate, smoothed steering input and visual wheel angle.
- Force-based bicycle model with front/rear axle distances, yaw inertia, semi-implicit Euler integration and deterministic behaviour.
- Per-axle lateral tire forces shaped as `-maxGrip · sin(1.42 · atan(7.0 · slip))`; front slip is computed in the steered wheel frame, rear slip in the body frame.
- Load transfer uses smoothed longitudinal acceleration to shift lateral capacity between axles under throttle and braking.
- Longitudinal model: engine force fading toward top speed, tarmac/dirt drive multiplier, brake force, reverse gear with speed cap, engine braking when coasting, proportional rolling resistance, quadratic aerodynamic drag and extra handbrake drag.
- **Handbrake** drops rear lateral grip to 30%, adds drag, lets 72% throttle through and multiplies steering rate by 2.4 so a simultaneous steer + handbrake tap bites even with digital keys.
- Steering: speed-sensitive lock (about 0.56 rad at rest tapering toward 0.19 rad at speed) with smoothed input; keyboard steering ramps at 7/s and returns at 10/s.
- Yaw damping and stronger low-speed damping settle the car cleanly; residual motion below a small threshold settles to a stop.
- Surfaces: `asphalt` (grip 1.0, drive 1.0, drag 1.0, rough 0.12) and `dirt` (grip 0.68, drive 0.82, drag 1.65, rough 0.85).

### Collisions

- Each car is a capsule approximated by two circles (radius 10.6 px offset ±9.5 px along heading).
- **Walls**: circle vs. every inner/outer boundary segment with positional correction plus normal and friction impulses applied at the contact point, generating yaw; restitution 0.10, friction 0.32, two iterations.
- **Car vs. car**: four circle-circle tests per pair with equal-mass impulse resolution, restitution 0.24, friction 0.20 and angular impulse; two iterations.
- Finished cars, recently reset cars (0.9 s ghost) and the car doing the resetting pass through other cars rather than colliding.
- Collisions emit aggregated events (strength, contact point, normal) consumed by the effects system (sparks, smoke, camera shake) and audio mixer (throttled impacts).
- Speed cap and 120 Hz step keep maximum travel per step around 3 px, far below collision radii; tests drive chaotically for 24 s and verify the body centre never leaves the road.

### Test API and tuning lab

- Append `?debug` to the URL to add the **Tuning Lab** overlay (FPS/frame time, mode, sim phase, P1 speed/velocity/yaw, slip angles, skid amount and camera position/zoom). It includes live sliders for tire grip, engine force, handbrake grip/drag/throttle, yaw inertia, yaw damping and steering rate. Press `` ` `` to toggle it. Default shipping values are in `TUNING`.
- `window.__bolideClub` exposes a small inspection/drive API for automated verification (see `AGENTS.md`): `info()`, `state()`, `perf()`, `quickRace(...)`, `autopilot(on)`, `openGarage(slot)`, `closeGarage()`, `exitToTitle()`. `state()` includes the live `camera` from the race session plus `locale`, `fullscreen` and `fullscreenSupported`. `info().tracks[].name` stays canonical English regardless of the active locale.

## Architecture

```
.github/workflows/deploy.yml  GitHub Pages workflow: npm ci → tests → build → upload dist → deploy-pages
vite.config.ts        Dev/preview ports, Vitest config, relative base './' for portable Pages assets
index.html            Screens, HUD (including race minimap), overlays, dialogs
src/
  main.ts             Boot, font/CSS imports, boot-error surface
  app.ts              App state machine (title/lobby/race/results), DOM rendering, input routing, saves, audio orchestration, camera updates, debug panel, test API
  styles.css          Visual design system, layouts, overlays, responsive tweaks
  content/cars.ts     MAX_PLAYERS=2, two player themes, paint/accent/rim/body/decal/spoiler/roof/wheel catalogs (each item has a stable id), defaults, sanitizers
  i18n/
    en.ts, fr.ts      English source catalog + Catalog-typed French catalog (all user-facing strings)
    index.ts          Locale detection/normalisation, active locale, t(key, vars, fallback)
    dom.ts            Applies data-i18n, data-i18n-html, data-i18n-aria/title/content attributes
    content.ts        Localized car/tab/item/track/theme display names, blurbs and ordinals
  core/
    math.ts           clamp/lerp/damp/angle helpers, seeded PRNG, time/gap formatting, color helpers
    input.ts          Keyboard + standard-mapping gamepad polling, tap-safe edges, unseated join input
    audio.ts          Web Audio graph: unlock, mixer, engine/noise voices, one-shots, synth music scheduler
  sim/
    physics.ts        Car dynamics, steering, tires, handbrake, surfaces, TUNING constants
    collision.ts      Car-wall and car-car impulse resolution + collision events
    track.ts          Track definitions in 2300×1400 worlds, spline/fillet generation, walls, 8 gates, 2 grid slots, minimap helpers
    race.ts           Race session: grid lock, countdown, inputs, gates, laps, standings, reset, autopilot, results
  render/
    camera.ts         Pure follow camera: lookahead, shared framing, zoom damping, world clamping, projection/pan helpers
    carArt.ts         Procedural top-view cars (5 bodies × livery/glass/spoilers/roof extras/wheels)
    scene.ts          Tiled 2× diorama backgrounds, props, road/curbs/start line, lobby/race minimaps, showcase car renderer
    effects.ts        World-sized skid-mark canvas, particles (smoke/dust/sparks/confetti/rings), camera shake
    renderer.ts       Camera transform, scene tiles/skids/particles/cars/tags, screen-space vignette, debug overlay
tests/
  tracks.test.ts      Geometry, world margins, 2 grid slots, 8 gates, footprint/length, curvature, surfaces/props
  camera.test.ts      Follow, shared framing, zoom damping, frame-rate independence, lookahead, finished focus, aspect/world clamping, freeze, projection/pan
  physics.test.ts     Straight line, braking/reverse, cornering, handbrake suite, surfaces, determinism, chaos guard
  race.test.ts        Two-car autopilot races on all tracks, roster cap, countdown lock, cut rejection, wrong-way, reset, wall containment, car-car collision
  i18n.test.ts        Catalog parity, index.html key coverage, interpolation, locale detection, localized content, ordinals, static DOM walker
```

### Implementation notes

- **World & camera:** track geometry and camera live in world units; the renderer maps the camera's `viewH` to canvas height. Camera state is pure and Node-testable. The `App` updates it once per live frame before audio and rendering; the renderer only consumes a `CameraView`.
- **HUD:** text updates each frame from `updateHud`; the race minimap redraws from `drawRaceMiniMap` during render while the HUD is visible. Lobby previews redraw only on changes/resize.
- **Audio:** Web Audio is created lazily on the first user gesture. `master → destination` with separate music and SFX buses. Per-racer voices: three oscillators through a low-pass with fake three-gear pitch drops plus looping noise (from a shared buffer) split into band-passed tire squeal and low-passed dirt rumble, panned by camera-relative world x. One-shots cover UI, countdown, lap/finish cues and impacts. A look-ahead 108 BPM four-bar synth groove (kick/snare/hats/bass/pad/plucks) plays in menus and races, ducks while paused and switches to a results mode. Master, music, SFX and mute persist.
- **Input:** device IDs are `kb1`, `kb2`, and `pad0`…`pad3` (pads are polled up to four, but only two seats exist). A player's seat owns its device ID until they leave in the lobby; disconnecting a gamepad mid-race auto-pauses with a warning and resumes once reconnected.
- **State and saves:** a single `App` instance owns all UI state. `localStorage` key `bolide-club-save-v1` stores `{ configs: CarConfig[2], audio: { master, music, sfx, muted }, shake, locale }`; loading sanitizes indices, truncates configs beyond two seats, and falls back to the browser locale when `locale` is missing/invalid. No other save keys are imported.
- **Localization & fullscreen:** all player-facing copy goes through `src/i18n` (`t()`, `applyStaticTranslations()` for `data-i18n*` markup, and content helpers for catalog names/blurbs). Changing language calls `applyLocaleUi()`, which updates `<html lang>`, title/meta/ARIA and re-renders mounted dynamic UI (lobby, garage, HUD, pause note, results). Fullscreen uses the standard element Fullscreen API with state derived from `fullscreenchange`; the top button, Settings `role="switch"` row and `F` key all toggle it, unsupported browsers hide both controls, and an Escape arriving right after a fullscreen exit is ignored so it cannot also pause or close a modal.
- **No background services:** the game never calls `fetch`; timers are only used for UI animation, audio scheduling, and requestAnimationFrame. Tests run in Node without DOM (the i18n test imports `index.html?raw`).
- **Build & deployment:** `vite.config.ts` sets `base: './'` so `dist/` is portable to GitHub Pages project sites and custom domains; keep relative asset URLs. `.github/workflows/deploy.yml` runs on pushes to `main` and manual dispatch, testing and building before deploying `dist/` with `actions/configure-pages`, `actions/upload-pages-artifact` and `actions/deploy-pages`. The live site is [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/); GitHub Pages must stay set to **Source: GitHub Actions** so the branch-based Jekyll build does not overwrite the artifact with raw source.

## Verification

```bash
npm run test        # 68 Vitest tests across 5 files
npm run build       # tsc --noEmit && vite build
```

### Automated coverage (68 tests)

- **Tracks (24 tests)**: for each of 4 tracks — boundaries do not self-intersect, world is at least 2300×1400 with backdrop margin, footprint spans at least 1450×850, 2 grid slots sit on the road, 8 ordered gates and big-world lap length/sample count, minimum curvature radius exceeds half-width + 6 px, decorated scene with at least 12 props and dirt only on Dusty Drawers.
- **Camera (9 tests)**: solo following around the circuit, two-car framing and zoom-out, damped zoom-out/zoom-in, frame-rate independence, capped lookahead, unfinished-racer focus after a finish, world/aspect clamping on every track at 4:3/16:9/21:9, snap vs. frozen frames, world-to-screen projection and camera-relative audio pan.
- **Physics (15 tests)**: acceleration/top speed/no drift, coasting to a stop, braking to reverse and throttle out of reverse, reverse speed cap, clockwise right-hand cornering with planted slip and recovery, left/right symmetry, speed-sensitive steering lock, a four-part handbrake drift suite (real slide + skids + momentum, extra rotation vs. no handbrake, predictable recovery, straight-line handbrake brakes cleanly, simultaneous flick works), dirt vs. tarmac, deterministic repeatability, and 45 s of chaotic inputs with no NaN/runaway values.
- **Race (11 tests)**: 2-lap two-car autopilot races complete on all 4 large tracks with valid ordered results, roster/grid capped at two, countdown holds the grid but revs engines, cut lines cannot steal a lap, wrong-way warning uses velocity direction, reset returns to centre line without changing checkpoint progress or allowing spam, chaotic wall impacts stay inside barriers with wall events emitted, a rear-end car collision emits an event, exchanges momentum and separates cleanly.
- **Localization (9 tests)**: English/French catalogs have identical non-empty keys; every `data-i18n*` key in `index.html` exists in both; placeholder interpolation/fallback; browser-locale detection and normalisation; names/blurbs exist for every car item, tab, track, theme and ordinal in both locales; static DOM walker applies each `data-i18n*` attribute.

### Real-browser verification

Performed in Windows Chrome 159.0.8154.108 through the global `chrome-devtools` MCP server (Chrome WebGPU bridge) on the dev server `http://localhost:5199`, the production preview at `http://localhost:5205` and the live site at [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) — no headless substitute. The game is Canvas 2D, not WebGPU.

- **Viewports checked with screenshots:** 1446×906 window at DPR 1.25 (1448×907–908 CSS, 16:10) and 1024×768 window (1024×770 CSS, 4:3, canvas 1280×963), including the Bolide Club title/logo at both sizes with no overflow or control overlap. Earlier localization/fullscreen passes were also checked at 1444×904 CSS (canvas 1805×1130 / 1808×1133) and 1024×768 CSS.
- **Bolide Club rename + localization:** fresh origin storage on a `fr-FR` browser booted in French (`<html lang="fr">`, `Bolide Club — Course drift locale sur canapé`, `window.__bolideClub.info().title === 'Bolide Club'`; no legacy test-API global is exposed). Title screenshots at 1448×908 and 1024×770 CSS confirmed the stacked `BOLIDE` / `CLUB` logo fits inside the title column; the 1024 lobby showed the `BOLIDE CLUB` mini-logo and still cleared the three tool buttons. Settings → English updated `<html lang>`, title/meta, the API state and wrote `{ configs, audio, shake, locale }` under `bolide-club-save-v1`; reload kept English. A save written under a different localStorage key was ignored (no save migration) and the app kept its defaults and browser-language locale. Earlier localization passes verified title, lobby, garage (all 8 tabs, no option/description overflow), Settings, HUD, pause and results at both viewports, live language switching while paused (pause overlay + HUD updated behind the modal), `GO !`, `TOUR`/`T1/1`/`MEILLEUR`/`ARRIVÉE`, `1er`/`2e` results and accented Bungee capitals (`É`, `È`, `À`, `Ç`). Console stayed clean throughout.
- **Fullscreen:** verified in a fresh Windows Chrome tab. Real click on the top-right tool entered fullscreen (`document.fullscreenElement === document.documentElement`, `state().fullscreen === true`), blurred focus and swapped the icon and localized aria-label/title; `F` entered and exited; from Settings, `ArrowDown` to the fullscreen row and `Enter` toggled `aria-checked`/real state on and off. `document.exitFullscreen()` re-synced the button and `state().fullscreen`; a synthetic Escape dispatched inside the guard window after exit did **not** pause a live race, while Escape after the guard paused normally. `F` during a live race entered fullscreen without pausing. With `Document.prototype.fullscreenEnabled` forced to `false` via tab init script, both fullscreen controls were hidden, the Settings focus order skipped `fullscreen`, `F` was a no-op, and the console stayed clean. Rechecked on the final Bolide Club production build: fullscreen click → `Space` started the lobby without re-toggling fullscreen → `F` exited.
- **Title and lobby:** clean title with two-car autopilot demo and 1–2 player copy; P1 joins via `Space`; lobby at both 1444×904 and 1024×768 shows exactly two seat cards and no overflow; P2 joins via `Right Shift`; an injected third device (fake standard gamepad pressing `A`) is rejected and the hint reads "BOTH SEATS FILLED"; a fake `pad0` takes seat 2 alongside `kb1`, confirming gamepads can fill either seat. Ready → Start → race works with real `Enter`/`Right Shift` key presses.
- **Races:** inspected screenshots on Rookie Ring, Study Hall, Dusty Drawers and Midnight Mat with autopilot; skid marks appeared during a scripted P1+P2 drive/handbrake run on Rookie Ring. Tile transitions stayed clean across a full Midnight Mat lap.
- **Camera:** solo/shared framing at the grid (`viewH 600`), pans and zooms out automatically when P1 drives away and P2 stays on the grid (`viewH 718.7`, both cars visible with the minimap viewport rectangle), and fits both cars at 4:3 (`viewH 844.5`). Pause and Settings freeze sim time and camera exactly; Results leaves the camera frozen and shows two rows; Race Again snaps back to the grid. Camera unit tests cover the remaining aspect/clamping cases.
- **Garage/pause/results:** garage opens with all 8 tabs for P1; pause overlay and results overlay screenshots checked; no console errors or warnings in any tested flow.
- **Performance (French UI):** two-car autopilot race on Midnight Mat. At **1448×907 CSS / DPR 1.25 / canvas 1810×1134**, steady state after warm-up: **59.95 fps average, 16.68 ms average frame, 16.9 ms p95**; the first 6.5 s sample, which includes initial scene-tile generation, averaged 55.93 fps / 17.88 ms. At **1024×770 CSS / DPR 1.25 / canvas 1280×963**, after a 3 s warm-up: **59.93 fps average, 16.69 ms average frame, 16.8 ms p95**. Earlier builds measured 59.98 fps / 16.67 ms / 16.8 ms p95 at 1446×906 on Midnight Mat and 59.95 fps at 1024×768 on Rookie Ring. Vsync-capped 60 Hz with the 120 Hz sim; these figures are from the real Windows Chrome window, not headless.
- **Production build (Bolide Club):** `npm run build`, served `dist/` on `http://localhost:5205/` and loaded a fresh origin. It booted in French (`Bolide Club — Course drift locale sur canapé`, `state().locale === 'fr'`, `fullscreenSupported: true`); Settings → English updated `<html lang>`, title and the new save (keys `configs, audio, shake, locale`); reload kept English (`Bolide Club — Local Couch Drift Racing`, `START ENGINE`). A two-car Dusty Drawers race ran at 1024×770 CSS / DPR 1.25 / canvas 1280×963 (59.98 fps avg, 16.67 ms avg, 16.8 ms p95, HUD `DUSTY DRAWERS · WORKSHOP`), console clean. The preview process was stopped after verification; earlier production checks on Dusty Drawers measured 59.93–59.95 fps with 16.8–16.9 ms p95.
- **GitHub Pages subpath build (Bolide Club):** copied `dist/` into a temporary `/bolide-club/` directory, served it with `python3 -m http.server 5207` and loaded `http://localhost:5207/bolide-club/` in Windows Chrome 159. All 5 built resources resolved under `/bolide-club/assets/` (JS, CSS and three font files), the page booted in French with `info().title === 'Bolide Club'`, no old test API existed, and a two-car Rookie Ring race ran at 59.90 fps avg / 16.69 ms avg / 16.9 ms p95 (1024×770 CSS, canvas 1280×963) with no console errors or warnings. The GitHub Actions workflow builds and deploys this same `dist/` artifact.
- **Live GitHub Pages site:** loaded `https://niuqsoj.github.io/bolide-club/` in Windows Chrome 159 after the `Deploy to GitHub Pages` workflow succeeded. The page served the built bundle (`./assets/index-DJrhCK6i.js`, `./assets/index-Dnx-hW1I.css`), all five JS/CSS/font resources returned HTTP 200 under `/bolide-club/assets/`, and the game booted in French with `window.__bolideClub.info().title === 'Bolide Club'`, `fullscreenSupported: true`, a clean console and the title screenshot checked. GitHub Pages **Source** is set to **GitHub Actions**; a manual workflow dispatch is required after switching from **Deploy from a branch**, which otherwise overwrites the deployment with the unbuilt source tree.
- **Not verified by hardware/ear:** no physical gamepads were attached (only fake standard-mapping pads via `navigator.getGamepads`), and the synthesized mix was not auditioned by ear. Camera feel (zoom speed, lookahead, extreme separation zoom-out) and the track layouts were validated by tests, autopilot and scripted driving, not by a human playtest. Real Chrome-level `Esc`/`F11` fullscreen exit was not generated by CDP synthetic keys; exit-state sync was verified with `document.exitFullscreen()` and the Escape guard by a synthetic keydown.

## Known scope / not included

- No online play, split-screen, local AI championship opponents, weapons/items, car damage, pit stops or performance upgrades. Autopilot drives the title-screen demo, finished-car cool-down and tests only.
- One shared camera for two drivers; extreme separation zooms out a long way (both cars stay visible, but they get small). A human playtest should decide whether the framing constants in `src/render/camera.ts` need tuning.
- No touch driving controls; phones/tablets are not a target. Desktop menus, lobby and garage are pointer-friendly.
- Gamepads must use the browser's standard mapping; exotic/legacy controllers may need browser remapping.
- Local saves are per browser profile and origin (dev port 5199 and preview port 5205 use different storage).
- Languages are English and French only. The `?debug` tuning panel and decorative in-world prop lettering stay in English; there is no right-to-left or runtime third-language support.
- Fullscreen uses the standard element API: it cannot be entered automatically on page load (browser gesture requirement) and is not a saved preference. Browsers without element fullscreen (notably iPhone Safari) hide the controls; browser-level `F11`/window-manager behaviour is outside the game's control.
- Driving feel is intentionally arcade: quick acceleration, strong brakes, speed-sensitive lock, planted default grip, tap-to-drift handbrake. It is tuned by measurable tests and feel reports, not a hard simulation.
- Physical gamepad ergonomics and the audio mix have not been verified on real hardware/by ear in this environment.

## Credits

Designed and built as a self-contained local browser game. Fonts: **Bungee** and **Outfit** via `@fontsource` (SIL Open Font License). All art, sound, track designs and code are procedural and original.

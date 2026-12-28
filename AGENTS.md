# AGENTS.md — Bolide Club repository guide

Read this before changing code. It is the working agreement for coding agents in this repo.

- Product, controls, design and verification background: `README.md`
- Full product/engineering brief (useful for larger features or recreating the game): `PROMPT.md`
- Keep all three documents in sync when behavior, controls, counts or verification claims change.

## Quick facts

- **Game:** Bolide Club — local 1–2 human player couch arcade drift racer with 0–4 AI opponents (six cars max, four AI by default), top-down, single shared screen with a shared follow camera over 2300×1400 worlds. Editable player names, AI pace presets (Chill/Club/Pro), bilingual **English / Français** UI, plus a fullscreen toggle.
- **Repo / live site:** [github.com/niuqsoj/bolide-club](https://github.com/niuqsoj/bolide-club) (`origin`, branch `main`) · [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/)
- **Stack:** Vite 8 + TypeScript (strict) + Canvas 2D + DOM/CSS + Web Audio + `localStorage`; Vitest tests.
- **Runtime dependencies:** only `@fontsource/bungee` and `@fontsource-variable/outfit`; everything else is local code.
- **Dev URL:** `http://localhost:5199` · **Production preview:** `http://localhost:5205`
- **Deployment:** static GitHub Pages build via `.github/workflows/deploy.yml` (`base: './'` in `vite.config.ts`; Pages **Source** is configured to **GitHub Actions**)
- **Storage key:** `bolide-club-save-v1` in `localStorage` (`{ configs: CarConfig[2], names: [string, string], audio, shake, locale }`; names sanitize to `P1`/`P2` fallbacks, missing `locale` follows the browser language; configs beyond two seats truncate to seats 1–2; other save keys are ignored; AI count/pace are ephemeral lobby settings, not saved)
- **Tests:** 82 Vitest tests in 6 files (update README's count whenever this changes)
- **No backend, no network requests, no binary art/audio assets.** Fonts are bundled via Fontsource.

## Commands

```bash
npm install
npm run dev          # Vite dev server, 127.0.0.1:5199, strict port
npm test             # vitest run (82 tests)
npm run test:watch   # vitest watch
npm run build        # tsc --noEmit && vite build -> dist/
npm run serve        # vite preview of dist on 0.0.0.0:5205, strict port
```

- Ports are strict. Do not start the dev server if 5199 is already served by another project; this Vite config refuses the port, but helper scripts must still verify the page by title + `window.__bolideClub.info()`.
- `npm run preview` also targets 5199 and is unused; use `npm run serve` for production preview.
- Stop only the Vite processes you started (match `/home/deimos411/workspace/racecar/node_modules/.bin/vite` or the port owner). Other workspaces may run their own Vite on different ports.
- `dist/` is build output and is gitignored; never hand-edit it.
- GitHub Pages: live at [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) from [niuqsoj/bolide-club](https://github.com/niuqsoj/bolide-club) (`origin`, branch `main`). `.github/workflows/deploy.yml` runs on pushes to `main` and manual dispatch on Node 22 (`npm ci` → `npm test` → `npm run build` → upload `./dist` → `actions/deploy-pages`). Repository **Settings → Pages → Build and deployment → Source** is set to **GitHub Actions** — keep it there. If set to **Deploy from a branch**, the `pages-build-deployment` workflow builds raw source with Jekyll, serves `/src/main.ts` instead of `./assets/...`, and overwrites the Actions artifact; switch Source back to GitHub Actions and run the workflow again. `vite.config.ts` sets `base: './'` so `dist/` works at a root domain, a Pages project subpath (`/<repo>/`) and a custom domain; keep asset URLs relative. To test a Pages-style subpath locally, copy `dist/` to `/tmp/opencode/pages-site/<repo>/`, serve that parent with `python3 -m http.server`, and open `http://localhost:<port>/<repo>/` (check all `/assets/` requests, rendered fonts, test API and console). Do not commit `dist/`.

## Map of the code

| Path | Responsibility |
| --- | --- |
| `.github/workflows/deploy.yml` | GitHub Pages workflow: install, test, build, upload `./dist`, deploy with official Pages actions; push `main` or manual dispatch |
| `docs/screenshots/` | Optimized WebP screenshots (1440 px wide) embedded in `README.md`; recapture from the current dev build when UI changes |
| `vite.config.ts` | Dev/preview ports, Vitest config, relative `base: './'` for portable static/Pages builds |
| `index.html` | All screens and overlays with `data-i18n*` hooks: title, lobby, HUD, countdown/toast, results, pause, garage, settings, debug panel |
| `src/main.ts` | Imports fonts/CSS, boots `App`, surfaces boot errors, declares `window.__bolideClub` type |
| `src/app.ts` | `App` state machine (`title/lobby/race/results`), DOM refs/rendering, input routing, loop/accumulator, saves, audio orchestration, locale switching, fullscreen controller, debug panel, test API |
| `src/styles.css` | Design tokens, screens/overlays, HUD, garage/settings, responsive rules |
| `src/i18n/en.ts`, `src/i18n/fr.ts` | English source catalog + French catalog (`Catalog` type-checked against English); every user-facing string lives here |
| `src/i18n/index.ts` | `Locale` (`en`/`fr`), browser-locale detection, normalisation, active locale, `t(key, vars, fallback)` |
| `src/i18n/dom.ts` | Applies `data-i18n`, `data-i18n-html`, `data-i18n-aria`, `data-i18n-title`, `data-i18n-content` attributes |
| `src/i18n/content.ts` | Display helpers: localized car/track/theme/tab/item labels, blurbs, `carDisplayName`, `displayOrdinal` |
| `src/content/cars.ts` | `MAX_PLAYERS = 2`, `MAX_AI = 4`, `MAX_RACERS = 6`, two `PLAYERS` + four `AI_DRIVERS`/`RACER_THEMES`/`racerTheme`, paints, accents, rims, bodies, decals, spoilers, roofs, wheels (stable `id`s), `DEFAULT_CONFIGS` (2), `DEFAULT_NAMES`, config/name sanitizers, `GARAGE_TABS` |
| `src/core/math.ts` | clamps, lerp/damp/angles, PRNG (`mulberry32`), time/gap formatting, color helpers, `escapeHtml` |
| `src/core/input.ts` | Keyboard + standard-mapping gamepad polling, deadzone/curve, action edge detection, tap-safe presses, unseated join input |
| `src/core/audio.ts` | Lazy AudioContext unlock, buses/settings, engine/squeal/dirt voices, one-shots, music scheduler |
| `src/sim/physics.ts` | `TUNING`, car body state, `stepCar`, steering, tires, handbrake, surfaces, telemetry, skid values |
| `src/sim/collision.ts` | Two-circle car wall/car impulse resolution + `CollisionEvent` list |
| `src/sim/track.ts` | `TrackDef`s, spline (`points`) and fillet (`corners`) generation, walls, checkpoints, grid, `nearest()`/sampling, self-intersection test helper |
| `src/sim/race.ts` | `RaceSession`: countdown lock, inputs, AI opponents (pace/avoidance/recovery + `AI_PACE`), collisions, gates, laps, standings, wrong-way, reset, finish delay, results |
| `src/render/carArt.ts` | Procedural top-view car renderer for all bodies/parts; `GEOM` per body; decals, glass, spoilers, roof extras, wheels |
| `src/render/camera.ts` | Pure follow camera: lookahead, shared human-racer framing (AI ignored unless no humans), damped pan/zoom, world clamping, projection and camera-relative pan helpers (`FollowCamera`, `raceCameraPoints`, `computeCameraGoal`) |
| `src/render/scene.ts` | Tiled 2× diorama painter (SCENE_TILE=768; backgrounds + props + road/curbs/start/grid), cached tiles drawn by camera view, lobby/race minimap with dots + camera rect, showcase preview |
| `src/render/effects.ts` | `RaceEffects`: world-sized (1.5×) skid canvas resized per session, particles, camera shake; reacts to `session` + `lastEvents` |
| `src/render/renderer.ts` | Camera transform, visible scene tiles, interpolated world/car rendering, headlights, counter-scaled name tags (dynamic width), screen-space vignette, debug overlay drawing |
| `tests/tracks.test.ts` | World margins, footprint, 6 grid slots, 8 gates, curvature, surfaces, props per track |
| `tests/camera.test.ts` | Solo follow, shared framing, zoom damping, frame-rate independence, lookahead, finished focus, human-only vs AI-demo framing, aspect/world clamping, freeze/snap, projection/pan |
| `tests/physics.test.ts` | Straight line, braking/reverse, cornering, handbrake suite, surfaces, determinism, chaos guard |
| `tests/race.test.ts` | Two-car demo races all tracks, six-car human+AI races all tracks, AI pace/driving/collision, roster caps, countdown lock, cut rejection, wrong-way, reset, wall containment, car-car collision |
| `tests/i18n.test.ts` | Catalog key parity/empties, every `data-i18n*` key in `index.html`, interpolation, locale detection/normalisation, car/track/theme coverage, ordinals, static DOM walker |
| `tests/content.test.ts` | Player-name sanitization/cap/fallback, HTML escaping, AI roster/livery validation, unique racer themes |

## Invariants and gotchas

### Simulation (`src/sim/*`)

- **No DOM/canvas/audio/localStorage imports.** Tests import these modules directly in Node. Keep simulation deterministic for identical inputs.
- Fixed step is `FIXED_DT = 1/120`. At step start `stepCar` calls `savePrevious(car)` for render interpolation (`prevX/prevY/prevAngle/prevWheelAngle`). Do not move that or draw without interpolating.
- App loop clamps frame dt to 0.05 s and runs max 6 fixed steps per frame. Pause/settings/modal state must skip stepping; resume should set `acc = 0` or otherwise avoid catch-up bursts.
- `RaceSession.fixedStep` ordering matters: step cars → walls → car-car → gates/laps → standings. `checkGates` only checks `racer.nextCp`; the finish gate is index 0 and intermediate gates are 1…`checkpoints.length-1` (currently 8 gates total, every 12.5%). Cycle `nextCp` with `track.checkpoints.length`, never a hardcoded 4. `nextCp` must always advance in order.
- After `fixedStep`, `session.lastEvents` holds that step's collision events. Call `renderer.effects.step(session, session.lastEvents)` once per fixed step (countdown included) so skidmarks/particles/shake are step-accurate. `RaceEffects` auto-resets when the session object changes and resizes its skid layer to the session's world; don't reuse a session object for a new race.
- Countdown cars are stepped with `locked = true`: speed zero, steering/engineLoad still update for visuals/revving. Race `time` stays 0 during countdown. `goFlash` counts down during racing and drives GO! visibility.
- Finished cars become `autopilot = true` and ghost through other cars; reset cars get `ghostTimer = 0.9` and also ghost. Wall collisions still apply. `finishDelay = 1.5` runs after the last finisher (including AI) before `phase = 'done'`.
- AI racers are `isAI: true` with `name`, `aiLevel`, `aiCorner`, `autopilotSpeed`, `laneOffset`; use `AI_PACE` (`chill`/`club`/`pro`), lane weave + look-ahead avoidance in `autopilotInput`, and reverse + failsafe centre-line reset preserving `nextCp` in `updateAiRecovery`. Finished AI ghost-cruise at 120 px/s. Wrong-way warnings/fanfares/toasts are human-only; AI engines mix at 0.52×.
- Wrong-way detection uses velocity along the track tangent (`vx·tx + vy·ty`), not heading, and HUD shows after `wrongWayTime > 0.85`. Don't revert to heading-only.
- `TUNING` is exported mutable for `?debug` sliders. Tests assume defaults; don't mutate `TUNING` in new tests without restoring it. Changes to handling must be reflected in physics tests and feel notes.
- The collision footprint is two circles (`CAR_CIRCLE_OFFSET = 9.5`, `CAR_CIRCLE_RADIUS = 10.6`). If you change these, re-run race collision tests and chaotic containment tests.
- `RaceSession.resetRacer` rate-limits resets to 0.35 s and keeps `nextCp`; never turn reset into a way to skip checkpoints.

### Tracks (`src/sim/track.ts`)

- Loops are normalized clockwise so right-hand normal is infield. Every visual/collision element derives from `samples`, `inner`, `outer`.
- `TrackDef.points` = closed centripetal Catmull-Rom control points (flowing tracks). `TrackDef.corners` = polygon vertices with fillet radii (straight edges + circular arcs, used by Study Hall and Midnight Mat).
- **Curvature rule:** every track must satisfy `min curvature radius > halfWidth + 6 px`. Arc-based corners must use radii comfortably above half-width; spline bays tend to fold into cusps if you make inward dents too tight. `tests/tracks.test.ts` enforces this. Do not relax it — reshape the track or use `corners` instead.
- The visual scene (rim, curbs, edge lines) and collision walls share the same offset boundary. A folded inner boundary is both ugly and physically broken.
- Grid slots are a staggered 2-wide, 3-row grid just after the start line (6 slots: 110/104, 62/56, 14/8 px, lateral ±19; all ahead of the line, same-lane spacing 48 px). Keep start/finish `startAt` on a straight long enough for the grid.
- Each `TrackDef` declares `world: { width, height }` (currently 2300×1400). Track boundaries must leave backdrop margin inside their own world (`minX > 120`, `maxX < world.width - 120`, `minY > 80`, `maxY < world.height - 120`), span at least 1450×850, and keep laps 4,000–6,400 px. World bounds are enforced by tests and used by the camera clamp, scene tiles and skid layer. Do not reintroduce fixed 1280×720 assumptions in rendering.
- Dirt sections are per-sample ranges in `TrackDef.surfaces`; only Dusty Drawers has one (0.56–0.82). `SURFACES` in `track.ts` drives both physics and FX/audio.
- After changing a track outline, re-check prop placement visually. Props are drawn under the road, only decorative. Re-run the autopilot race test to ensure AI can still lap.
- Minimap (lobby and race HUD) is generated from the same `Track`; no manual minimap data. The race HUD minimap adds racer dots and the camera viewport rectangle via `drawTrackMiniMap(canvas, track, { racers, camera })`.

### Camera and rendering (`src/render/camera.ts`, `renderer.ts`, `scene.ts`)

- `FollowCamera` is pure math (no DOM) with unit tests in `tests/camera.test.ts`. `App.updateCamera()` advances it once per live frame before audio/render; it snaps for a new session and passes `dt=0` (or is skipped) for lobby, pause, settings and results so the view freezes. Renderer functions only consume `CameraView`.
- Default view height is 600 world units (`BASE_VIEW_HEIGHT`); lookahead is capped at 108 px; frame padding is 80×64. `raceCameraPoints` frames **human racers only** when any exist (AI opponents are tracked on the minimap); AI-only sessions (title demo) frame every car. Human unfinished racers are framed together — the view zooms out only when needed and never leaves the world, so no human driver is ever off-screen. Once a human finishes the camera focuses unfinished humans; if all finish it frames the humans. Do not add split-screen/rotation or drop a human from view.
- Camera aspect/canvas maths uses `height / viewH`; screen shake is applied after smoothing in the renderer and must not feed back into the rig. Tags counter-scale with `clamp(viewH / BASE_VIEW_HEIGHT, 1, 2.6)`.
- Scenes are tiled at 768 world px and 2× resolution, cached lazily for one active track. Backgrounds/road texture take world width/height; vignette/night falloff must stay a screen-space overlay. Skid layer is `world × 1.5`.
- Audio engine and impact pan must stay camera-relative (`cameraPanX(view, worldX)`), never world-x/640.
- Minimap, race dots, engine pan, impact pan and the GO! ring all derive from track/world data (grid slots for the ring); avoid new hardcoded 640/1280 constants.

### Cars, garage, saves

- **Two human seats max, four AI opponents.** `MAX_PLAYERS = 2`, `MAX_AI = 4`, `MAX_RACERS = 6` in `src/content/cars.ts`; `PLAYERS`, `DEFAULT_CONFIGS`, `App.players`, lobby cards, save data and human key hints use two seats. Any device (`kb1`, `kb2`, `pad*`) can fill an open seat; a third device must be rejected. AI racers use slots 2–5 via `AI_DRIVERS`/`RACER_THEMES`/`racerTheme(slot)` — never index `PLAYERS[r.slot]` for arbitrary racers. Do not add P3/P4 human seats without changing the product cap everywhere.
- **Player names:** `names` is a per-seat `[string, string]` array (`DEFAULT_NAMES` = P1/P2), edited inline on lobby cards (`#lobby-players` `.pc-name-input`) and saved in `bolide-club-save-v1`. Sanitize with `sanitizePlayerName` (trim/collapse whitespace, strip control chars, cap `MAX_NAME_LENGTH = 12` code points, fallback when empty) on load and commit; **always escape user names with `escapeHtml`** before HTML interpolation (toasts use `textContent`). Inputs are ignored by `InputManager`, and Enter/Escape keydown handlers `stopPropagation`; do not re-render the lobby from a name input's blur handler or button clicks will be lost.
- Every config field is a clamped index into its catalog array. Sanitize loaded saves with `sanitizeConfig`. All defaults live in `DEFAULT_CONFIGS` (two). Configs beyond two seats truncate to seats 1–2.
- Cosmetics never alter physics/collision. If a new body's visual silhouette is much longer/wider than the collision envelope, adjust art, not physics.
- Adding a car part: add to the catalog in `src/content/cars.ts` (name, optional blurb/color), implement rendering in `src/render/carArt.ts`, verify size limits and contrast, then check the garage grid and preview. `GARAGE_TABS` defines tabs/fields.
- `CarConfig` fields: `body, paint, accent, decal, spoiler, roof, wheels, rim`.
- Save on every garage change/close, name commit, settings slider change, toggle and mute. Keep all storage calls wrapped in try/catch. AI count/pace are intentionally not persisted (reset when returning to Title).
- Canvas text for body font must use `'Outfit Variable'` (CSS family name); the display font is `Bungee`. The shorthand `'Outfit'` is NOT loaded as a Canvas font.
- Car art coordinate system is local: +X forward, +Y right, origin at car centre. `drawCar` draws at whatever scale/rotation the caller sets; passes should stay crisp at ~3.25× (garage) and ~1–1.5× (world).

### Localization + fullscreen

- **No hardcoded user-facing strings.** Add keys to both `src/i18n/en.ts` and `src/i18n/fr.ts`; French is typed as `Catalog`, so parity is enforced by `tsc`. Static markup uses `data-i18n` (text), `data-i18n-html` (trusted local markup with `<kbd>`), `data-i18n-aria`, `data-i18n-title`, `data-i18n-content`. Dynamic rendering uses `t(key, vars)` or the helpers in `src/i18n/content.ts`. `tests/i18n.test.ts` checks parity and every data attribute key in `index.html`.
- **Keep simulation/internal data canonical English:** `src/sim/*`, `info().tracks[].name`, checkpoint labels, config indices and save keys do not change with locale. Car catalog entries carry stable `id`s; tracks/themes/parts are localized at display time. Debug panel text and decorative in-world prop lettering are not localized.
- `applyLocaleUi()` is the single re-translation path: sets `<html lang>`, applies static attributes, updates tool/segment/toggle state, and re-renders the mounted screen (lobby, garage, HUD cards, pause note, results). Call it after any locale change. When adding a new dynamic string, make sure live switching updates it, not just initial boot.
- Locale bootstrap: saved `locale` (`en`/`fr`) wins; missing/invalid falls back to `detectLocale()` (first supported language in `navigator.languages`, English default). Persist only via `persist()`; never bump the save key for locale. No migration from other save keys.
- French copy is longer: keep the top-right tools clearance (`padding-right` on `.title-topline` and `.lobby-head`), segmented language row, and settings panel scrolling intact. Check screenshots at 1446×906 and 1024×768 after UI copy changes; Bungee must render accented capitals (`É`, `È`, `À`, `Ç`).
- **Fullscreen** is a toggle, not a saved preference: top-right `#btn-fullscreen` (hidden in race via `.top-tools`), Settings `#set-fullscreen` (hidden/skipped in keyboard order when unsupported), and direct `window` keydown for `F` (ignores modifiers/repeat/text inputs; `rAF` polling is not used for F). `toggleFullscreen()` must only run synchronously inside a real click/keypress so the browser grants user activation.
- Fullscreen UI is derived from the real state (`document.fullscreenElement === document.documentElement`) via `fullscreenchange`; update icon, aria-label/title, `aria-checked`. Never fake or persist "on". If unsupported (`document.fullscreenEnabled !== true` or missing methods), hide both controls, keep `fullscreenSupported: false`, and make `F` a no-op.
- `escapeExitedFullscreen()` guards for ~350 ms after a fullscreen exit so a browser `Esc` that forwards to the page cannot also pause/resume/close a modal. All Escape handlers (race, pause, settings, garage, results) use it. Don't remove it when refactoring menus.

### Input (very easy to break)

- Device IDs: `kb1`, `kb2`, `pad0`–`pad3`. A seat owns one device ID from lobby join until it leaves. Gamepad seat order is discoverable through `navigator.getGamepads()` each poll.
- Action edges must be derived from per-frame poll snapshots (`dev.pressed.*`). `InputManager` also registers a **tap** that went down and up between frames via `keysJustDown`; keep this for UI actions.
- `clearPressedEdges()` is required on transitions that shouldn't leak the initiating press: entering lobby, opening garage, starting a race, pausing, resuming, opening/closing settings, leaving results, etc. `App` calls it in those transitions; preserve it.
- Key conflicts (intentional, documented in README):
  - Title/lobby: P1 `Space` = confirm/open garage, P1 `Enter` = Start/Ready. P2 `Enter` = confirm/open garage, P2 `Right Shift` = Start/Ready/join. Because `Enter` belongs to P1's ready action, **P2 joins the lobby with Right Shift** (prompt text says so). Do not "fix" this by reassigning Enter without updating all docs, hints and tests.
  - Garage randomize is the **alt** action (`R` P1, `.` P2, `Y` pad), not confirm. Confirm in garage does nothing. Tab switching uses `W/S`, arrows, pad up/down, or LB/RB; hold-to-repeat applies to left/right options.
  - Host track/laps/AI: global keyboard `Q`/`E` track, `Z`/`X` laps, `C`/`V` AI count (0–4), `R` AI pace; gamepad host `LB`/`RB` track, `Y` laps, D-pad left/right AI count, up/down AI pace. Changing track, laps, AI count or pace un-readies the host. AI pace chip `#ai-level` is hidden when AI count is 0.
  - Global `F` toggles fullscreen (direct keydown listener, any mode including racing, no modifier). It does not overlap driving/menu bindings; update README/PROMPT and the Settings hint if it ever moves.
- Pause during race: `Escape` or any gamepad racer's `Start`. Resume from pause via `Escape`, host-ish device `Start`, or `Back`; arrow/stick up/down moves focus, confirm activates. Pause `R`/gamepad `Select` is reset during racing, not in menus. Middle action opens Settings.
- Results: left/right/up/down moves focus, confirm/start activates, back/`Esc` returns to pit lane.
- Settings: there is **no fixed index list**. `settingControls()` returns visible `[data-setting]` elements in DOM order: `master, music, sfx, language, fullscreen, shake, done` (fullscreen omitted when unsupported). Up/down moves focus; left/right adjusts sliders, cycles language, toggles fullscreen/shake; confirm activates language/fullscreen/shake or closes on Done (confirm on sliders just plays the move sound); back/`Esc` closes. `settingsFullscreen` is a `role="switch"` button; `set-shake` stays a hidden-checkbox label. `settingsOpen` freezes simulation at the top of `update()`. If you add a settings row, give it a unique `data-setting`, handle it in `adjustSetting()`, and update both catalogs.
- Language buttons (`.seg-btn`) call `changeLocale()` / `blur()` on click; keyboard/gamepad cycles the same two locales. Switching while paused must update the pause overlay and HUD behind the modal immediately.
- Lobby differences: a joined `pad*` that disappears is removed from the lobby. A `pad*` disconnect during a race auto-pauses with the localized note key `pause.gamepadDisconnected`; `pauseNote` stores a translation key (not rendered text) so live language switches re-translate it. Reconnect then resume.
- If you add a gamepad shortcut, update `README.md` and `PROMPT.md` tables and both the pause cheat-sheet HTML and any on-screen hints.

### App flow and UI (`src/app.ts`, `index.html`, `styles.css`)

- `mode` is `title | lobby | race | results`. Overlays/settings/garage stack independently: `paused` (race), `garage` (lobby modal), `settingsOpen` (top-most), results overlay.
- `updateCamera(dt)` runs after the mode update and before audio/render. A new session (`race`/`attract`) snaps; live title and active race frames follow; lobby/pause/settings/results freeze. On resize, `onResize` calls `updateCamera(0)` so aspect/clamping update without movement. Race HUD minimap redraws in `renderFrame` only while `mode === 'race'`; title/lobby passes `camera.view(attract)` to `renderAttract`.
- `applyModeUi()` toggles `#app[data-mode]`, `#screen-title`, `#screen-lobby`, `#hud`. Top tools (mute/fullscreen/settings) hide via CSS under `data-mode='race'`; overlays sit above them (z-index 100). `refreshRaceLabels()` rebuilds localized track header + HUD cards + values and is called on start and live locale switches.
- Screen construction order matters: make the target screen visible **before** drawing canvases (`renderLobby`, `renderGarage`, `drawCarShowcase`, `drawTrackMiniMap`) so `clientWidth/Height` are non-zero. On resize, re-render lobby previews/minimap or open garage.
- Title runs a six-car AI `attract` RaceSession on Rookie Ring (2 laps, no countdown: two cover cars + all four AI drivers, all `isAI`) in the update loop and resets after completion + 2.2 s. Lobby renders the same attract frame frozen behind its backdrop; only title steps it.
- `startRace()` clears overlays, rebuilds HUD cards, resets renderer effects, sets audio to race, shows countdown 3 immediately, and clears pressed edges. If restarting from pause, `audio.setPaused(false)` and unpause state are handled there.
- Do not render HUD/settings/garage canvases every frame unnecessarily; previews redraw only on changes. HUD text updates each frame from `updateHud` and is cheap.
- Avoid calling `requestAnimationFrame` anywhere except `App.frame`. All UI/audio timing flows through the single loop or CSS/WAAPI animations.
- Modal buttons clicked by mouse are blurred/edge-cleared when needed. `closeSettings`/`closeGarage` explicitly blur focused descendants so hidden range inputs do not swallow keyboard events.
- CSS uses Bungee via `--font-display` and Outfit Variable via `--font-body`. Preserve `:focus-visible` outlines and `.is-focused` states for pad/keyboard menus.
- Keep `.hidden { display: none !important; }` unless auditing every reference.

### Audio (`src/core/audio.ts`)

- **Never construct AudioContext at module load or before a user gesture.** `App` calls `ensureAudio()` from captured pointerdown/keydown listeners and UI actions. Autoplay policies require this.
- `unlock()` sets `unlocked = true` synchronously before awaiting `resume()` to avoid double-context races. Saved settings are applied once the context exists.
- Master gain is zero when muted. `musicGain` scales by music setting; `musicDuck` handles mode/pause ducking; `sfxGain` scales one-shots and engines. Don't bypass buses.
- Engine voices are keyed by `racer.id` (up to six active racers); AI voices are mixed at 0.52× (`EngineUpdate.isAI`). They fade to zero when absent or inactive. `App.updateEnginesAudio()` sends an empty list outside an active race, while paused, or while settings is open. Engine pan uses `cameraPanX(this.camera.view(this.race), r.x)`; update order is `updateCamera` → `updateEnginesAudio`.
- When editing sounds or music, test in Chrome with console open; verify no exceptions. Report honestly that audio was not auditioned by ear unless a human actually listened.
- Keep engine/sfx levels moderate so a six-car pack plus squeal does not clip; one-shot impact calls are throttled (~70 ms) in `handleRaceStep` and pan from the camera view.

### Debug panel and test API

- `?debug` adds the tuning panel (`#debug-panel` with `#dbg-stats` and `input[data-tune]` sliders) to the DOM. Without `?debug`, Backquote does nothing and the panel stays hidden. Update sliders when adding live-tunable `TUNING` keys (optional).
- `window.__bolideClub` is installed in `App.installTestApi()`; keep it stable, it is the browser verification contract:
  - `info()` → `{title, version, mode, tracks:[{id,name,length,n}]}`
  - `state()` → full app snapshot: `mode, camera, paused, settingsOpen, locale, fullscreen, fullscreenSupported, garage, names, players` (2, incl. `name`), `hostSlot, trackIndex, laps, aiCount, aiLevel, audio, audioCtx, audioUnlocked, shake, race` (race includes phase, countdown, time, laps, track, racers with `slot/deviceId/name/isAI/aiLevel` + position/lap/lapTimes/bestLap/nextCp/finished/speed/yaw/slip/etc.). `camera` is `{x,y,viewH,viewW}` for the active race session (still populated when the race is frozen in `results`), otherwise `null`. `locale` is `'en' | 'fr'`; `fullscreen` is derived from `document.fullscreenElement`; `info().tracks[].name` stays canonical English.
  - `perf()` → `{fps, frameMs, p95FrameMs, samples, dpr, canvas:[w,h], simTick}`
  - `quickRace({track?, laps?, slots?, skipCountdown?, ai?, aiLevel?, names?})` → resets players from saved per-seat configs, seats each valid slot 0–1 (devices `kb1`, `kb2`), applies optional in-memory `names` and `ai` (0–4, default 4) / `aiLevel` (`chill|club|pro`, default `club`), starts race, returns state. Slots outside 0–1 are ignored. Use `autopilot(true)` to finish races for screenshots/results tests.
  - `autopilot(on=true)` → sets every racer to autopilot for the current race.
  - `openGarage(slot=0)`, `closeGarage()`, `exitToTitle()`.
- The API must remain harmless in normal play. Don't add shortcuts here that bypass simulation results unless clearly named as test utilities (autopilot already exists).

## Commands for tuning and testing

- Physics feel: `npx vitest run tests/physics.test.ts --reporter=verbose`; use temporary scratch tests under `tests/` (delete before finishing) or the `?debug` tuning panel.
- Full autopilot/race validation: `npx vitest run tests/race.test.ts`. Any track geometry change can cause AI stuck; AI has reverse-out recovery plus a 2.2 s centre-line failsafe reset, but a track that frequently triggers it should be smoothed. The 6-car full-race tests use a 15 s test timeout because Node simulates ~5 s per track.
- Track curvature check: `tests/tracks.test.ts` fails if the tightest sample radius ≤ half-width + 6. If you add a track, also screenshot it in a race (inspect inner edges for folds, tile seams, prop overlap and camera framing) before trusting the test.
- Camera checks: `npx vitest run tests/camera.test.ts`. Rendering changes that touch view maths, lookahead, tags, scene tiles, skid scale or audio pan must keep these green and be re-checked in real Chrome at 4:3 and 16:9.
- Localization checks: `npx vitest run tests/i18n.test.ts`. Run after adding or changing any user-facing copy, catalog item, or `data-i18n*` attribute in `index.html`; English/French keys must stay in sync and every `index.html` key must exist in both catalogs.
- Built app check: `npm run build && npm run serve`, open `http://localhost:5205/`, verify `window.__bolideClub.info().title === 'Bolide Club'` and `state().locale === document.documentElement.lang` (`en` or `fr` matches the document title). Stop the preview server after testing.
- Pages build check: inspect `dist/index.html` for `./assets/...` (not `/assets/...`) and optionally serve a copy under `/tmp/opencode/pages-site/<repo>/` to verify subpath loading. Never leave the temporary copy or server around.
- Live deploy check: after pushing to `main` (or running **Actions → Deploy to GitHub Pages → Run workflow**), load [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) in a fresh browser tab, not with curl alone. Confirm the HTML references `./assets/...` (not `/src/main.ts`), all five JS/CSS/font requests return 200 under `/bolide-club/assets/`, `window.__bolideClub.info().title === 'Bolide Club'`, the title renders (French on a French browser), and the console is clean. If it serves raw source, Pages Source is on **Deploy from a branch**; fix the setting and re-run the workflow. Clear localStorage for the live origin after testing.

## Real-browser verification (this machine)

This repo runs on a WSL2 + Windows setup; real-browser checks go through **Windows Chrome via the global `chrome-devtools` MCP server** (Chrome WebGPU bridge). The game is Canvas 2D, not WebGPU, but the same browser-verification workflow applies.

1. Start dev server in background: `npm run dev > /tmp/opencode/bolide-club-vite.log 2>&1 &` (use `/tmp/opencode`, never `/tmp` generic names).
2. Run preflight **before** using the browser:
   ```bash
   ~/.config/opencode/skills/chrome-webgpu-verify/scripts/preflight.sh http://localhost:5199/
   ```
   It must report PowerShell mount ok, chrome bridge ok, MCP connected, Windows Chrome ok, local page ok. If it fails, report the exact missing step to the user; do not silently fall back to headless Chromium or launch `/mnt/c/.../chrome.exe` directly. If the PowerShell mount is missing after WSL restarts, run `~/.config/opencode/skills/chrome-webgpu-verify/scripts/mount-powershell.sh` or ask the user.
3. In Code Mode (inside `execute`), find tools with `search({namespace:'chrome-devtools', query:'...'})` and call `tools["chrome-devtools"].list_pages` before each MCP action / short batch; don't cache `pageId` across bridge restarts. Navigate with `navigate_page({pageId, type:'url', url})`.
4. Verify page identity before trusting it on a shared port: `window.__bolideClub.info().title === 'Bolide Club'`, `document.title` matches the active locale (`Bolide Club — Local Couch Drift Racing` in EN, `Bolide Club — Course drift locale sur canapé` in FR), and `state().locale === document.documentElement.lang`. Wait inside `evaluate_script` polling loops (the page has timers); never `setTimeout` in the Code Mode runtime.
5. `take_screenshot({pageId, filePath:'/tmp/opencode/....png'})` for visual checks; inspect screenshots via the read tool. Use real `press_key`/click tools or page-dispatched `KeyboardEvent`s for flow tests. Synthetic key events are fine for deterministic UI flows; state that they were synthetic if it matters. **Fullscreen needs real user activation**: drive the top button, Settings row or `F` with MCP `click`/`press_key`, not `element.click()` inside `evaluate_script`; if fullscreen rejects with `TypeError: not granted` on a reused tab, test in a fresh `new_page` at `http://localhost:5199/`. Exit-sync can be tested with `document.exitFullscreen()`.
6. Fake standard-mapping gamepads (when no physical controllers are attached):
   ```js
   window.__fakePads = [0,1].map(index => ({
     id: 'Xbox Controller ' + index, index, connected: true, mapping: 'standard', timestamp: 0,
     axes: [0,0,0,0],
     buttons: Array.from({length: 17}, () => ({pressed:false, value:0, touched:false}))
   }));
   Object.defineProperty(navigator, 'getGamepads', { value: () => window.__fakePads, configurable: true });
   ```
   Toggle `__fakePads[i].buttons[n].pressed/value` or `.axes[0]` and hold for at least 2 frames (~50–80 ms) between changes; InputManager polls each frame. Set `.connected = false` to test auto-pause. The override resets on page reload.
7. Useful browser probes:
   ```js
   // Page identity + state
   ({ title: document.title, info: window.__bolideClub.info(), state: window.__bolideClub.state() })
   // Jump straight to a race and let AI finish it (do not test human input with autopilot on)
   window.__bolideClub.quickRace({ track: 3, laps: 1, slots: [0,1], skipCountdown: true });
   window.__bolideClub.autopilot(true);
   // Six-car race with named humans + 4 AI opponents (Chill / Club / Pro)
   window.__bolideClub.quickRace({ track: 0, laps: 1, slots: [0,1], ai: 4, aiLevel: 'club', names: ['Alex', 'Maya'], skipCountdown: true });
   // Perf after ~5 s; state() also exposes the live camera, names, aiCount, aiLevel
   ({ perf: window.__bolideClub.perf(), camera: window.__bolideClub.state().camera })
   ```
   Bypass the 3 s countdown for screenshots with `skipCountdown: true`; for countdown checks poll `getComputedStyle(document.getElementById('countdown')).opacity` and `state().race.phase` every ~70 ms.
   Locale/fullscreen probes:
   ```js
   const s = window.__bolideClub.state();
   ({ locale: s.locale, lang: document.documentElement.lang, fs: s.fullscreen, fsSupported: s.fullscreenSupported })
   // Open Settings (button click or keyboard) and inspect .settings-title / .seg-btn.is-active / #set-fullscreen[aria-checked]
   // Language switch mid-race: open Settings from Pause, click the other .seg-btn, verify pause overlay + HUD behind it update; reload to check persistence
   // Unsupported fullscreen fallback: new tab loaded with initScript defining Document.prototype.fullscreenEnabled -> false; both controls hidden, 'fullscreen' absent from visible [data-setting] rows
   ```
8. Always check `list_console_messages({pageId, types:['error','warn']})` after each major flow; there should be none.
9. Performance: bring the Windows Chrome window to the foreground (it normally is via the bridge), run a two-car race ~5–6 s and again after crossing tile boundaries, read `perf()`. Earlier baseline on Midnight Mat, two-car autopilot, after a 3 s warm-up: **1448×907 CSS / DPR 1.25 / canvas 1810×1134 → 59.95 fps avg, 16.68 ms avg, 16.9 ms p95** (the very first 6.5 s sample, which includes scene-tile generation, averaged 55.93 fps / 17.88 ms); **1024×770 CSS / DPR 1.25 / canvas 1280×963 → 59.93 fps avg, 16.69 ms avg, 16.8 ms p95** after the same 3 s warm-up. Six-car baseline (2 humans + 4 AI, Rookie Ring): **1442×902 CSS / canvas 1803×1128 → 59.95 fps / 16.68 ms avg / 16.8 ms p95**; **1026×770 CSS / canvas 1283×963 → 59.93 fps / 16.69 ms avg / 16.9 ms p95**. Vsync-capped 60 Hz with a 120 Hz sim. Report exact viewport/DPR/canvas and p95, not just a rounded fps. Never cite headless/software-rendered numbers as real-GPU performance.
10. Live deploy: after pushing to `main`, check the **Deploy to GitHub Pages** run in the Actions tab and open [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) in a fresh tab. The page must reference `./assets/...` (not `/src/main.ts`), load all assets, boot `window.__bolideClub.info().title === 'Bolide Club'` and produce a clean console. Pages **Source** must remain **GitHub Actions**; a branch deployment overwrites the artifact with raw source.
11. Cleanup: clear localStorage for each origin you used (`localStorage.clear()` on 5199/5205 and the live site), navigate the page to `about:blank` or close pages you opened, and stop your Vite dev/preview processes (`ps -eo pid,args | grep .../racecar/node_modules/.bin/vite`, kill only those PIDs). Never kill unrelated projects' Vite processes (another workspace runs Vite on 5175).
12. Report honestly: if no physical controller or human listening test was done, write that explicitly. If browser verification could not run, state the failed preflight step instead of claiming a pass.

## Workflow expectations for agents

1. Read the relevant source files first; this repo is compact but not tiny (~10k lines). Use targeted `grep`/`read` rather than guessing.
2. State the plan briefly for multi-file changes. Keep diffs scoped; don't rewrite unrelated sections.
3. When changing simulation/track/physics, add or update Vitest tests covering the new behavior and keep all tests green. When adding or changing user-facing copy, add keys to both catalogs and run `tests/i18n.test.ts`.
4. When changing UI/controls/flow, verify in real Chrome at a desktop viewport and inspect screenshots (not just DOM state). Visual regressions matter here. For user-facing copy/controls, check both English and French layouts and the fullscreen/unsupported-fallback state described above.
5. Update documentation: `README.md` (user-visible behavior, controls, counts, verification numbers), `PROMPT.md` (if the product/engineering brief changed), `AGENTS.md` (if conventions, commands, gotchas or verification steps changed).
6. Run `npm test` and `npm run build` before finishing, then the relevant browser checks. Never report tests/perf you didn't actually run.
7. In the final message: summarize changes, list exact verification performed (tests/build/browser sizes/perf), and note remaining gaps (physical gamepads, audio by ear, feel tuning).

## Definition of done (checklist)

- [ ] `npm test` passes (currently 82) and `npm run build` succeeds (`tsc --noEmit` + Vite bundle).
- [ ] Changed simulation behavior has tests; track changes pass geometry + curvature + autopilot race tests; new UI text/keys are covered by `tests/i18n.test.ts`.
- [ ] Browser flow verified in real Chrome when UI/flow/control code changed; no console errors/warnings; screenshots checked in both English and French at 1446×906 and 1024×768.
- [ ] Fullscreen verified via real button/`F`/settings toggle, exit resync and unsupported fallback; no auto-fullscreen on load.
- [ ] Controls still work for both keyboards and fake/real standard gamepads; no input leaks across modal transitions.
- [ ] `README.md`, `PROMPT.md`, `AGENTS.md` remain accurate (controls, counts, perf, test totals, verification caveats).
- [ ] Build still emits relative `./assets/...` paths, `.github/workflows/deploy.yml` remains valid, Pages **Source** is **GitHub Actions**, and the live site at [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) boots the built game with a clean console.
- [ ] Test artifacts and servers cleaned up; no scratch tests left in `tests/`.

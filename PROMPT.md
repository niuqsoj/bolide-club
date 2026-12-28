# PROMPT.md — Bolide Club build brief

> **How to use this file:** paste its contents into a capable coding agent, or tell the agent
> "Read `PROMPT.md`, `AGENTS.md` and `README.md`, then build/iterate on Bolide Club."
> It is a complete product + engineering brief for recreating the game from an empty directory or
> extending the existing repo without losing its feel.

**Current build:** [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/) · **Repository:** [github.com/niuqsoj/bolide-club](https://github.com/niuqsoj/bolide-club)

---

## Mission

Build **Bolide Club**: a local couch-multiplayer, top-down arcade drift racer that runs entirely in the
browser. Two friends share one screen and a big multi-screen circuit with a follow camera, drive tiny
customizable toy-like cars, and race each other over a few laps. The single most important
requirement is that the cars are **fun and satisfying to drive** — responsive, weighty, grippy by
default, and playful on the handbrake. Everything else exists to get two people onto the grid
quickly and make every race feel like an event.

The game must be playable start-to-finish, polished enough to put in front of friends, and verified
in a real browser. "Excellent driving feel" is subjective: build the handling lab first, make the
feel measurable, then tune with playtest feedback.

## Non-negotiable pillars

1. **Driving feel first** — arcade drift handling on a fixed 120 Hz simulation step. No twitchy
   digital steering, no random spins, no dead handbrake.
2. **Tiny customizable cars** — top-view, toy-like cars with a live-updating garage. Customization
   is 100% cosmetic; every car shares the same physics footprint so races stay fair.
3. **Instant couch play** — title → lobby → garage → ready → countdown → race → results → rematch
   with no account, backend, download or install step beyond opening the built page.
4. **One shared screen, two seats** — large circuits that no longer fit in one view, a follow camera
   that pans and zooms to keep both cars visible, and a hard 1–2 player cap.
5. **Legible, characterful presentation** — bright, crisp vector art with four distinct diorama
   themes, strong player-colour coding, skid marks, particles, engine/tire audio and a tiny synth
   soundtrack.
6. **Verified, not assumed** — automated simulation tests, type-check/build, and real-browser flows
   with keyboard and injected standard-mapping gamepads.
7. **Bilingual and big-screen ready** — every player-facing string supports **English and French**
   with a saved language selector, and the game offers a **fullscreen** toggle (top-right button,
   Settings row and `F` shortcut) with state synced to the real browser state.

## Platform and stack

- **Browser game**, desktop-first (Chrome/Edge recommended; Firefox/Safari should work).
- **Vite + TypeScript (strict) + Canvas 2D** for world rendering; **DOM + CSS** for screens, HUD,
  overlays and dialogs; **Web Audio API** for all sound; **localStorage** for saves.
- **No UI framework, no game engine, no external image/audio assets.** Fonts may come from
  `@fontsource` (Bungee for display, Outfit Variable for body) and must be bundled locally.
- **Localization:** a tiny typed catalog module (`en` + `fr`, no i18n dependency) covers all
  player-facing copy, including content names/blurbs; `<html lang>`, title/meta, aria labels and
  live screens update on switch. **Fullscreen** uses the standard element Fullscreen API.
- Dev server: `127.0.0.1:5199` (`npm run dev`). Production preview: port `5205` (`npm run build && npm run serve`).
- **GitHub Pages deployment (current: [https://niuqsoj.github.io/bolide-club/](https://niuqsoj.github.io/bolide-club/), repo [niuqsoj/bolide-club](https://github.com/niuqsoj/bolide-club)):** `.github/workflows/deploy.yml` runs `npm ci`, tests and `npm run build` on Node 22, uploads `dist/` and deploys with the official Pages actions on pushes to `main` or manual dispatch. `vite.config.ts` sets `base: './'` so asset URLs stay relative and the same build works at a project subpath (`https://<user>.github.io/<repo>/`) or a custom domain. Pages **Source** must be set to **GitHub Actions** in repository settings; **Deploy from a branch** publishes raw `index.html`/`src/main.ts` instead of the built bundle and overwrites the artifact.
- No backend, no network calls at runtime.

## Target experience

- **Vibe:** sunny toy-tabletop arcade afternoon that turns into a neon midnight run. Chunky rounded
  panels, strong dark ink, coral/yellow/teal accents, Bungee display type, crisp rounded badge
  overlays. Friendly and toy-like, never realistic or grim.
- **Session:** roughly 45–75 seconds for a default two-lap race on the big circuits (~22–30 s
  autopilot laps); 1/2/3/5 laps are available for shorter sprints or longer features. Solo practice works.
- **Cars on screen:** roughly 50–75 px long depending on viewport and shared-camera zoom, readable
  at 720p–1440p, with floating `P1`–`P2` tags in the player's colour so custom liveries never
  obscure identity.
- **Camera:** north-up shared follow camera. Solo follows the car; with two drivers it frames both
  cars, zooms out only when they separate, and never leaves a driver off-screen. Damped pan/zoom,
  speed-based lookahead, subtle collision shake disabled in settings. No split-screen, no rotation.

## Game design specification

### Flow

`Title (live demo race behind it)` → `Pit Lane lobby` → `Garage modal (per player)` → `Race` →
`Results` → `Rematch / Pit Lane / Title`. Pause is an overlay during a race with Resume,
Restart Race, Settings and Quit to Pit Lane. Settings is a modal reachable from Title, Pause and
the top-right tools. The UI is fully bilingual English/French (browser-language default, saved
explicit choice) and `F` / a top-right button / the Settings row toggle fullscreen.

Title:
- Big stacked `BOLIDE` / `CLUB` logo, tagline "Tiny cars. Big drifts.", blurb, START ENGINE button,
  control cards for P1/P2/gamepads, badges ("1–2 PLAYERS", "FOLLOW CAMERA", "4 BIG CIRCUITS"), synth music.
- Behind the title overlay, two autopilot cars race Rookie Ring on loop (2-lap demo race, resets
  after a short cool-down) with the follow camera active. Inviting a friend starts the lobby with
  the inviting device in seat 1.

Lobby (Pit Lane):
- Two seat cards (P1 coral, P2 cyan). Open seats show a join prompt; joined cards show a live car
  preview, car name, device label, host/ready chips, Edit Car and Ready buttons. A gamepad can fill
  either open seat; third devices are rejected.
- Track selector with minimap, name, blurb, lap length, surface type, difficulty stars, four track
  pips, lap stepper (1/2/3/5, default 2) and host key hint.
- Dynamic join hint lists only devices that haven't joined yet; full seat count shows
  "BOTH SEATS FILLED — GET READY TO RACE!".
- Host = lowest occupied seat. Changing track/laps un-readies the host. Everyone ready → pulsing
  START RACE! button; host confirms again to launch.
- Leaving as the last player returns to Title. Joined gamepads that disconnect are removed from the lobby.

Race:
- Staggered front-row start grid (two slots) just past the line. 3-second `3… 2… 1… GO!` countdown
  with synthesized beeps. Cars are locked (but can rev and turn their front wheels) until GO.
- 1–2 human racers; no AI opponents needed. Eight ordered gates (every 12.5% of the lap, finish at
  the line). Gates only count in order, forward and inside the track width. Cutting or reversing
  cannot count a lap.
- HUD: top-left race tile (track + theme, leader lap, elapsed time, `↺ WRONG WAY` badge); top-right
  one compact card per racer (position, name, lap or FINISH, best lap); bottom-right minimap with
  car dots and the camera viewport; bottom control hint.
- Wrong-way warning triggers after roughly 0.85–1 s of actually moving against track direction.
- Stuck cars can reset to the centre line at their current track position (brief ghost, 0.9 s,
  0.35 s spam guard) without gaining checkpoints.
- Finished cars become translucent ghosts, drive slowly on autopilot and don't collide with
  unfinished cars. Lap times and best lap are recorded. A finish toast/fanfare/confetti fires.
- When all cars finish, wait ~1.5 s for the cool-down, then show Results: title (name WINS! or RACE
  COMPLETE! for solo), rows sorted by position with total time and best lap. Actions: Race Again
  (same setup), Pit Lane (ready flags cleared), Title.

### Controls (exact default bindings)

| Action | P1 keyboard | P2 keyboard | Standard gamepad |
| --- | --- | --- | --- |
| Steer | `A` / `D` | `←` / `→` | Left stick X or D-pad left/right |
| Throttle | `W` | `↑` | `RT` (button 7) |
| Brake / reverse | `S` | `↓` | `LT` (button 6) |
| Handbrake | `Space` | `Right Shift` | `A` (0) or `RB` (5) |
| Reset car | `R` | `Right Ctrl` or `/` | Select/Back (8) |
| Pause | `Esc` | `Esc` | `Start` (9) |
| Open own garage (lobby) | `Space` | `Enter` | `A` (0) |
| Join open seat (lobby) | `Space` | `Right Shift` | `A` (0) or Start |
| Toggle Ready (lobby) | `Enter` | `Right Shift` | `Start` (9) |
| Leave seat (lobby) | `Backspace` | `Backspace` | `B` (1) |
| Garage options / tabs | `A`/`D`, `W`/`S` | `←`/`→`, `↑`/`↓` | stick/D-pad, Up/Down or `LB`/`RB` |
| Randomize car | `R` | `.` | `Y` (3) |
| Save & close garage | `Backspace` or `Esc` | `Backspace` or `Esc` | `B` (1) |
| Host track / laps | `Q`/`E`, `Z`/`X` | same global keys | `LB`/`RB`, `Y` |
| Mute anywhere | `M` | `M` | — |
| Fullscreen anywhere | `F` | `F` | — |
| Settings nav | `↑`/`↓` choose, `←`/`→` adjust/toggle, `Space` confirm | arrows + `Enter` | stick/D-pad, `A`, `B` (+ `F` key for fullscreen) |

Rules to respect:
- Devices are `kb1`, `kb2`, `pad0`…`pad3` (pads are polled, but there are only two seats). Players
  join by pressing any unseated device; a seat owns that device until it leaves in the lobby. Once
  both seats are filled, further devices cannot join.
- Register action edges from keydown/keyup state each frame; a quick tap that begins and ends
  between two frames must still fire one action.
- No keyboard-binding conflicts: `Enter` opens the garage for P2 keys but is also P1's lobby
  Start/Ready; P2 joins via `Right Shift`. In the garage randomize is strictly `Y` / `R` / `.`
  (not confirm). Document and test these.
- Full gamepad navigation for lobby, race, pause, results and garage; disconnecting a gamepad
  during a race auto-pauses with an explanatory note and does not crash or get stuck.

### Garage customization

All options are cosmetic, always available, and preview live on a large top-view car inside a
glowing turntable canvas. Changes save immediately; `localStorage` key `bolide-club-save-v1` holds
`{ configs: CarConfig[2], audio: {master,music,sfx,muted}, shake, locale }`. Every config field is a
clamped index, sanitized on load; missing/invalid `locale` falls back to the browser language and
configs beyond two seats truncate to seats 1–2. Only this save key is read (no migration from other
keys). Every catalog item has a stable `id`; display names and blurbs come from the i18n catalogs
(the English lists below are the canonical source).

| Tab | Options |
| --- | --- |
| Body (5) | Hatchback, Coupe, Dune Buggy, Pickup, Tiny Van |
| Paint (12) | Tangerine, Cherry, Sunburst, Lime, Mint, Cyan, Cobalt, Violet, Bubblegum, Cream, Graphite, Pearl |
| Accent (9) | Cream, Ink, Gold, Racing Red, Sky, Acid, Hot Pink, Navy, Copper |
| Decals (7) | Clean, Twin Stripes, Offset Stripe, Checker Roof, Number Roundel (player number), Side Flashes, Bumble Bands |
| Spoiler (4) | None, Ducktail, Rally Wing, Big Wing |
| Roof (6) | None, Antenna, Rally Lights, Spare Tire, Roof Box, Surfboard |
| Wheels (5) | Street, Five Spoke, Turbofan, Rally, Classic |
| Rim Color (7) | Cream, Gold, Red, Cyan, White, Black, Lilac |

Default configs (index order `body,paint,accent,decal,spoiler,roof,wheels,rim`):
- P1: Hatchback, Tangerine, Cream, Twin Stripes, Ducktail, none, Turbofan, Cream → `{0,0,0,1,1,0,2,0}`
- P2: Coupe, Cyan, Cream, Side Flashes, Rally Wing, none, Five Spoke, Gold → `{1,5,0,5,2,0,1,1}`

Only two seats exist. All other garage catalogs still include every option.

Car preview should draw a crisp, readable vector car at large scale (≈250 px long): body gradient,
glass, roof sheen, decals under glass, lights, mirrors, spoilers, roof extras, tire styles and rim
colours. Buggy uses an exposed-wheel tub with roll cage. Pickup has a ribbed cargo bed. Van is tall
and boxy with roof ribs. All bodies drive identically.

### Campaign/content

Four large circuits in a **2300×1400 world**, roughly twice the earlier compact footprint and lap
length, 22–30 s per lap for autopilot:

| Track | Theme | Geometry | Width / lap | Signature |
| --- | --- | --- | --- | --- |
| Rookie Ring | Warm wooden tabletop with notebook, mug, pencil, crayons, clips, stars | Closed centripetal Catmull-Rom loop | 116 px / 4,491 px | Flowing intro sweep with a long back straight |
| Study Hall | Teal cutting mat with grid, ruler, pencils, sticky notes, clips | Straight edges + circular fillets, deep infield bay | 104 px / 5,607 px | Long technical hairpin bay |
| Dusty Drawers | Plywood workbench with wrench, paint cans, bolts, tape, cardboard | Spline loop with S-bend | 108 px / 4,298 px | Dirt section from 56% to 82% of lap |
| Midnight Mat | Indigo woven carpet, neon glows, cassette, glowsticks, headphones, stars | Rounded polygon + fillets, bays on both sides | 96 px / 5,265 px | Technical night rhythm, glowing curbs/headlights |

Scene art and props:
- Each track is a lazily pre-rendered diorama split into 768-world-px tiles at 2× resolution (one
  track cached at a time): themed background with texture, hand-drawn props with shadows placed
  outside the track, a toy track with drop shadow, light rim, alternating curb strips, asphalt
  (and dirt overlay), edge lines, subtle surface grain, direction chevrons, 3×12-cell checkered
  start line, corner-bracket grid boxes. Vignette/night falloff is a screen-space overlay so it is
  never baked per tile. Enough curated props (12–16) dress the bigger worlds.
- Themes must be immediately distinguishable by palette, background, props and road trim. Midnight
  uses neon cyan/magenta curb glow, car headlight cones and taillight glow; all other scenes are
  lit by warm daylight.
- Every track uses the same road polygon/stroke, boundary wall and checkpoint pipeline. Do not
  hand-build collisions per track.

Geometry constraints (enforced by tests):
- Ensure clockwise orientation so the right-hand normal points infield.
- Resample every closed centerline to ~5 px spacing. Tangents/normals from neighbors.
- Generated fillets and splines must never pinch the inner offset: minimum curvature radius must
  be greater than `halfWidth + 6 px`. The easiest robust way to get tight-yet-clean hairpins is
  straight edges + circular fillets with chosen radii (buildTrack supports `corners`), because
  offsetting a constant-radius arc cannot fold. Changing Catmull-Rom control points near a tight
  bay easily creates folded cusps — check with the curvature test and screenshots.
- Walls, curbs, edge lines and checkpoints all derive from the same samples. Surface tags are
  per-sample arrays. There are 8 ordered gates every 12.5% of the lap. Grid slots are the two
  staggered front-row spots at 60/53 px, lateral ±19 px.
- Tracks must leave backdrop margin inside their own world (minX > 120, maxX < worldW − 120,
  minY > 80, maxY < worldH − 120) and span at least 1450×850 px (worlds ≥ 2300×1400).
- Props are decorative and must not overlap the road; verify visually.

## Handling specification

Implement a custom 2D rigid-body vehicle simulation. Do not use a rigid-body library. Keep the
simulation pure TypeScript (no DOM/canvas imports), deterministic and fixed-step.

### Integration

- Fixed step `1/120 s`; render with `requestAnimationFrame`, accumulate dt (clamp frame dt to 0.05 s,
  max 6 simulation steps per frame) and draw with interpolation alpha. Store `prevX/prevY/prevAngle/
  prevWheelAngle` at the start of each step for rendering.
- Semi-implicit Euler. Cap yaw rate (5.6 rad/s). Remain stable from 0 to top speed and in reverse.

### Baseline model (shipped values in `TUNING`, tune further only with tests/feedback)

- Axles: `a = 13.5`, `b = 14.5` (wheelbase 28), yaw inertia per mass `330`; static front load share
  `b/(a+b)`.
- Lateral tire curve: `sin(shape · atan(stiffness · slip))`, `shape = 1.42`, `stiffness = 7.0`,
  slip denominators `+1.6` to avoid singularity at rest. Peak grip parameter `430 px/s²`.
- Weight transfer: `clamp(-accelSmooth · 0.00026, -0.1, 0.1)` shifts front/rear load; smoothed long
  accel follows actual forward force.
- Front tire slip computed in the steered wheel frame (`wheelLong`, `wheelLat`); wheel-lateral force
  is projected back into body forward/right axes. Rear slip computed in body frame at `vLat - r·b`.
- Yaw equation: `(a·FyFront − b·FyRear) / inertia − yawRate·0.22`, plus extra yaw damping below 18 px/s.
- Engine: force `300` fading linearly to `0.45×` at the 360 px/s fade point; surface drive multiplier.
- Brake: `390`; reverse force `165`, reverse cap `155`. Brake/reverse is one axis: braking above
  ~12 px/s forward, reverse below it; throttle brakes out of reverse.
- Drag: `0.0012 · |v| · v` per body axis; rolling coefficient `0.055/s` (×1.9 when coasting);
  coasting engine braking up to `15 px/s²`; near-stop settle damping below 4.5 px/s.
- Steering: speed-sensitive maximum lock from `0.56 rad` low speed toward `0.19 rad` high speed via
  `lerp(high, low, 1/(1+(speed/170)^1.7))`. Input steering is smoothed toward the target at
  `7/s` when turning further in the same direction and `10/s` when returning/opposing, multiplied by
  **2.4 while handbrake is requested**.
- Handbrake: when speed > 22 px/s, cut rear lateral capacity to `0.30×`, subtract up to `50 px/s²`
  of drag without pushing past zero, allow 72% engine drive through the slide, and apply the 2.4×
  steering response boost. It must be a tap-friendly drift tool and a clean straight-line brake.
- Disable handbrake in countdown; locked cars hold zero velocity but still rev and steer visually.
- Derived telemetry each step: `speed`, `vLong`, `vLat`, `slipFront`, `slipRear`, `bodySlip =
  atan2(vLat, |vLong| + 0.01)`, `skidRear`, `skidFront`, `drifting`, `engineLoad`, `rough`.
  Skid intensity begins around |slip| ≈ 0.11.

### Surfaces

- Tarmac: `{grip: 1, drive: 1, drag: 1, rough: 0.12}`.
- Dirt: `{grip: 0.68, drive: 0.82, drag: 1.65, rough: 0.85}`. Dirt should visibly slow launch and
  top speed and produce dust + brown grooves + a low rumble.

### Collisions

- Car footprint: two circles of radius `10.6 px` at ±`9.5 px` along heading (matches visual ~40×21 px).
- Wall resolution against every inner/outer boundary segment; derive the contact normal from
  closest-point → circle center, apply positional correction, then normal + friction impulses at
  the contact point with torque (restitution 0.10, friction 0.32, 2 iterations). Never reflect
  like a pinball; scrape and deflect.
- Car-car resolution over all four circle pairs (equal mass, restitution 0.24, friction 0.20,
  2 iterations). Push cars apart, exchange momentum, allow spins but keep it fair.
- Aggregate collision events (`type: 'wall'|'car'`, `strength`, contact point, normal) for FX/audio.
- Finished cars, ghosted/reset cars pass through other cars; walls still apply except ghost reset
  handling. Car-to-car and wall collisions must be deterministic.

### Feel targets (and how tests check them)

- 0→~240 px/s in about 1.2 s at full throttle; top speed ~325–335 px/s; straight line holds heading.
- Braking from ~280 px/s reaches zero in under ~1.1 s and continues cleanly into reverse; reverse
  speed caps near 155 px/s; throttle brakes out of reverse.
- Without handbrake, a 0.8 s full-steer turn at moderate throttle rotates >0.6 rad with low slip
  (<0.32 rad); releasing steering recovers yaw <0.08 rad/s and slip <0.05 rad.
- Steering is symmetric left/right, and low-speed turning is tighter than high-speed turning.
- Pre-loading steering then tapping handbrake (150–250 ms) produces a real slide (body slip
  >0.24 rad, rear slip/skid marks, >2 rad/s yaw) and rotates noticeably more than the same inputs
  without handbrake. Releasing and counter-steering settles body slip under ~0.06 rad and speed
  stays >~125 px/s even through a big slide. A big hold can rotate the car around and scrub speed —
  that's the risk/reward. A simultaneous steer+handbrake tap (~160 ms) rotates the car >0.22 rad
  while retaining >78% of speed (keyboard-friendly flick).
- Straight-line handbrake decelerates without yaw or slip.
- Chaos test (45 s of deterministic random inputs, mixed surfaces) never produces NaN, speed >420,
  or |yawRate| above cap.

Tune via `?debug` (live sliders: grip, engine force, handbrake grip/drag/throttle, yaw inertia,
yaw damping, steering rate) and ask the human to playtest. Do not claim "excellent feel" purely from
numbers; state what was measured and what still needs ears/thumbs.

## Presentation specification

### Art

- Canvas 2D; DPR capped at 2. The follow camera maps `viewH` (default 600 world units) to canvas
  height. `FollowCamera` is pure math in `src/render/camera.ts`: lookahead up to 108 px along
  velocity, midpoint framing of all unfinished racers (all racers once everyone finishes), fit
  bounds + 80/64 px padding, zoom clamped so the view never leaves the world, damped pan (λ 7.5)
  and asymmetric zoom (out λ 11, in λ 4.2), snap on a new session, no movement at dt=0. Camera shake
  is applied after smoothing. Handles 4:3, 16:9 and ultrawide.
- Scene tiles are 768 world px rendered at 2× and cached lazily for the active track; the renderer
  draws the tiles overlapping the camera rectangle (plus shake room). Skid marks persist on a
  world-sized offscreen canvas at 1.5× cleared at race/attract reset. Cars, headlights, particles
  and tags draw each frame above it; tags counter-scale up to 2.6× when the camera zooms out so P1/P2
  stay legible. Screen-space vignette/night falloff draws after the world.
- Cars must read from above at ~40 px: clear shadow, wheels (front steer visually), colored body with
  gradient/outline/highlight, dark glass with sheen, decals clipped to shell, lamps, mirrors, optional
  spoiler/roof extras. Number roundel uses the seat number and contrast-aware text colour.
- Car preview helper renders large in lobby cards (per player accent glow) and garage. It must
  redraw whenever config/DOM size changes and on window resize.
- Effects:
  - Skid marks: draw rear-wheel (and extra inner rear) strokes on slip; dirt uses brown grooves;
    skip when teleport/reset or ghost.
  - Particles cap ~520: tire smoke (white-grey, grow/fade, under cars), dirt dust, collision
    sparks (additive streaks), finish confetti (rainbow + player accent, gravity/drag/rotation),
    reset/track rings.
  - Camera shake cap ~10 world px, exponential decay; disabled by settings. No shake in title attract.
  - Night theme: additive headlight cones/pools in front of every car and red tail glows; neon curb
    strokes glow (pre-rendered shadowBlur on static scene).
  - Floating tags: dark pill with player-colour border, colour dot and `P1`–`P2`, ~25×13.5 world
    units at base zoom (counter-scaled on zoom-out), fade when finished.
- HUD/cards: dark translucent glass panels, strong tabular numbers, coral/yellow/teal accents;
  never obscure the cars at the screen centre (race tile top-left, racer cards top-right, minimap
  bottom-right, hint bottom-center, tags above cars). The race minimap shows the full circuit, two
  racer dots and a subtle camera viewport rectangle; it auto-scales from `track.bounds`.
- All four themes must be screenshot-checked. Watch specifically for folded inner-offset cusps
  (white/neon bow-ties on inside walls), props overlapping the road, unreadable selected/hover
  states, clipped card text and title overlap at 1024×768, 1280×720 and 1440×900.

### UI screens

- **Title**: left-gradient over the live demo race, stacked `BOLIDE`/`CLUB` logo (Bungee, cream +
  coral, ink stroke, yellow hard shadow), kicker, blurb, chunky coral primary button (`START ENGINE` / `DÉMARRER`) with
  keyboard/gamepad hint, three badges, three compact control cards (P1, P2, pad), footer tips.
  Top-right round mute, fullscreen and sliders/settings buttons (localized aria labels/tooltips;
  enough right clearance for all three, including the French copy).
- **Lobby**: compact header with mini logo + localized PIT LANE/STAND chip, dynamic join hint; track
  panel (arrows, minimap canvas with theme chip, eyebrow/title/blurb/stats, pips, lap stepper, host
  hint); two-column seat card grid (max-width 1180 px); footer hint list + pulsing start button.
  Empty seats use dashed cards. Ready cards get tinted glow/inset accent.
- **Garage modal**: three-column layout (vertical tabs with numbered labels + colour dot, large
  preview canvas + player/device meta, description line + option grid with swatch/index, name,
  blurb, check mark) and footer hints + Randomize + Save & Close.
- **Race HUD/overlays**: see game design. Countdown uses huge Bungee text with pop/fade animation
  (Web Animations API, linear timing so numbers stay opaque most of each second); the localized GO
  (English `GO!`, French `GO !`) is yellow/teal and hides after the 1 s `goFlash` runs out.
- **Pause**: two-column panel — title, note, vertical action buttons on left (Resume, Restart Race,
  Settings, Quit to Pit Lane); controls cheat sheet and drift tips on right. Focused action gets
  yellow outline; keyboard/gamepad navigation works. Live language switches re-translate the
  overlay and any disconnect note.
- **Results**: localized eyebrow (`track · N laps · solo suffix`), large localized WINS!/RACE
  COMPLETE! title with coral shadow, table header + rows (pos, driver+car, total, best; `1er`/`2e`
  in French), three actions, control hint. Winner row highlighted.
- **Settings**: dark modal with sliders (Master, Music, Engine & Effects), a segmented Language row
  (`ENGLISH` / `FRANÇAIS`), an animated Fullscreen switch (hidden when unsupported, `role="switch"`),
  an animated screen-shake toggle, explanatory tip, control hint, Done button, close X. Scrolling
  (`max-height: calc(100vh - 32px)`) keeps it usable on shorter windows. Focus order is derived from
  visible `[data-setting]` rows rather than hardcoded indices.
- **Localization**: English source catalog + `Catalog`-typed French catalog in `src/i18n/`; static
  markup uses `data-i18n*` hooks, dynamic rendering uses `t()`/helpers. First launch uses browser
  language (French → French, otherwise English); explicit Settings choice persists under `locale`.
  Track/car/part names and blurbs, theme/surface labels, HUD, toasts, results, pause, garage and
  settings are localized; simulation/internal names, canonical `info()` data, the `?debug` tuning
  panel and decorative in-world prop lettering stay English.
- **Fullscreen**: top-right expand/exit button (hidden during active racing via `.top-tools`),
  Settings Fullscreen row, and global `F` (direct keydown, ignores modifiers/repeat/text inputs).
  UI state always derives from `fullscreenchange`/`document.fullscreenElement`; rejected requests
  are caught; unsupported browsers hide both controls and skip the row in focus order; never
  auto-enter on load or persist "on". A short guard ignores an `Esc` that arrives immediately after
  a browser fullscreen exit so it cannot also pause/resume/close a modal.
- **Debug overlay**: only with `?debug`; dark monospace telemetry + tuning sliders in English, toggled by `` ` ``.

Accessibility and usability: visible `:focus-visible` outlines, aria-labels on icon buttons and
dialogs, readable text on all panels, respect `prefers-reduced-motion` where cheap (optional extra),
no pointer lock, blur focus after mouse clicks, blur modal controls when closing so hidden range
inputs never swallow driving keys.

### Audio specification (all synthesized after first user gesture)

- Create `AudioContext` lazily on first pointerdown/keydown, never at startup. Nodes:
  `masterGain → destination`; `musicGain → musicDuck → masterGain`;
  `sfxGain → masterGain`; `oneShotBus → sfxGain`. Buses distributed to engine voices and one-shots.
- Engine voice per racer: 3 oscillators (sawtooth fundamental, square at 0.5×, triangle at 2×,
  low-pass filter), gain low enough that two engines plus squeal don't clip; fake 3-speed gearbox
  based on normalized speed so pitch drops at 1/3 and 2/3 speed; countdown revving rises with
  throttle while stationary; small per-seat pitch character; stereo pan relative to the camera view
  (engines and impacts); finished cars quieter.
- Noise voice per racer from a shared 2 s white-noise buffer: band-pass 900–1900 Hz for tire squeal
  driven by skid strength, low-pass ~360 Hz for dirt rumble driven by rough × speed. Both through
  the same panner, faded to zero when inactive.
- One-shots: UI move/confirm/back/error/ready/random blips; countdown beep (440 Hz + 220 Hz) and
  GO chord (880 + 1320 + 660 Hz); lap ding (bonus for best lap); finish fanfare (winner has 5 notes);
  impacts (sine thump + low-passed noise burst scaled by strength, plus wall scrape noise at high
  strength). Throttle collision sounds (~70 ms) so pileups don't stack into noise.
- Music: 108 BPM, 4-bar loop (16 steps per bar) with kick/snare/hat noise drums, saw bass through a
  low-pass envelope, detuned triangle pad on bar starts, triangle/sine plucks. Bus ducking: normal
  in menus, 0.7× in races, ~0.25–0.3× paused, 0 when mode `none`. Scheduler uses look-ahead ~30 ms
  interval, resets if tab was throttled. Master/music/SFX/mute stored in settings; mute button and
  `M` shortcut; UI icon reflects muted state.
- Initial unlock must be idempotent and re-entrant safe; apply saved settings immediately on creation.

## Technical architecture requirements

Keep simulation, rendering, audio and UI cleanly separated. Suggested (and current) module layout:

```
.github/workflows/deploy.yml  GitHub Pages CI: npm ci → tests → build → upload ./dist → deploy-pages
vite.config.ts        dev/preview ports, Vitest config, base './' for portable Pages assets
src/
  main.ts            fonts/CSS imports, App boot, visible error fallback
  app.ts             App state machine, DOM refs, screens/overlay rendering, main loop, input routing, saves, locale/fullscreen control, test API
  styles.css         design tokens + all UI/layout/responsive CSS
  content/cars.ts    catalogs (each item has a stable id), defaults, config sanitize/randomize helpers
  i18n/{index,en,fr,dom,content}.ts
  core/{math,input,audio}.ts
  sim/{physics,collision,track,race}.ts
  render/{camera,carArt,scene,effects,renderer}.ts
tests/{tracks,camera,physics,race,i18n}.test.ts
```

Important contracts:

- **Sim purity:** `src/sim/*` must not touch DOM, canvas, audio or localStorage. Tests run in Node.
- **Track:** `TrackDef` carries `world: {width,height}`. `buildTrack` returns `{ world, n, length,
  halfWidth, samples, inner, outer, walls, surfaces, checkpoints, gridSlots, bounds, nearest(),
  sampleAtU(), sampleAtS(), surfaceAtU() }`. `nearest()` refines the closest sample against adjacent
  segments and returns continuous index/u/s, side offset, point, tangent and right normal.
  Checkpoints = finish at u=0 + 7 gates every 12.5% (8 total); laps cycle `nextCp` modulo the gate
  count. Grid slots = 2 front-row spots.
- **Race:** `new RaceSession({track, laps, racers, countdown?, demo?})`. `fixedStep(dt, inputs[])`
  handles countdown lock, input mapping (autopilot for finished/demo cars), car steps, walls, car-car
  collisions, gate/lap/finish logic, wrong-way, finish delay and standings. Exposes `racers`,
  `phase`, `countdown`, `time`, `goFlash`, `finishDelay`, `lastEvents`, `resetRacer`,
  `setAutopilot`, `updateStandings`, `sortedRacers`, `results`, `leaderLap`, `complete`.
- **Camera:** `FollowCamera` in `src/render/camera.ts` is updated once per live frame by `App`
  (`updateCamera`, after mode updates and before audio/render) using interpolated racer poses and
  renderer aspect. `renderer.renderRace/renderAttract` only consume a `CameraView`. The lobby,
  pause, settings and results pass `dt=0`/skip updates so the view freezes; a new session resets it.
  The camera never belongs in `src/sim/*`. Race HUD minimap and engine/impact pan read the same view.
- **Effects:** `RaceEffects` is owned by the renderer. Call `effects.step(session, session.lastEvents)`
  once per fixed simulation step (including countdown) after `race.fixedStep`. It auto-resets when
  the session object changes and resizes its skid layer to the session's world. Renderer then draws
  visible scene tiles → night headlights → skid layer → under particles → cars → over particles →
  tags → screen-space vignette. Interpolate car poses with alpha; don't interpolate tags behind cars.
- **App flow:** `mode` is `title | lobby | race | results`; overlays (`paused`, `garage`,
  `settingsOpen`, `results`) stack on top. Settings/modal opens freeze simulation and call
  `input.clearPressedEdges()` so the opening press doesn't activate the first menu item. Audio pause
  state and engine updates follow `paused`/mode each frame.
- **Input:** `InputManager.poll()` once per frame; snapshot has held + pressed records, steer,
  throttle, brake, handbrake, anyPressed. Handle taps between frames via a just-down key set. Clear
  pressed edges when a mode/modal transition should not leak input. Clear at frame end.
- **Persistence:** sanitize every loaded config field and `locale`; save on each garage
  change/close, slider change, language change and toggle. All storage access wrapped in try/catch.
  Fullscreen is never saved. Missing `locale` uses browser detection; other save keys are ignored.
- **i18n:** all user-facing strings live in typed `en`/`fr` catalogs (add both keys; French is
  `Catalog`-typed). Static markup uses `data-i18n`/`data-i18n-html`/`data-i18n-aria`/
  `data-i18n-title`/`data-i18n-content`; dynamic rendering uses `t()` or `src/i18n/content.ts`.
  `applyLocaleUi()` sets `<html lang>`, title/meta, ARIA/tooltips and re-renders mounted dynamic
  screens (lobby, garage, HUD cards, pause note, results) on switch. Simulation modules and catalog
  indices stay language-neutral; `info().tracks[].name` stays canonical English.
- **Fullscreen:** derive UI from `document.fullscreenElement === document.documentElement` and
  listen to `fullscreenchange`. Request only synchronously inside a real click/keydown (button,
  Settings row or direct `F` listener); catch rejections. Unsupported → hide both controls and skip
  the Settings row. Guard Escape handlers with `escapeExitedFullscreen()` after exit.
- **Build/Pages:** keep `base: './'` in `vite.config.ts` so `dist/` works at a domain root and under
  a GitHub Pages project subpath without config edits. The workflow must test and build before
  uploading `./dist`; deployment needs `pages: write`, `id-token: write`, a `github-pages`
  environment and a single non-cancelling pages concurrency group.
- **Test API:** expose `window.__bolideClub` with `info()` (tracks/dimensions, canonical names),
  `state()` (mode, camera `{x,y,viewH,viewW}` for the live race, `locale`, `fullscreen`,
  `fullscreenSupported`, players/configs (2 seats max), track/laps, audio state, race snapshot with
  positions/lap/gate/slip/velocity), `perf()` (fps, frameMs, p95FrameMs, sample count, dpr, canvas
  size, simTick), `quickRace({track, laps, slots, skipCountdown})` (slots clamped to 0–1, devices
  `kb1`/`kb2`), `autopilot(on)`, `openGarage(slot)`, `closeGarage()`, `exitToTitle()`. Keep it
  side-effect-free unless explicitly calling an action; it is how browser verification drives
  specific states without pixel-hunting.
- **No binary assets:** favicon inline SVG data URI; fonts via Fontsource; art and audio procedural.

## Testing and verification requirements

Automated tests (Vitest, Node env, `tests/**/*.test.ts`):

- **Track geometry tests** for every track: closed boundaries non-self-intersecting, world at least
  2300×1400 with backdrop margins and footprint at least 1450×850, 2 grid slots on road, 8 ordered
  gates & big-world length/sample bounds, min curvature radius > halfWidth + 6, 12+ props present,
  dirt fraction only on Dusty Drawers.
- **Camera tests (`tests/camera.test.ts`)**: solo follow around the lap, shared framing of two cars
  with zoom-out and regrouping zoom-in, damped (not instantaneous) zoom, frame-rate independence,
  lookahead scaling/cap, unfinished-racer focus after a finish, world & racer containment for every
  track at 4:3/16:9/21:9, snap vs. frozen dt=0 frames, projection and camera-relative pan.
- **Physics tests**: straight-line acceleration/stability/top-speed range; coasting & stopping;
  braking→reverse→throttle out; reverse cap; right-turn direction/planted slip/recovery; left/right
  symmetry; tighter low-speed turning & wheel angle; 5 handbrake tests (real slide/skid/momentum,
  extra rotation vs. baseline, recovery, straight-line clean brake, simultaneous flick); dirt vs
  tarmac; determinism; 45 s random-input NaN/runaway guard.
- **Race tests**: full 2-lap two-car autopilot race on each track produces finish, lap times,
  ordered unique results and no skipped checkpoints; roster/defaults/2 grid slots capped at two;
  countdown lock/rev/launch; finish-line cut rejected; wrong-way
  based on velocity and drains when driving forward; reset to centreline preserves next checkpoint,
  adds ghost, blocks spam; 24 s chaotic human driving on Study Hall emits wall events and body centre
  stays inside barriers; rear-end collision emits car event, transfers momentum, separates cars.
- **Localization tests (`tests/i18n.test.ts`)**: English/French catalogs have identical non-empty
  keys; every `data-i18n*` key in `index.html` exists in both; interpolation/fallback; locale
  normalisation and browser-preference detection; every car item, tab, track, theme and ordinal has
  localized copy in both locales; static DOM walker applies all attribute kinds.
- Run `npm test` and `npm run build` before handoff. Do not weaken tests to make a regression pass;
  fix the sim or update the spec deliberately.

Real-browser verification (use the global `chrome-devtools` MCP on this machine — see `AGENTS.md`
for preflight and command details):

1. `npm run dev` in background, preflight, `list_pages`, navigate a fresh tab to
   `http://localhost:5199/` and verify `window.__bolideClub.info().title === 'Bolide Club'`, the localized
   document title, and `state().locale === document.documentElement.lang`. Repeat the identity/race
   check against `npm run serve` on `http://localhost:5205/` before stopping only servers you started.
2. Desktop sizes: 1024×768, 1280×720, 1440×900-class (latest pass: 1446×906 window / 1448×907 CSS
   viewport, plus 1024×768 window / 1024×770 CSS, DPR 1.25). Capture title, lobby (1 and 2 players,
   full-seat rejection), garage (different tabs), race HUD and minimap, all four themes,
   shared-camera zoom-out, pause, settings, results in **both French and English** and check long
   French labels, join hints, settings panel height, accented Bungee capitals and top-right tool
   clearance.
3. Exercise fresh-load flow with real input events: Space → lobby, ShiftRight joins P2, third device
   rejected, gamepad fills seat 2 alongside kb1, Space opens garage, R randomizes, Backspace closes,
   Enter/ShiftRight ready, Enter starts, W/ArrowUp both move, steering + handbrake yields slip, reset,
   pause, settings adjust/toggle, quit, results, rematch, title. Verify language switch via Settings
   keyboard/buttons (including while paused, with pause overlay + HUD updating behind the modal),
   persistence across reload, and saves without `locale` following the browser language.
4. Fullscreen with real user activation in a fresh tab: top-right button, global `F` enter/exit
   (including during a live race without pausing), Settings row toggle with keyboard/gamepad, state
   and icon/aria/aria-checked sync after `document.exitFullscreen()`, Escape guard after exit, and
   unsupported fallback (force `Document.prototype.fullscreenEnabled` false → controls hidden, focus
   order skips fullscreen, `F` no-op).
5. Inject standard-mapping gamepads via `navigator.getGamepads` to test join, Start ready, analog
   stick/RT/LT driving, A/RB handbrake, garage Y randomize + LB tab + D-pad, disconnect auto-pause
   and resume. State clearly that physical hardware was not attached unless it actually was.
6. Check `audioCtx` becomes `running` after a gesture and mute/slider values persist; do not claim
   the mix was auditioned by ear.
7. Measure FPS in-page during a two-car race after warm-up (~3 s; note the first sample includes
   scene-tile generation) and again after crossing tile boundaries; target 60 fps on a
   1440×900-class viewport with p95 under ~17.5 ms. Report exact CSS viewport, DPR, backing canvas
   size, average/p95 and sim tick.
8. List console messages (errors/warnings) after each major flow — must be empty.
9. Pages subpath check: copy `dist/` into a temporary `<repo>/` directory, serve it over HTTP and
   load `http://localhost:<port>/<repo>/`; confirm all built JS/CSS/font resources resolve under
   `/<repo>/assets/`, fonts render, title/test API work and the console is clean. Do not push or
   require GitHub credentials to run local verification.
10. Live Pages smoke check (after deployment): load the published URL (currently
    `https://niuqsoj.github.io/bolide-club/`) in a fresh tab; confirm the response is the built
    `index.html` with `./assets/...` (not `/src/main.ts`), all JS/CSS/font requests return 200 under
    `/<repo>/assets/`, `window.__bolideClub.info().title === 'Bolide Club'`, the screenshot looks
    right and the console is clean. If the page references `/src/main.ts`, GitHub Pages **Source**
    is set to **Deploy from a branch** — switch it to **GitHub Actions** and re-run the workflow.
11. Clean up: clear test localStorage on every origin used, close test pages, stop only your own
    dev/preview servers, leave no stray overlays or scratch tests.

Unit tests passing is not enough: scripted browser flow, screenshot inspection, console cleanliness
and a truthful performance report are part of the deliverable.

## Suggested build order

1. **Scaffold & docs** — Vite/TS/Vitest, index shell, fonts, base CSS, typed EN/FR i18n catalog
   skeleton, `README.md`, `AGENTS.md`, this brief; confirm dev server and blank-canvas boot.
2. **Handling lab** — math, track spline generation, physics model, collision, single test track,
   debug overlay/sliders, physics tests. Iterate until straight-line, cornering, handbrake and
   recovery metrics hit targets and a human can drive it.
3. **Tracks, camera & race loop** — fillet generator, 4 big-world track defs + props, tiled scenes,
   pure follow camera + shared framing, race minimap, checkpoints/laps/standings/results, autopilot,
   countdown, reset, HUD skeleton, track/camera/race tests.
4. **Cars & garage** — car art for 5 bodies + all parts, catalog ids/defaults (two seats), localized
   garage modal/preview, two-card lobby, persistence of `locale`.
5. **Flow & polish** — title demo race, lobby host join/ready/full-seat flow, pause/settings/results,
   full English/French copy and language selector, fullscreen button/settings/`F` with state sync
   and unsupported fallback, i18n tests, effects, night lighting, tags, responsive CSS,
   camera-relative audio, audio full pass.
6. **Verification & handoff** — full tests/build, real-browser flows at three sizes in both
   languages, fullscreen checks, Ctrl+F5 fresh load, local subpath + live GitHub Pages smoke checks,
   performance numbers, README/PROMPT/AGENTS sync, final summary with honest gaps.

## Guardrails / non-goals

- Do not add a backend, online multiplayer, accounts, analytics or external runtime requests.
- Do not add AI championship opponents, weapons, items, damage, pit stops or performance upgrades in
  this version; autopilot is for title demo, finished cars and tests only.
- Do not make parts affect physics, and do not gate customization behind unlocks.
- Do not replace the custom 120 Hz sim with frame-rate-dependent physics or a physics engine.
- Do not ship without gamepad navigation for lobby, garage, pause and results; mouse-only fallback
  is not acceptable.
- Do not drop the 2-keyboard setup; many couch sessions have no gamepads. Do not raise the two-seat
  cap or reintroduce P3/P4 seats/cards/saves without updating every doc and test.
- Do not add split-screen or rotate the camera; the shared north-up follow camera is the design.
- Do not hardcode new player-facing copy. Add matching English and French catalog keys, keep French
  layouts checked, and keep simulation/internal names canonical English.
- Do not auto-enter fullscreen on load, persist a fake "on" state, or ignore browser/unsupported
  behavior; fullscreen stays a user-gesture toggle whose UI mirrors `fullscreenchange`.
- Do not switch the Vite base to an absolute root path or remove the Pages workflow; the static
  build must keep working from a project subpath such as `/bolide-club/`.
- Do not leave GitHub Pages **Source** on **Deploy from a branch**. That runs the Jekyll
  `pages-build-deployment` workflow, serves raw source (`/src/main.ts`) and overwrites the deployed
  `dist/` artifact; keep **Source: GitHub Actions** and redeploy with **Run workflow** after changing it.
- Do not use headless-only screenshots as proof of real-browser presentation/performance when the
  global Chrome MCP is available.
- Do not fabricate verification. If you cannot test physical gamepads, touch controls, or audio by
  ear, say so plainly.

## Definition of done

- [ ] `npm run dev` and `npm run build && npm run serve` both load the complete game with no errors.
- [ ] `npm run test` passes all simulation, track, camera, race and localization tests; `tsc --noEmit` is clean.
- [ ] `dist/` loads from a domain root, a temporary project subpath (`/<repo>/`) and the live
      GitHub Pages URL with all `./assets/...` JS/CSS/fonts resolved; `.github/workflows/deploy.yml`
      tests, builds and deploys `./dist`, and Pages **Source** is **GitHub Actions**.
- [ ] Title → lobby (1 and 2 seats, third device rejected) → garage → ready → countdown → race →
      results → rematch/pit/title works in real Chrome; pause/settings freeze the camera and sim,
      keyboard/mouse flows verified, gamepad flows checked with an injected standard-mapping pad.
- [ ] English and French render cleanly at 1440×900-class and 1024×768; language switching (including
      while paused), `<html lang>`, title/meta/ARIA updates, persistence and missing-locale fallback work.
- [ ] Fullscreen works via top-right button, Settings row and `F` (including during a race); exits
      resync the UI; unsupported browsers hide controls and treat `F` as a no-op.
- [ ] Two keyboards or keyboard + standard gamepad can drive simultaneously; disconnect auto-pauses.
- [ ] Follow camera frames both drivers, zooms smoothly when they separate, stays inside every world
      at 4:3/16:9/21:9, and leaves the HUD/minimap readable.
- [ ] All 4 tracks are clean, fold-free, distinct and visually inspected; night headlights and dirt
      dust work.
- [ ] Garage shows every body and rotates/configures/saves/reloads per seat; randomize works for
      keyboard and gamepad.
- [ ] Audio unlocks on gesture, volumes/mute work, music ducks when paused; no autoplay errors.
- [ ] FPS/p95 measured in a real browser and reported with environment/DPI/viewport.
- [ ] README, PROMPT.md and AGENTS.md accurately match the shipped behavior, counts, controls and
      verification results.
- [ ] Final report: what shipped, how to run, verification evidence, known gaps (hardware/ear),
      and next tuning questions for the user.

## Optional follow-up prompts (for iterating on this repo)

- "Playtest tweak: make handbrake slides [longer/shorter/looser/tighter] without losing the
  planted default grip. Add a physics test for the new target, run the suite, then verify in Chrome
  and report before/after metrics."
- "Add track #5: a [theme] diorama with [geometry]. Follow `buildTrack`, update scene props, track
  selector, tests (geometry + autopilot race), README track table and verify screenshots."
- "Add a 4-race couch championship: points per finishing position, standings between rounds,
  skip-injured-player handling, persistence, results screen and tests. Do not change core handling."
- "Add a local AI opponent option for solo players using the existing autopilot with configurable
  pace, collision avoidance and names/colors; keep the two-seat human roster and shared follow camera intact."

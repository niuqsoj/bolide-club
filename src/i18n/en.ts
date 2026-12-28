/**
 * English source catalog. Every user-facing string lives here (or in a key
 * mirrored by `fr.ts`); French is type-checked against these keys.
 */
export const en = {
  // Document metadata
  'meta.title': 'Bolide Club — Local Couch Drift Racing',
  'meta.description':
    'Bolide Club — a local couch multiplayer top-down drift racer with tiny customizable cars and AI opponents.',

  // Top-right tools
  'tools.muteAria': 'Mute audio',
  'tools.unmuteAria': 'Unmute audio',
  'tools.muteTitle': 'Mute audio (M)',
  'tools.unmuteTitle': 'Unmute audio (M)',
  'tools.fullscreenAria': 'Enter fullscreen',
  'tools.exitFullscreenAria': 'Exit fullscreen',
  'tools.fullscreenTitle': 'Fullscreen (F)',
  'tools.exitFullscreenTitle': 'Exit fullscreen (F)',
  'tools.settingsAria': 'Settings',
  'tools.settingsTitle': 'Sound, language & fullscreen',

  // Title screen
  'title.aria': 'Title screen',
  'title.eyebrow': 'LOCAL CATCH-UP RACING · 1–2 PLAYERS + AI',
  'title.tagline': 'ONE SCREEN · ONE SOFA · ZERO MERCY',
  'title.kicker': 'TINY CARS. BIG DRIFTS.',
  'title.blurb':
    'Pocket-sized cars, handbrake flicks and the fastest line around the kitchen table. Customise your ride, then settle it wheel-to-wheel.',
  'title.start': 'START ENGINE',
  'title.startHintHtml': 'press <kbd>SPACE</kbd> / <kbd>ENTER</kbd> / gamepad <kbd>A</kbd> — or click',
  'title.badgePlayers': '1–2 PLAYERS + AI',
  'title.badgeCamera': 'FOLLOW CAMERA',
  'title.badgeCircuits': '4 BIG CIRCUITS',
  'title.controlsAria': 'Controls',
  'title.ctrlP1Who': 'P1 · KEYBOARD',
  'title.ctrlP1KeysHtml':
    '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> drive</span><span><kbd>SPACE</kbd> handbrake</span><span><kbd>R</kbd> reset</span>',
  'title.ctrlP2Who': 'P2 · KEYBOARD',
  'title.ctrlP2KeysHtml':
    '<span><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> drive</span><span><kbd>R SHIFT</kbd> handbrake</span><span><kbd>R CTRL</kbd> reset</span>',
  'title.ctrlPadsWho': 'GAMEPADS · EITHER SEAT',
  'title.ctrlPadsKeysHtml':
    '<span>stick steer · <kbd>RT</kbd> gas · <kbd>LT</kbd> brake</span><span><kbd>A</kbd>/<kbd>RB</kbd> handbrake · <kbd>SELECT</kbd> reset</span><span>any pad takes P1 or P2</span>',
  'title.footLeft': 'Built for two-driver couch sessions · synthesized sound on · no downloads',
  'title.footRight': "TIP: TAP THE HANDBRAKE, DON'T HOLD IT",

  // Lobby / pit lane
  'lobby.aria': 'Pit lane lobby',
  'lobby.tag': 'PIT LANE',
  'lobby.joinHintHtml':
    'JOIN: <kbd>SPACE</kbd> P1 keys · <kbd>R SHIFT</kbd> P2 keys · gamepad <kbd>A</kbd> — two seats only',
  'lobby.joinBoth': 'BOTH SEATS FILLED — GET READY TO RACE!',
  'lobby.joinPrefix': 'JOIN:',
  'lobby.joinKb1Html': '<kbd>SPACE</kbd> P1 keys',
  'lobby.joinKb2Html': '<kbd>R SHIFT</kbd> P2 keys',
  'lobby.joinPadHtml': 'gamepad <kbd>A</kbd>',
  'lobby.trackAria': 'Track selection',
  'lobby.prevTrackAria': 'Previous track',
  'lobby.nextTrackAria': 'Next track',
  'lobby.minimapAria': 'Track minimap',
  'lobby.laps': 'LAPS',
  'lobby.lapsAria': 'Lap count',
  'lobby.fewerLapsAria': 'Fewer laps',
  'lobby.moreLapsAria': 'More laps',
  'lobby.hostKeyKb': 'HOST: Q / E TRACK · Z / X LAPS\nC / V AI · R PACE',
  'lobby.hostKeyPad': 'HOST: LB / RB TRACK · Y LAPS\n◀ ▶ AI · ▲ ▼ PACE',
  'lobby.hostJoinCompact': 'JOIN: SPACE / R SHIFT / PAD A',
  'lobby.playersAria': 'Players',
  'lobby.footEditHtml': '<kbd>A</kbd>/<kbd>SPACE</kbd>/<kbd>ENTER</kbd> edit car',
  'lobby.footReadyHtml': '<kbd>START</kbd>/<kbd>ENTER</kbd>/<kbd>R SHIFT</kbd> ready',
  'lobby.footLeaveHtml': '<kbd>B</kbd>/<kbd>BACKSPACE</kbd> leave seat',
  'lobby.btnWaiting': 'WAITING FOR DRIVERS',
  'lobby.btnGetReady': 'GET EVERYONE READY',
  'lobby.btnStart': 'START RACE!',
  'lobby.openSeat': 'OPEN SEAT',
  'lobby.waitingDriver': 'Waiting for driver',
  'lobby.emptyJoinHtml': 'Press <kbd>SPACE</kbd> / <kbd>R SHIFT</kbd> / <kbd>A</kbd> to join',
  'lobby.addDriver': '+ ADD DRIVER',
  'lobby.emptySmall': 'P1 keyboard, P2 keyboard or any gamepad. Two human seats max — add AI opponents above.',
  'lobby.host': 'HOST',
  'lobby.ready': 'READY ✓',
  'lobby.notReady': 'NOT READY',
  'lobby.carPreviewAria': '{player} car preview',
  'lobby.lockedIn': 'locked in — waiting on the grid',
  'lobby.tapEdit': 'tap EDIT CAR to change your ride',
  'lobby.editCar': 'EDIT CAR',
  'lobby.readyUp': 'READY UP',
  'lobby.trackLength': '{m} m lap',
  'lobby.surfaceTarmac': 'Tarmac',
  'lobby.surfaceTarmacDirt': 'Tarmac + dirt',
  'lobby.difficulty': '{stars} difficulty',
  'lobby.aiOpponents': 'AI OPPONENTS',
  'lobby.aiAria': 'AI opponents',
  'lobby.fewerAiAria': 'Fewer AI opponents',
  'lobby.moreAiAria': 'More AI opponents',
  'lobby.aiPace': 'PACE',
  'lobby.aiPaceAria': 'AI pace: {level}. Click to change.',
  'lobby.nameAria': 'Driver name for {player}',
  'lobby.nameTitle': 'Click to edit driver name',

  // AI opponents
  'ai.tag': 'AI',
  'ai.level.chill': 'CHILL',
  'ai.level.club': 'CLUB',
  'ai.level.pro': 'PRO',

  // Themes, tracks and surfaces (display only; simulation keeps canonical data)
  'theme.table.label': 'Tabletop',
  'theme.study.label': 'Study',
  'theme.workshop.label': 'Workshop',
  'theme.night.label': 'Midnight',
  'track.rookie-ring.name': 'Rookie Ring',
  'track.rookie-ring.subtitle': 'Sunny tabletop · flowing & friendly',
  'track.rookie-ring.blurb':
    'A big sunny sweep with a long back straight and roomy corners. The perfect place to learn the handbrake.',
  'track.study-hall.name': 'Study Hall',
  'track.study-hall.subtitle': 'Cutting-mat chicane · think fast',
  'track.study-hall.blurb':
    'A much longer lap wraps around a deep infield hairpin bay. Lift, rotate, and get back on the power early.',
  'track.dusty-drawers.name': 'Dusty Drawers',
  'track.dusty-drawers.subtitle': 'Workbench rally · loose gravel drift',
  'track.dusty-drawers.blurb':
    'A long workbench rally with a loose dirt sweeper and a technical infield S-bend. Momentum is everything.',
  'track.midnight-mat.name': 'Midnight Mat',
  'track.midnight-mat.subtitle': 'Neon living room · technical night run',
  'track.midnight-mat.blurb':
    'A sprawling neon lap with infield esses on both sides. Smooth hands and brave handbrake flicks win here.',

  // Garage
  'garage.aria': 'Garage',
  'garage.eyebrow': '{player} · GARAGE',
  'garage.tag': 'COSMETIC ONLY · FAIR & SQUARE',
  'garage.closeAria': 'Close garage',
  'garage.tabsAria': 'Customization categories',
  'garage.previewAria': 'Car preview',
  'garage.topView': 'TOP VIEW',
  'garage.random': 'RANDOMIZE',
  'garage.done': 'SAVE & CLOSE',
  'garage.hintsKb1Html':
    '<span><b>A / D</b> change option</span><span><b>W / S</b> switch tab</span><span><b>R</b> randomize</span><span><b>BACKSPACE</b> save &amp; close</span>',
  'garage.hintsKb2Html':
    '<span><b>← →</b> change option</span><span><b>↑ ↓</b> switch tab</span><span><b>.</b> randomize</span><span><b>BACKSPACE</b> save &amp; close</span>',
  'garage.hintsPadHtml':
    '<span><b>◀ ▶</b> change option</span><span><b>▲ ▼ / LB RB</b> switch tab</span><span><b>Y</b> randomize</span><span><b>B</b> save &amp; close</span>',

  'garage.tab.body.label': 'Body',
  'garage.tab.body.intro':
    'Choose a silhouette. Bodies are pure style — every car shares the same physics footprint.',
  'garage.tab.paint.label': 'Paint',
  'garage.tab.paint.intro': 'Pick the main body colour. Glossy highlights come free.',
  'garage.tab.accent.label': 'Accent',
  'garage.tab.accent.intro': 'Used for stripes, roundels, flashes, wings and roof extras.',
  'garage.tab.decal.label': 'Decals',
  'garage.tab.decal.intro':
    'Add some livery. Stripes sit under the glass; roundels and checkers live on the roof.',
  'garage.tab.spoiler.label': 'Spoiler',
  'garage.tab.spoiler.intro': 'A little rear-end attitude. Purely cosmetic, entirely important.',
  'garage.tab.roof.label': 'Roof',
  'garage.tab.roof.intro': 'Strap something to the roof. It all fits, somehow.',
  'garage.tab.wheels.label': 'Wheels',
  'garage.tab.wheels.intro': 'Tyre and rim flavour for all four corners.',
  'garage.tab.rim.label': 'Rim Color',
  'garage.tab.rim.intro': 'The accent colour inside your wheels.',

  // Car catalog — fallbacks and paints
  'car.fallbackPaint': 'Mystery',
  'car.fallbackBody': 'Special',
  'car.paint.tangerine.name': 'Tangerine',
  'car.paint.cherry.name': 'Cherry',
  'car.paint.sunburst.name': 'Sunburst',
  'car.paint.lime.name': 'Lime',
  'car.paint.mint.name': 'Mint',
  'car.paint.cyan.name': 'Cyan',
  'car.paint.cobalt.name': 'Cobalt',
  'car.paint.violet.name': 'Violet',
  'car.paint.bubblegum.name': 'Bubblegum',
  'car.paint.cream.name': 'Cream',
  'car.paint.graphite.name': 'Graphite',
  'car.paint.pearl.name': 'Pearl',

  // Car catalog — accents
  'car.accent.cream.name': 'Cream',
  'car.accent.ink.name': 'Ink',
  'car.accent.gold.name': 'Gold',
  'car.accent.racing-red.name': 'Racing Red',
  'car.accent.sky.name': 'Sky',
  'car.accent.acid.name': 'Acid',
  'car.accent.hot-pink.name': 'Hot Pink',
  'car.accent.navy.name': 'Navy',
  'car.accent.copper.name': 'Copper',

  // Car catalog — rims
  'car.rim.cream.name': 'Cream',
  'car.rim.gold.name': 'Gold',
  'car.rim.red.name': 'Red',
  'car.rim.cyan.name': 'Cyan',
  'car.rim.white.name': 'White',
  'car.rim.black.name': 'Black',
  'car.rim.lilac.name': 'Lilac',

  // Car catalog — bodies
  'car.body.hatchback.name': 'Hatchback',
  'car.body.hatchback.blurb': 'Plucky, compact, loves a handbrake flick.',
  'car.body.coupe.name': 'Coupe',
  'car.body.coupe.blurb': 'Low, sleek and quick to change direction.',
  'car.body.dune-buggy.name': 'Dune Buggy',
  'car.body.dune-buggy.blurb': 'Exposed wheels, roll cage, zero manners.',
  'car.body.pickup.name': 'Pickup',
  'car.body.pickup.blurb': 'Half workhorse, half hooligan.',
  'car.body.tiny-van.name': 'Tiny Van',
  'car.body.tiny-van.blurb': 'Boxy, tall and deceptively fast.',

  // Car catalog — decals
  'car.decal.clean.name': 'Clean',
  'car.decal.clean.blurb': 'Let the paint do the talking.',
  'car.decal.twin-stripes.name': 'Twin Stripes',
  'car.decal.twin-stripes.blurb': 'Classic street-racer twin bands.',
  'car.decal.offset-stripe.name': 'Offset Stripe',
  'car.decal.offset-stripe.blurb': 'One bold stripe down the driver side.',
  'car.decal.checker-roof.name': 'Checker Roof',
  'car.decal.checker-roof.blurb': 'A little checkered roof motif.',
  'car.decal.number-roundel.name': 'Number Roundel',
  'car.decal.number-roundel.blurb': 'Your player number on a roof roundel.',
  'car.decal.side-flashes.name': 'Side Flashes',
  'car.decal.side-flashes.blurb': 'Racy accent slashes along the flanks.',
  'car.decal.bumble-bands.name': 'Bumble Bands',
  'car.decal.bumble-bands.blurb': 'Bold twin bands over the hood and tail.',

  // Car catalog — spoilers
  'car.spoiler.none.name': 'None',
  'car.spoiler.none.blurb': 'Smooth and slippery.',
  'car.spoiler.ducktail.name': 'Ducktail',
  'car.spoiler.ducktail.blurb': 'A subtle lip on the rear deck.',
  'car.spoiler.rally-wing.name': 'Rally Wing',
  'car.spoiler.rally-wing.blurb': 'A proper wing on sturdy struts.',
  'car.spoiler.big-wing.name': 'Big Wing',
  'car.spoiler.big-wing.blurb': 'Maximum downforce energy.',

  // Car catalog — roof extras
  'car.roof.none.name': 'None',
  'car.roof.none.blurb': 'Keep it light.',
  'car.roof.antenna.name': 'Antenna',
  'car.roof.antenna.blurb': 'A bendy aerial with a bright tip.',
  'car.roof.rally-lights.name': 'Rally Lights',
  'car.roof.rally-lights.blurb': 'Four extra lamps for midnight runs.',
  'car.roof.spare-tire.name': 'Spare Tire',
  'car.roof.spare-tire.blurb': 'A chunky spare strapped on top.',
  'car.roof.roof-box.name': 'Roof Box',
  'car.roof.roof-box.blurb': 'For snacks, spares and questionable decisions.',
  'car.roof.surfboard.name': 'Surfboard',
  'car.roof.surfboard.blurb': 'A tiny board for tiny waves.',

  // Car catalog — wheels
  'car.wheels.street.name': 'Street',
  'car.wheels.street.blurb': 'Chunky street tires.',
  'car.wheels.five-spoke.name': 'Five Spoke',
  'car.wheels.five-spoke.blurb': 'Bright five-spoke rims.',
  'car.wheels.turbofan.name': 'Turbofan',
  'car.wheels.turbofan.blurb': 'Solid aero discs.',
  'car.wheels.rally.name': 'Rally',
  'car.wheels.rally.blurb': 'Knobby gravel tires.',
  'car.wheels.classic.name': 'Classic',
  'car.wheels.classic.blurb': 'Whitewall throwbacks.',

  // Settings
  'settings.aria': 'Settings',
  'settings.closeAria': 'Close settings',
  'settings.eyebrow': 'MAKE IT YOURS',
  'settings.title': 'SETTINGS',
  'settings.master': 'MASTER VOLUME',
  'settings.music': 'MUSIC',
  'settings.sfx': 'ENGINE & EFFECTS',
  'settings.language': 'LANGUAGE',
  'settings.languageAria': 'Language',
  'settings.langEnglish': 'ENGLISH',
  'settings.langFrench': 'FRANÇAIS',
  'settings.fullscreen': 'FULLSCREEN',
  'settings.fullscreenHint': 'Hide the browser chrome. Press F to toggle it anywhere.',
  'settings.shake': 'SCREEN SHAKE',
  'settings.shakeHint': 'Little camera kicks on big bumps and wall taps.',
  'settings.tip':
    'Audio is synthesized live in your browser — engine note, tire squeal, impacts and a tiny synth soundtrack. Settings save automatically on this device.',
  'settings.hint': '↑ ↓ choose · ← → adjust / toggle · A / SPACE confirm · B / ESC close',
  'settings.done': 'DONE',

  // Devices (display labels)
  'device.kb1': 'P1 KEYS',
  'device.kb2': 'P2 KEYS',
  'device.pad': 'PAD {n}',

  // Race HUD + toasts
  'hud.aria': 'Race HUD',
  'hud.lap': 'LAP',
  'hud.wrongWay': '↺ WRONG WAY',
  'hud.minimapAria': 'Race minimap',
  'hud.hintResetHtml': '<kbd>R</kbd> / <kbd>SELECT</kbd> reset car',
  'hud.hintPauseHtml': '<kbd>ESC</kbd> / <kbd>START</kbd> pause',
  'hud.finish': 'FINISH',
  'hud.best': 'BEST {time}',
  'hud.bestNone': 'BEST --:--.--',
  'hud.lapShort': 'L',
  'hud.go': 'GO!',
  'hud.toastLap': 'LAP {lap} · {time}{best}',
  'hud.toastBest': ' · BEST!',
  'hud.toastFinished': '{player} FINISHED {ordinal}!',

  // Pause
  'pause.aria': 'Paused',
  'pause.eyebrow': 'RACE ON HOLD',
  'pause.title': 'PAUSED',
  'pause.resume': 'RESUME',
  'pause.restart': 'RESTART RACE',
  'pause.settings': 'SETTINGS',
  'pause.quit': 'QUIT TO PIT LANE',
  'pause.hint': '↑ ↓ choose · A / SPACE confirm · B / ESC resume',
  'pause.cheatEyebrow': 'CHEAT SHEET',
  'pause.cheatP1Html':
    '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> drive · <kbd>SPACE</kbd> handbrake · <kbd>R</kbd> reset',
  'pause.cheatP2Html':
    '<kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> drive · <kbd>R SHIFT</kbd> handbrake · <kbd>R CTRL</kbd> reset',
  'pause.cheatPadHtml':
    'stick steer · <kbd>RT</kbd> gas · <kbd>LT</kbd> brake/reverse · <kbd>A</kbd>/<kbd>RB</kbd> handbrake',
  'pause.driftTipHtml':
    "<b>DRIFT 101</b> Tap handbrake while turning in, then counter-steer and stay on the gas. Tarmac grips; dirt slides. Finished cars ghost through traffic.",
  'pause.gamepadDisconnected': 'A gamepad was disconnected. Reconnect it, or resume with the keyboard.',

  // Results
  'results.aria': 'Race results',
  'results.eyebrow': '{track} · {laps} {lapWord}{solo}',
  'results.lapSingular': 'LAP',
  'results.lapPlural': 'LAPS',
  'results.soloSuffix': ' · SOLO RUN',
  'results.titleSolo': 'RACE COMPLETE!',
  'results.titleWinner': '{player} WINS!',
  'results.headerPos': 'POS',
  'results.headerDriver': 'DRIVER',
  'results.headerTotal': 'TOTAL TIME',
  'results.headerBest': 'BEST LAP',
  'results.raceAgain': 'RACE AGAIN',
  'results.pitLane': 'PIT LANE',
  'results.title': 'TITLE',
  'results.hintPad': '◀ ▶ choose · A confirm · B pit lane',
  'results.hintKeys': '← → / ↑ ↓ choose · ENTER / SPACE confirm · ESC pit lane',
  'results.dnf': 'DNF',
} as const;

export type TranslationKey = keyof typeof en;
export type Catalog = Record<TranslationKey, string>;

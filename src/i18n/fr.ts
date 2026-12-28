import type { Catalog } from './en';

/**
 * French catalog. Typed as `Catalog`, so adding an English key without its
 * French counterpart fails `tsc --noEmit`.
 */
export const fr: Catalog = {
  // Document metadata
  'meta.title': 'Bolide Club — Course drift locale sur canapé',
  'meta.description':
    'Bolide Club — un jeu de course drift local en vue de dessus pour 1 à 2 joueurs sur canapé, avec de minuscules voitures personnalisables et des adversaires IA.',

  // Top-right tools
  'tools.muteAria': 'Couper le son',
  'tools.unmuteAria': 'Rétablir le son',
  'tools.muteTitle': 'Couper le son (M)',
  'tools.unmuteTitle': 'Rétablir le son (M)',
  'tools.fullscreenAria': 'Passer en plein écran',
  'tools.exitFullscreenAria': 'Quitter le plein écran',
  'tools.fullscreenTitle': 'Plein écran (F)',
  'tools.exitFullscreenTitle': 'Quitter le plein écran (F)',
  'tools.settingsAria': 'Paramètres',
  'tools.settingsTitle': 'Son, langue et plein écran',

  // Title screen
  'title.aria': 'Écran titre',
  'title.eyebrow': 'COURSE LOCALE DE POURSUITE · 1–2 JOUEURS + IA',
  'title.tagline': 'UN ÉCRAN · UN CANAPÉ · ZÉRO PITIÉ',
  'title.kicker': 'MINI VOITURES. GROS DRIFTS.',
  'title.blurb':
    'Des voitures de poche, des coups de frein à main et la trajectoire la plus rapide autour de la table de la cuisine. Personnalisez votre bolide, puis réglez ça roue contre roue.',
  'title.start': 'DÉMARRER',
  'title.startHintHtml':
    'appuyez sur <kbd>ESPACE</kbd> / <kbd>ENTRÉE</kbd> / manette <kbd>A</kbd> — ou cliquez',
  'title.badgePlayers': '1–2 JOUEURS + IA',
  'title.badgeCamera': 'CAMÉRA SUIVEUSE',
  'title.badgeCircuits': '4 GRANDS CIRCUITS',
  'title.controlsAria': 'Commandes',
  'title.ctrlP1Who': 'P1 · CLAVIER',
  'title.ctrlP1KeysHtml':
    '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> conduire</span><span><kbd>ESPACE</kbd> frein à main</span><span><kbd>R</kbd> réinitialiser</span>',
  'title.ctrlP2Who': 'P2 · CLAVIER',
  'title.ctrlP2KeysHtml':
    '<span><kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> conduire</span><span><kbd>MAJ D.</kbd> frein à main</span><span><kbd>CTRL D.</kbd> réinitialiser</span>',
  'title.ctrlPadsWho': 'MANETTES · PLACE LIBRE',
  'title.ctrlPadsKeysHtml':
    '<span>stick diriger · <kbd>RT</kbd> accélérer · <kbd>LT</kbd> freiner</span><span><kbd>A</kbd>/<kbd>RB</kbd> frein à main · <kbd>SELECT</kbd> réinitialiser</span><span>toute manette prend P1 ou P2</span>',
  'title.footLeft': 'Pensé pour deux pilotes sur le canapé · sons de synthèse · aucun téléchargement',
  'title.footRight': 'ASTUCE : TAPEZ LE FREIN À MAIN, NE LE MAINTENEZ PAS',

  // Lobby / pit lane
  'lobby.aria': 'Stand de départ',
  'lobby.tag': 'STAND',
  'lobby.joinHintHtml':
    'REJOINDRE : <kbd>ESPACE</kbd> clavier P1 · <kbd>MAJ D.</kbd> clavier P2 · manette <kbd>A</kbd> — deux places seulement',
  'lobby.joinBoth': 'PLACES COMPLÈTES — PRÉPAREZ-VOUS À PILOTER !',
  'lobby.joinPrefix': 'REJOINDRE :',
  'lobby.joinKb1Html': '<kbd>ESPACE</kbd> clavier P1',
  'lobby.joinKb2Html': '<kbd>MAJ D.</kbd> clavier P2',
  'lobby.joinPadHtml': 'manette <kbd>A</kbd>',
  'lobby.trackAria': 'Choix du circuit',
  'lobby.prevTrackAria': 'Circuit précédent',
  'lobby.nextTrackAria': 'Circuit suivant',
  'lobby.minimapAria': 'Mini-carte du circuit',
  'lobby.laps': 'TOURS',
  'lobby.lapsAria': 'Nombre de tours',
  'lobby.fewerLapsAria': 'Moins de tours',
  'lobby.moreLapsAria': 'Plus de tours',
  'lobby.hostKeyKb': 'HÔTE : Q/E CIRCUIT · Z/X TOURS\nC/V IA · R RYTHME',
  'lobby.hostKeyPad': 'HÔTE : LB/RB CIRCUIT · Y TOURS\n◀ ▶ IA · ▲ ▼ RYTHME',
  'lobby.hostJoinCompact': 'REJOINDRE : ESPACE / MAJ D. / MANETTE A',
  'lobby.playersAria': 'Joueurs',
  'lobby.footEditHtml': '<kbd>A</kbd>/<kbd>ESPACE</kbd>/<kbd>ENTRÉE</kbd> modifier la voiture',
  'lobby.footReadyHtml': '<kbd>START</kbd>/<kbd>ENTRÉE</kbd>/<kbd>MAJ D.</kbd> prêt',
  'lobby.footLeaveHtml': '<kbd>B</kbd>/<kbd>RETOUR ARRIÈRE</kbd> quitter la place',
  'lobby.btnWaiting': 'EN ATTENTE DE PILOTES',
  'lobby.btnGetReady': 'TOUS LES PILOTES PRÊTS ?',
  'lobby.btnStart': 'LANCER LA COURSE !',
  'lobby.openSeat': 'PLACE LIBRE',
  'lobby.waitingDriver': "En attente d'un pilote",
  'lobby.emptyJoinHtml': 'Appuyez sur <kbd>ESPACE</kbd> / <kbd>MAJ D.</kbd> / <kbd>A</kbd> pour rejoindre',
  'lobby.addDriver': '+ AJOUTER UN PILOTE',
  'lobby.emptySmall':
    "Clavier P1, clavier P2 ou n'importe quelle manette. Deux places humaines maximum — ajoutez des adversaires IA ci-dessus.",
  'lobby.host': 'HÔTE',
  'lobby.ready': 'PRÊT ✓',
  'lobby.notReady': 'PAS PRÊT',
  'lobby.carPreviewAria': 'Aperçu de la voiture {player}',
  'lobby.lockedIn': 'verrouillé — en attente sur la grille',
  'lobby.tapEdit': 'touchez MODIFIER pour changer de bolide',
  'lobby.editCar': 'MODIFIER',
  'lobby.readyUp': 'JE SUIS PRÊT',
  'lobby.trackLength': '{m} m par tour',
  'lobby.surfaceTarmac': 'Bitume',
  'lobby.surfaceTarmacDirt': 'Bitume + terre',
  'lobby.difficulty': '{stars} difficulté',
  'lobby.aiOpponents': 'ADVERSAIRES IA',
  'lobby.aiAria': 'Adversaires IA',
  'lobby.fewerAiAria': "Moins d'adversaires IA",
  'lobby.moreAiAria': "Plus d'adversaires IA",
  'lobby.aiPace': 'RYTHME',
  'lobby.aiPaceAria': 'Rythme des IA : {level}. Cliquer pour changer.',
  'lobby.nameAria': 'Nom du pilote {player}',
  'lobby.nameTitle': 'Cliquer pour modifier le nom du pilote',

  // AI opponents
  'ai.tag': 'IA',
  'ai.level.chill': 'COOL',
  'ai.level.club': 'CLUB',
  'ai.level.pro': 'EXPERT',

  // Themes, tracks and surfaces
  'theme.table.label': 'Table',
  'theme.study.label': 'Bureau',
  'theme.workshop.label': 'Atelier',
  'theme.night.label': 'Minuit',
  'track.rookie-ring.name': 'Anneau Rookie',
  'track.rookie-ring.subtitle': 'Table ensoleillée · fluide et accessible',
  'track.rookie-ring.blurb':
    "Une grande courbe ensoleillée avec une longue ligne droite et des virages spacieux. L'endroit idéal pour apprendre le frein à main.",
  'track.study-hall.name': "Salle d'étude",
  'track.study-hall.subtitle': 'Chicane sur tapis de découpe · réfléchissez vite',
  'track.study-hall.blurb':
    "Un tour beaucoup plus long s'enroule autour d'une profonde baie en épingle. Relâchez, pivotez et remettez les gaz tôt.",
  'track.dusty-drawers.name': 'Tiroirs poussiéreux',
  'track.dusty-drawers.subtitle': "Rallye d'établi · drift sur gravier meuble",
  'track.dusty-drawers.blurb':
    "Un long rallye sur l'établi avec un virage en terre meuble et une S technique au centre. L'élan fait tout.",
  'track.midnight-mat.name': 'Tapis de minuit',
  'track.midnight-mat.subtitle': 'Salon néon · course nocturne technique',
  'track.midnight-mat.blurb':
    'Une vaste boucle néon avec des esses des deux côtés. Des mains douces et de courageux coups de frein à main font la différence.',

  // Garage
  'garage.aria': 'Garage',
  'garage.eyebrow': '{player} · GARAGE',
  'garage.tag': 'ESTHÉTIQUE UNIQUEMENT · ÉGALITÉ PARFAITE',
  'garage.closeAria': 'Fermer le garage',
  'garage.tabsAria': 'Catégories de personnalisation',
  'garage.previewAria': 'Aperçu de la voiture',
  'garage.topView': 'VUE DE DESSUS',
  'garage.random': 'AU HASARD',
  'garage.done': 'ENREGISTRER',
  'garage.hintsKb1Html':
    "<span><b>A / D</b> changer l'option</span><span><b>W / S</b> changer d'onglet</span><span><b>R</b> au hasard</span><span><b>RETOUR ARRIÈRE</b> enregistrer et fermer</span>",
  'garage.hintsKb2Html':
    "<span><b>← →</b> changer l'option</span><span><b>↑ ↓</b> changer d'onglet</span><span><b>.</b> au hasard</span><span><b>RETOUR ARRIÈRE</b> enregistrer et fermer</span>",
  'garage.hintsPadHtml':
    "<span><b>◀ ▶</b> changer l'option</span><span><b>▲ ▼ / LB RB</b> changer d'onglet</span><span><b>Y</b> au hasard</span><span><b>B</b> enregistrer et fermer</span>",

  'garage.tab.body.label': 'Carrosserie',
  'garage.tab.body.intro':
    'Choisissez une silhouette. La carrosserie est purement esthétique — toutes les voitures partagent la même empreinte physique.',
  'garage.tab.paint.label': 'Peinture',
  'garage.tab.paint.intro': 'Choisissez la couleur principale. Les reflets brillants sont offerts.',
  'garage.tab.accent.label': 'Accent',
  'garage.tab.accent.intro':
    'Utilisé pour les bandes, les numéros, les éclairs, les ailerons et les accessoires de toit.',
  'garage.tab.decal.label': 'Autocollants',
  'garage.tab.decal.intro':
    "Ajoutez une livrée. Les bandes passent sous les vitres ; les numéros et damiers vont sur le toit.",
  'garage.tab.spoiler.label': 'Aileron',
  'garage.tab.spoiler.intro': "Un peu d'attitude à l'arrière. Purement esthétique, entièrement essentiel.",
  'garage.tab.roof.label': 'Toit',
  'garage.tab.roof.intro': 'Attachez quelque chose sur le toit. Tout rentre, allez savoir comment.',
  'garage.tab.wheels.label': 'Roues',
  'garage.tab.wheels.intro': 'Le style des pneus et des jantes aux quatre coins.',
  'garage.tab.rim.label': 'Jantes',
  'garage.tab.rim.intro': "La couleur d'accent à l'intérieur des jantes.",

  // Car catalog — fallbacks and paints
  'car.fallbackPaint': 'Mystère',
  'car.fallbackBody': 'Spécial',
  'car.paint.tangerine.name': 'Mandarine',
  'car.paint.cherry.name': 'Cerise',
  'car.paint.sunburst.name': 'Soleil',
  'car.paint.lime.name': 'Citron vert',
  'car.paint.mint.name': 'Menthe',
  'car.paint.cyan.name': 'Cyan',
  'car.paint.cobalt.name': 'Cobalt',
  'car.paint.violet.name': 'Violet',
  'car.paint.bubblegum.name': 'Bubble-gum',
  'car.paint.cream.name': 'Crème',
  'car.paint.graphite.name': 'Graphite',
  'car.paint.pearl.name': 'Perle',

  // Car catalog — accents
  'car.accent.cream.name': 'Crème',
  'car.accent.ink.name': 'Encre',
  'car.accent.gold.name': 'Or',
  'car.accent.racing-red.name': 'Rouge course',
  'car.accent.sky.name': 'Ciel',
  'car.accent.acid.name': 'Acide',
  'car.accent.hot-pink.name': 'Rose vif',
  'car.accent.navy.name': 'Marine',
  'car.accent.copper.name': 'Cuivre',

  // Car catalog — rims
  'car.rim.cream.name': 'Crème',
  'car.rim.gold.name': 'Or',
  'car.rim.red.name': 'Rouge',
  'car.rim.cyan.name': 'Cyan',
  'car.rim.white.name': 'Blanc',
  'car.rim.black.name': 'Noir',
  'car.rim.lilac.name': 'Lilas',

  // Car catalog — bodies
  'car.body.hatchback.name': 'Compacte',
  'car.body.hatchback.blurb': 'Petite, vive et friande de coups de frein à main.',
  'car.body.coupe.name': 'Coupé',
  'car.body.coupe.blurb': 'Basse, élancée et rapide à changer de cap.',
  'car.body.dune-buggy.name': 'Buggy',
  'car.body.dune-buggy.blurb': 'Roues apparentes, arceau, zéro manière.',
  'car.body.pickup.name': 'Pick-up',
  'car.body.pickup.blurb': 'Moitié bourrin de travail, moitié voyou.',
  'car.body.tiny-van.name': 'Mini-fourgon',
  'car.body.tiny-van.blurb': 'Carré, haut et faussement lent.',

  // Car catalog — decals
  'car.decal.clean.name': 'Épurée',
  'car.decal.clean.blurb': 'Laissez la peinture parler.',
  'car.decal.twin-stripes.name': 'Bandes jumelles',
  'car.decal.twin-stripes.blurb': 'Les classiques bandes jumelles de course de rue.',
  'car.decal.offset-stripe.name': 'Bande décalée',
  'car.decal.offset-stripe.blurb': 'Une bande audacieuse côté conducteur.',
  'car.decal.checker-roof.name': 'Damier de toit',
  'car.decal.checker-roof.blurb': 'Un petit motif damier sur le toit.',
  'car.decal.number-roundel.name': 'Numéro cerclé',
  'car.decal.number-roundel.blurb': 'Votre numéro de joueur dans une pastille sur le toit.',
  'car.decal.side-flashes.name': 'Éclairs latéraux',
  'car.decal.side-flashes.blurb': "Des éclats d'accent sportifs le long des flancs.",
  'car.decal.bumble-bands.name': 'Bandes bourdon',
  'car.decal.bumble-bands.blurb': "Deux bandes audacieuses sur le capot et l'arrière.",

  // Car catalog — spoilers
  'car.spoiler.none.name': 'Aucun',
  'car.spoiler.none.blurb': 'Lisse et profilé.',
  'car.spoiler.ducktail.name': 'Becquet',
  'car.spoiler.ducktail.blurb': 'Une discrète lèvre sur le coffre.',
  'car.spoiler.rally-wing.name': 'Aileron rallye',
  'car.spoiler.rally-wing.blurb': 'Un vrai aileron sur des supports solides.',
  'car.spoiler.big-wing.name': 'Grand aileron',
  'car.spoiler.big-wing.blurb': "Un maximum d'appui aérodynamique.",

  // Car catalog — roof extras
  'car.roof.none.name': 'Aucun',
  'car.roof.none.blurb': 'Gardez la ligne.',
  'car.roof.antenna.name': 'Antenne',
  'car.roof.antenna.blurb': "Une antenne souple à l'embout coloré.",
  'car.roof.rally-lights.name': 'Phares de rallye',
  'car.roof.rally-lights.blurb': 'Quatre phares supplémentaires pour les virées nocturnes.',
  'car.roof.spare-tire.name': 'Roue de secours',
  'car.roof.spare-tire.blurb': 'Une roue de secours trapue sanglée sur le toit.',
  'car.roof.roof-box.name': 'Coffre de toit',
  'car.roof.roof-box.blurb': 'Pour les snacks, les pièces et les décisions douteuses.',
  'car.roof.surfboard.name': 'Planche de surf',
  'car.roof.surfboard.blurb': 'Une mini-planche pour de mini-vagues.',

  // Car catalog — wheels
  'car.wheels.street.name': 'Route',
  'car.wheels.street.blurb': 'Des pneus route trapus.',
  'car.wheels.five-spoke.name': 'Cinq branches',
  'car.wheels.five-spoke.blurb': 'Des jantes brillantes à cinq branches.',
  'car.wheels.turbofan.name': 'Turbofan',
  'car.wheels.turbofan.blurb': 'Des disques aérodynamiques pleins.',
  'car.wheels.rally.name': 'Rallye',
  'car.wheels.rally.blurb': 'Des pneus à crampons pour le gravier.',
  'car.wheels.classic.name': 'Classique',
  'car.wheels.classic.blurb': 'Des flancs blancs rétro.',

  // Settings
  'settings.aria': 'Paramètres',
  'settings.closeAria': 'Fermer les paramètres',
  'settings.eyebrow': 'À VOTRE FAÇON',
  'settings.title': 'PARAMÈTRES',
  'settings.master': 'VOLUME GÉNÉRAL',
  'settings.music': 'MUSIQUE',
  'settings.sfx': 'MOTEUR ET EFFETS',
  'settings.language': 'LANGUE',
  'settings.languageAria': 'Langue',
  'settings.langEnglish': 'ENGLISH',
  'settings.langFrench': 'FRANÇAIS',
  'settings.fullscreen': 'PLEIN ÉCRAN',
  'settings.fullscreenHint': 'Masquez la barre du navigateur. Appuyez sur F pour basculer à tout moment.',
  'settings.shake': "SECOUSSE D'ÉCRAN",
  'settings.shakeHint': 'De petits coups de caméra sur les gros chocs et les frottements contre les murs.',
  'settings.tip':
    "Le son est synthétisé en direct dans votre navigateur — moteur, crissements, impacts et une petite bande-son synthé. Les paramètres sont enregistrés automatiquement sur cet appareil.",
  'settings.hint': '↑ ↓ choisir · ← → régler / basculer · A / ESPACE valider · B / ÉCHAP fermer',
  'settings.done': 'TERMINÉ',

  // Devices
  'device.kb1': 'CLAVIER P1',
  'device.kb2': 'CLAVIER P2',
  'device.pad': 'MANETTE {n}',

  // Race HUD + toasts
  'hud.aria': 'Interface de course',
  'hud.lap': 'TOUR',
  'hud.wrongWay': '↺ MAUVAIS SENS',
  'hud.minimapAria': 'Mini-carte de la course',
  'hud.hintResetHtml': '<kbd>R</kbd> / <kbd>SELECT</kbd> réinitialiser',
  'hud.hintPauseHtml': '<kbd>ÉCHAP</kbd> / <kbd>START</kbd> pause',
  'hud.finish': 'ARRIVÉE',
  'hud.best': 'MEILLEUR {time}',
  'hud.bestNone': 'MEILLEUR --:--.--',
  'hud.lapShort': 'T',
  'hud.go': 'GO !',
  'hud.toastLap': 'TOUR {lap} · {time}{best}',
  'hud.toastBest': ' · MEILLEUR !',
  'hud.toastFinished': '{player} TERMINE {ordinal} !',

  // Pause
  'pause.aria': 'En pause',
  'pause.eyebrow': 'COURSE EN PAUSE',
  'pause.title': 'PAUSE',
  'pause.resume': 'REPRENDRE',
  'pause.restart': 'RECOMMENCER',
  'pause.settings': 'PARAMÈTRES',
  'pause.quit': 'RETOUR AU STAND',
  'pause.hint': '↑ ↓ choisir · A / ESPACE valider · B / ÉCHAP reprendre',
  'pause.cheatEyebrow': 'MÉMO',
  'pause.cheatP1Html':
    '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> conduire · <kbd>ESPACE</kbd> frein à main · <kbd>R</kbd> réinitialiser',
  'pause.cheatP2Html':
    '<kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> conduire · <kbd>MAJ D.</kbd> frein à main · <kbd>CTRL D.</kbd> réinitialiser',
  'pause.cheatPadHtml':
    'stick diriger · <kbd>RT</kbd> accélérer · <kbd>LT</kbd> freiner/reculer · <kbd>A</kbd>/<kbd>RB</kbd> frein à main',
  'pause.driftTipHtml':
    "<b>DRIFT 101</b> Tapez le frein à main en entrant dans le virage, puis contre-braquez et gardez l'accélérateur. Le bitume accroche ; la terre glisse. Les voitures arrivées traversent les autres.",
  'pause.gamepadDisconnected':
    'Une manette a été déconnectée. Reconnectez-la ou reprenez au clavier.',

  // Results
  'results.aria': 'Résultats de la course',
  'results.eyebrow': '{track} · {laps} {lapWord}{solo}',
  'results.lapSingular': 'TOUR',
  'results.lapPlural': 'TOURS',
  'results.soloSuffix': ' · COURSE EN SOLO',
  'results.titleSolo': 'COURSE TERMINÉE !',
  'results.titleWinner': "{player} S'IMPOSE !",
  'results.headerPos': 'POS',
  'results.headerDriver': 'PILOTE',
  'results.headerTotal': 'TEMPS TOTAL',
  'results.headerBest': 'MEILLEUR TOUR',
  'results.raceAgain': 'REJOUER',
  'results.pitLane': 'STAND',
  'results.title': 'ACCUEIL',
  'results.hintPad': '◀ ▶ choisir · A valider · B stand',
  'results.hintKeys': '← → / ↑ ↓ choisir · ENTRÉE / ESPACE valider · ÉCHAP stand',
  'results.dnf': 'ABANDON',
};

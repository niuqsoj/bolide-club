import { AudioEngine, DEFAULT_AUDIO_SETTINGS, type AudioSettings, type EngineUpdate, type MusicMode } from './core/audio';
import { InputManager, type DeviceSnapshot } from './core/input';
import { clamp, escapeHtml, formatTime, lerp } from './core/math';
import {
  AI_DRIVERS,
  DEFAULT_CONFIGS,
  DEFAULT_NAMES,
  GARAGE_TABS,
  MAX_AI,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  PAINTS,
  PLAYERS,
  cloneConfig,
  racerTheme,
  randomConfig,
  sanitizeConfig,
  sanitizePlayerName,
  type CarConfig,
  type GarageTabDef,
} from './content/cars';
import { applyStaticTranslations } from './i18n/dom';
import { detectLocale, normalizeLocale, setLocale, t, type Locale, type TranslationKey } from './i18n';
import {
  carDisplayName,
  displayOrdinal,
  itemDisplayBlurb,
  itemDisplayName,
  tabDisplayIntro,
  tabDisplayLabel,
  themeDisplayLabel,
  trackDisplayBlurb,
  trackDisplayName,
  trackDisplaySubtitle,
  type CarItemKind,
} from './i18n/content';
import {
  AI_LEVELS,
  FIXED_DT,
  RaceSession,
  isAiLevel,
  type AiLevel,
  type RaceResultRow,
  type RacerSpec,
} from './sim/race';
import { EMPTY_INPUT, TUNING, type CarInput } from './sim/physics';
import { getTrack, TRACKS } from './sim/track';
import { FollowCamera, cameraPanX } from './render/camera';
import { Renderer } from './render/renderer';
import { drawCarShowcase, drawTrackMiniMap, THEME_META } from './render/scene';

const SAVE_KEY = 'bolide-club-save-v1';
const LAP_OPTIONS = [1, 2, 3, 5];

function emptySeats(): (LobbyPlayer | null)[] {
  return Array.from({ length: MAX_PLAYERS }, () => null);
}

interface LobbyPlayer {
  slot: number;
  deviceId: string;
  ready: boolean;
  config: CarConfig;
}

interface SaveData {
  configs: CarConfig[];
  names: string[];
  audio: AudioSettings;
  shake: boolean;
  locale: Locale;
}

type AppMode = 'title' | 'lobby' | 'race' | 'results';
type PauseAction = 'resume' | 'restart' | 'settings' | 'quit';
type ResultsAction = 'rematch' | 'lobby' | 'title';

const PAUSE_ACTIONS: PauseAction[] = ['resume', 'restart', 'settings', 'quit'];
const RESULTS_ACTIONS: ResultsAction[] = ['rematch', 'lobby', 'title'];

function $<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

interface HudCardRefs {
  root: HTMLElement;
  pos: HTMLElement;
  lap: HTMLElement;
  best: HTMLElement;
}

export class App {
  private readonly app = $<HTMLElement>('app');
  private readonly canvas = $<HTMLCanvasElement>('game-canvas');
  private readonly input: InputManager;
  private readonly renderer: Renderer;
  private readonly audio = new AudioEngine();
  private readonly camera = new FollowCamera();
  private cameraSession: RaceSession | null = null;

  // Save data
  private configs: CarConfig[];
  private names: string[];
  private audioSettings: AudioSettings;
  private screenShake: boolean;
  private locale: Locale;

  // Fullscreen (state always reflects the real browser state)
  private fullscreenSupported = false;
  private lastFullscreenExitAt = -Infinity;

  // High-level state
  private mode: AppMode = 'title';
  private players: (LobbyPlayer | null)[] = emptySeats();
  private trackIndex = 0;
  private laps = 2;
  private aiCount = MAX_AI;
  private aiLevel: AiLevel = 'club';
  private race: RaceSession | null = null;
  private attract: RaceSession;
  private attractResetTimer = 0;

  private paused = false;
  private pauseFocus = 0;
  private pauseNote: TranslationKey | '' = '';
  private resultsFocus = 0;
  private garage: { slot: number; tab: number; opt: number } | null = null;
  private garageRepeat = { dir: 0, hold: 0, next: 0 };
  private lastGarageTab = 0;
  private settingsOpen = false;
  private settingsFocus = 0;

  // Loop / perf
  private acc = 0;
  private alpha = 0;
  private lastTime = 0;
  private raf = 0;
  private fps = 60;
  private frameMs = 16.7;
  private perfTime = 0;
  private perfFrames = 0;
  private frameTimes: number[] = [];
  private simTick = 0;
  private debugOpen = false;

  // Race live state
  private hudCards: HudCardRefs[] = [];
  private lastCountdownNum = -1;
  private lastPhase: 'countdown' | 'racing' | 'done' = 'countdown';
  private prevLaps: number[] = [];
  private prevFinished: boolean[] = [];
  private impactCooldown = 0;
  private countdownHideTimer = 0;
  private toastTimer = 0;
  private debugAccum = 0;

  // DOM refs
  private readonly btnMute = $<HTMLButtonElement>('btn-mute');
  private readonly btnFullscreen = $<HTMLButtonElement>('btn-fullscreen');
  private readonly btnSettings = $<HTMLButtonElement>('btn-settings');
  private readonly screenTitle = $<HTMLElement>('screen-title');
  private readonly btnStart = $<HTMLButtonElement>('btn-start');
  private readonly screenLobby = $<HTMLElement>('screen-lobby');
  private readonly lobbyJoinHint = $<HTMLElement>('lobby-join-hint');
  private readonly trackPrev = $<HTMLButtonElement>('track-prev');
  private readonly trackNext = $<HTMLButtonElement>('track-next');
  private readonly lobbyMinimap = $<HTMLCanvasElement>('lobby-minimap');
  private readonly themeTag = $<HTMLElement>('track-theme-tag');
  private readonly trackSubtitle = $<HTMLElement>('track-subtitle');
  private readonly trackName = $<HTMLElement>('track-name');
  private readonly trackBlurb = $<HTMLElement>('track-blurb');
  private readonly trackLength = $<HTMLElement>('track-length');
  private readonly trackSurface = $<HTMLElement>('track-surface');
  private readonly trackDifficulty = $<HTMLElement>('track-difficulty');
  private readonly trackPips = $<HTMLElement>('track-pips');
  private readonly lapsMinus = $<HTMLButtonElement>('laps-minus');
  private readonly lapsPlus = $<HTMLButtonElement>('laps-plus');
  private readonly lapsValue = $<HTMLElement>('laps-value');
  private readonly aiMinus = $<HTMLButtonElement>('ai-minus');
  private readonly aiPlus = $<HTMLButtonElement>('ai-plus');
  private readonly aiCountValue = $<HTMLElement>('ai-count');
  private readonly aiLevelBtn = $<HTMLButtonElement>('ai-level');
  private readonly aiLevelValue = $<HTMLElement>('ai-level-value');
  private readonly lobbyPlayers = $<HTMLElement>('lobby-players');
  private readonly btnStartRace = $<HTMLButtonElement>('btn-start-race');
  private readonly hostKeyHint = $<HTMLElement>('host-key-hint');
  private readonly hud = $<HTMLElement>('hud');
  private readonly hudTrack = $<HTMLElement>('hud-track');
  private readonly hudLap = $<HTMLElement>('hud-lap');
  private readonly hudTime = $<HTMLElement>('hud-time');
  private readonly wrongWay = $<HTMLElement>('wrong-way');
  private readonly hudCardsEl = $<HTMLElement>('hud-cards');
  private readonly hudMinimap = $<HTMLCanvasElement>('hud-minimap');
  private readonly countdownEl = $<HTMLElement>('countdown');
  private readonly raceToast = $<HTMLElement>('race-toast');
  private readonly resultsOverlay = $<HTMLElement>('results-overlay');
  private readonly resultsEyebrow = $<HTMLElement>('results-eyebrow');
  private readonly resultsTitle = $<HTMLElement>('results-title');
  private readonly resultsRows = $<HTMLElement>('results-rows');
  private readonly resultsActions = $<HTMLElement>('results-actions');
  private readonly resultsHint = $<HTMLElement>('results-hint');
  private readonly pauseOverlay = $<HTMLElement>('pause-overlay');
  private readonly pauseNoteEl = $<HTMLElement>('pause-note');
  private readonly pauseActions = $<HTMLElement>('pause-actions');
  private readonly pauseHint = $<HTMLElement>('pause-hint');
  private readonly garageModal = $<HTMLElement>('garage-modal');
  private readonly garageEyebrow = $<HTMLElement>('garage-eyebrow');
  private readonly garageTitle = $<HTMLElement>('garage-title');
  private readonly garageTabs = $<HTMLElement>('garage-tabs');
  private readonly garagePreviewCanvas = $<HTMLCanvasElement>('garage-preview-canvas');
  private readonly garageSlotDot = $<HTMLElement>('garage-slot-dot');
  private readonly garageDevice = $<HTMLElement>('garage-device');
  private readonly garageTabDesc = $<HTMLElement>('garage-tab-desc');
  private readonly garageOptions = $<HTMLElement>('garage-options');
  private readonly garageHints = $<HTMLElement>('garage-hints');
  private readonly garageCloseBtn = $<HTMLButtonElement>('garage-close-btn');
  private readonly garageRandom = $<HTMLButtonElement>('garage-random');
  private readonly garageDone = $<HTMLButtonElement>('garage-done');
  private readonly settingsModal = $<HTMLElement>('settings-modal');
  private readonly settingsClose = $<HTMLButtonElement>('settings-close');
  private readonly settingsDone = $<HTMLButtonElement>('settings-done');
  private readonly settingsFullscreen = $<HTMLButtonElement>('set-fullscreen');
  private readonly setMaster = $<HTMLInputElement>('set-master');
  private readonly setMusic = $<HTMLInputElement>('set-music');
  private readonly setSfx = $<HTMLInputElement>('set-sfx');
  private readonly setShake = $<HTMLInputElement>('set-shake');
  private readonly setMasterOut = $<HTMLOutputElement>('set-master-out');
  private readonly setMusicOut = $<HTMLOutputElement>('set-music-out');
  private readonly setSfxOut = $<HTMLOutputElement>('set-sfx-out');
  private readonly debugPanel = $<HTMLElement>('debug-panel');

  constructor() {
    const saved = this.loadSave();
    this.configs = saved.configs;
    this.names = saved.names;
    this.audioSettings = saved.audio;
    this.screenShake = saved.shake;
    this.locale = saved.locale;
    setLocale(this.locale);

    this.input = new InputManager(window);
    this.renderer = new Renderer(this.canvas);
    this.attract = this.createAttract();
    this.audio.applySettings(this.audioSettings);

    this.setupFullscreen();
    this.bindUi();
    this.applyLocaleUi();
    this.setupDebug();
    this.applyModeUi();
    this.audio.setMusicMode('title');

    window.addEventListener('resize', this.onResize);
    // The first user gesture wakes the Web Audio context.
    window.addEventListener('pointerdown', this.onFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', this.onFirstGesture, { capture: true });

    this.installTestApi();
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // -------------------------------------------------------------------------
  // Persistence
  // -------------------------------------------------------------------------
  private loadSave(): SaveData {
    const fallback: SaveData = {
      configs: DEFAULT_CONFIGS.map(cloneConfig),
      names: DEFAULT_NAMES.slice(),
      audio: { ...DEFAULT_AUDIO_SETTINGS },
      shake: true,
      locale: detectLocale(),
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SaveData> | null;
      const configs = fallback.configs.map((fb, i) => sanitizeConfig(parsed?.configs?.[i], fb));
      const names = fallback.names.map((fb, i) => sanitizePlayerName(parsed?.names?.[i], fb));
      const a = (parsed?.audio ?? {}) as Partial<AudioSettings>;
      const unit = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : fb);
      return {
        configs,
        names,
        audio: {
          master: unit(a.master, fallback.audio.master),
          music: unit(a.music, fallback.audio.music),
          sfx: unit(a.sfx, fallback.audio.sfx),
          muted: typeof a.muted === 'boolean' ? a.muted : false,
        },
        shake: typeof parsed?.shake === 'boolean' ? parsed.shake : true,
        // Saves written before localization have no locale: use the browser preference.
        locale: normalizeLocale(parsed?.locale) ?? fallback.locale,
      };
    } catch {
      return fallback;
    }
  }

  private persist(): void {
    const data: SaveData = {
      configs: this.configs,
      names: this.names,
      audio: this.audioSettings,
      shake: this.screenShake,
      locale: this.locale,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Private mode or quota exceeded: the game still works in memory.
    }
  }

  // -------------------------------------------------------------------------
  // Audio plumbing
  // -------------------------------------------------------------------------
  private ensureAudio(): void {
    if (this.audio.isUnlocked) {
      this.audio.tickUnlock();
      return;
    }
    void this.audio.unlock().then(() => {
      this.audio.applySettings(this.audioSettings);
      this.audio.setMusicMode(this.currentMusicMode());
      this.audio.setPaused(this.paused);
    });
  }

  private currentMusicMode(): MusicMode {
    switch (this.mode) {
      case 'title':
        return 'title';
      case 'lobby':
        return 'lobby';
      case 'race':
        return 'race';
      default:
        return 'results';
    }
  }

  private onFirstGesture = (): void => {
    this.ensureAudio();
  };

  private applyAudioSettings(): void {
    this.audio.applySettings(this.audioSettings);
    this.persist();
  }

  private toggleMute(): void {
    this.ensureAudio();
    this.audioSettings.muted = !this.audioSettings.muted;
    this.applyAudioSettings();
    this.updateMuteUi();
    if (!this.audioSettings.muted) this.audio.ui('move');
  }

  private updateMuteUi(): void {
    this.btnMute.classList.toggle('is-muted', this.audioSettings.muted);
    this.btnMute.setAttribute('aria-label', t(this.audioSettings.muted ? 'tools.unmuteAria' : 'tools.muteAria'));
    this.btnMute.title = t(this.audioSettings.muted ? 'tools.unmuteTitle' : 'tools.muteTitle');
  }

  // -------------------------------------------------------------------------
  // Locale + fullscreen
  // -------------------------------------------------------------------------
  private updateLanguageUi(): void {
    this.settingsModal.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
      const active = btn.dataset.locale === this.locale;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  private changeLocale(locale: Locale): void {
    if (locale === this.locale) return;
    this.locale = locale;
    this.persist();
    this.applyLocaleUi();
    this.audio.ui('move');
  }

  /** Re-translate static markup and every currently mounted dynamic screen. */
  private applyLocaleUi(): void {
    setLocale(this.locale);
    document.documentElement.lang = this.locale;
    applyStaticTranslations(document);
    this.updateMuteUi();
    this.updateLanguageUi();
    this.updateFullscreenUi();
    this.applyAudioSliders();
    if (this.mode === 'lobby') this.renderLobby();
    if (this.garage) this.renderGarage();
    if (this.race && (this.mode === 'race' || this.mode === 'results')) {
      this.refreshRaceLabels();
      if (this.mode === 'results') this.buildResults(this.race);
    }
    if (this.paused) this.pauseNoteEl.textContent = this.pauseNote ? t(this.pauseNote) : '';
  }

  private isFullscreen(): boolean {
    return document.fullscreenElement === document.documentElement;
  }

  private setupFullscreen(): void {
    this.fullscreenSupported =
      document.fullscreenEnabled === true &&
      typeof document.documentElement.requestFullscreen === 'function' &&
      typeof document.exitFullscreen === 'function';
    this.btnFullscreen.classList.toggle('hidden', !this.fullscreenSupported);
    this.settingsFullscreen.classList.toggle('hidden', !this.fullscreenSupported);
    if (this.fullscreenSupported) {
      document.addEventListener('fullscreenchange', this.onFullscreenChange);
      window.addEventListener('keydown', this.onFullscreenKey);
    }
    this.updateFullscreenUi();
  }

  private toggleFullscreen(): void {
    if (!this.fullscreenSupported) return;
    try {
      if (this.isFullscreen()) {
        void document.exitFullscreen().catch(() => this.updateFullscreenUi());
      } else if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen().catch(() => this.updateFullscreenUi());
      }
    } catch {
      this.updateFullscreenUi();
    }
  }

  private onFullscreenChange = (): void => {
    if (!this.isFullscreen()) this.lastFullscreenExitAt = performance.now();
    this.updateFullscreenUi();
  };

  private onFullscreenKey = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target) {
      if (target.isContentEditable || target.tagName === 'TEXTAREA') return;
      if (target.tagName === 'INPUT') {
        const type = (target as HTMLInputElement).type;
        if (type !== 'range' && type !== 'checkbox' && type !== 'radio' && type !== 'button') return;
      }
    }
    e.preventDefault();
    this.toggleFullscreen();
  };

  private escapeExitedFullscreen(): boolean {
    return performance.now() - this.lastFullscreenExitAt < 350;
  }

  private updateFullscreenUi(): void {
    const on = this.isFullscreen();
    this.btnFullscreen.classList.toggle('is-fullscreen', on);
    this.btnFullscreen.setAttribute('aria-label', t(on ? 'tools.exitFullscreenAria' : 'tools.fullscreenAria'));
    this.btnFullscreen.title = t(on ? 'tools.exitFullscreenTitle' : 'tools.fullscreenTitle');
    this.settingsFullscreen.setAttribute('aria-checked', String(on));
  }

  private applyAudioSliders(): void {
    const toPct = (v: number) => Math.round(v * 100);
    this.setMaster.value = String(toPct(this.audioSettings.master));
    this.setMusic.value = String(toPct(this.audioSettings.music));
    this.setSfx.value = String(toPct(this.audioSettings.sfx));
    this.setMasterOut.textContent = `${toPct(this.audioSettings.master)}%`;
    this.setMusicOut.textContent = `${toPct(this.audioSettings.music)}%`;
    this.setSfxOut.textContent = `${toPct(this.audioSettings.sfx)}%`;
    this.setShake.checked = this.screenShake;
  }

  private updateEnginesAudio(): void {
    if (this.mode !== 'race' || !this.race || this.paused || this.settingsOpen) {
      this.audio.updateEngines([]);
      return;
    }
    const view = this.camera.view(this.race);
    const updates: EngineUpdate[] = this.race.racers.map((r) => ({
      id: r.id,
      slot: r.slot,
      isAI: r.isAI,
      speedFrac: r.speed / 335,
      load: r.engineLoad,
      throttle: r.throttle,
      skid: Math.max(r.skidRear, r.skidFront * 0.5) * (r.speed > 50 ? 1 : 0),
      rough: r.rough,
      pan: cameraPanX(view, r.x),
      active: this.race!.phase !== 'done',
      finished: r.finished,
    }));
    this.audio.updateEngines(updates);
  }

  // -------------------------------------------------------------------------
  // UI wiring
  // -------------------------------------------------------------------------
  private bindUi(): void {
    this.btnStart.addEventListener('click', () => {
      this.ensureAudio();
      this.audio.ui('confirm');
      this.enterLobby('kb1');
    });
    this.btnMute.addEventListener('click', () => this.toggleMute());
    this.btnFullscreen.addEventListener('click', () => {
      this.ensureAudio();
      this.btnFullscreen.blur();
      this.toggleFullscreen();
    });
    this.btnSettings.addEventListener('click', () => this.openSettings());

    this.trackPrev.addEventListener('click', () => this.changeTrack(-1));
    this.trackNext.addEventListener('click', () => this.changeTrack(1));
    this.lapsMinus.addEventListener('click', () => this.changeLaps(-1));
    this.lapsPlus.addEventListener('click', () => this.changeLaps(1));
    this.aiMinus.addEventListener('click', () => {
      this.aiMinus.blur();
      this.changeAiCount(-1);
    });
    this.aiPlus.addEventListener('click', () => {
      this.aiPlus.blur();
      this.changeAiCount(1);
    });
    this.aiLevelBtn.addEventListener('click', () => {
      this.aiLevelBtn.blur();
      this.cycleAiLevel(1);
    });

    // Inline driver-name editing on lobby seat cards.
    this.lobbyPlayers.addEventListener('focusin', (e) => {
      const target = e.target;
      if (target instanceof HTMLInputElement && target.classList.contains('pc-name-input')) {
        target.dataset.origName = target.value;
      }
    });
    this.lobbyPlayers.addEventListener('keydown', (e) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement) || !target.classList.contains('pc-name-input')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        target.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        target.value = target.dataset.origName ?? target.value;
        target.blur();
      }
    });
    this.lobbyPlayers.addEventListener('focusout', (e) => {
      const target = e.target;
      if (target instanceof HTMLInputElement && target.classList.contains('pc-name-input')) {
        this.commitNameInput(target);
      }
    });

    this.lobbyPlayers.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!target) return;
      (target as HTMLButtonElement).blur();
      const slot = Number(target.dataset.slot);
      const action = target.dataset.action;
      if (action === 'edit') {
        this.ensureAudio();
        this.audio.ui('confirm');
        this.openGarage(slot);
      } else if (action === 'ready') {
        this.ensureAudio();
        this.handleReadyPress(slot);
      }
    });

    this.btnStartRace.addEventListener('click', () => {
      if (this.canStartRace()) {
        this.ensureAudio();
        this.audio.ui('confirm');
        this.startRace();
      } else {
        this.audio.ui('error');
      }
    });

    // Garage mouse/touch logic
    this.garageTabs.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.g-tab');
      if (!btn || !this.garage) return;
      const idx = Number(btn.dataset.tabIndex);
      if (Number.isFinite(idx) && idx !== this.garage.tab) {
        this.switchGarageTab(idx, true);
      }
    });
    this.garageOptions.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.g-option');
      if (!btn || !this.garage) return;
      const idx = Number(btn.dataset.optionIndex);
      if (!Number.isFinite(idx)) return;
      const tab = GARAGE_TABS[this.garage.tab];
      this.setGarageOption(idx, tab, true);
    });
    this.garageCloseBtn.addEventListener('click', () => this.closeGarage(true));
    this.garageDone.addEventListener('click', () => this.closeGarage(true));
    this.garageRandom.addEventListener('click', () => this.randomizeGarage(false));
    this.garageModal.addEventListener('pointerdown', (e) => {
      if (e.target === this.garageModal) this.closeGarage(true);
    });

    // Results button delegation
    this.resultsActions.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action as ResultsAction;
      if (RESULTS_ACTIONS.includes(action)) this.doResultsAction(action);
    });

    // Pause menu click
    this.pauseActions.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action as PauseAction;
      if (PAUSE_ACTIONS.includes(action)) {
        const idx = PAUSE_ACTIONS.indexOf(action);
        this.pauseFocus = idx;
        this.updatePauseFocus();
        this.doPauseAction(action);
      }
    });

    // Settings
    const bindSlider = (
      el: HTMLInputElement,
      out: HTMLOutputElement,
      key: 'master' | 'music' | 'sfx',
    ) => {
      el.addEventListener('input', () => {
        const pct = Number(el.value);
        this.audioSettings[key] = clamp(pct / 100, 0, 1);
        out.textContent = `${Math.round(pct)}%`;
        this.audio.applySettings(this.audioSettings);
        this.persist();
      });
    };
    bindSlider(this.setMaster, this.setMasterOut, 'master');
    bindSlider(this.setMusic, this.setMusicOut, 'music');
    bindSlider(this.setSfx, this.setSfxOut, 'sfx');
    this.setShake.addEventListener('change', () => {
      this.screenShake = this.setShake.checked;
      this.persist();
    });
    this.settingsModal.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.blur();
        const locale = normalizeLocale(btn.dataset.locale);
        if (locale) this.changeLocale(locale);
      });
    });
    this.settingsFullscreen.addEventListener('click', () => {
      this.ensureAudio();
      this.settingsFullscreen.blur();
      this.toggleFullscreen();
    });
    this.settingsClose.addEventListener('click', () => this.closeSettings());
    this.settingsDone.addEventListener('click', () => this.closeSettings());
    this.settingsModal.addEventListener('pointerdown', (e) => {
      if (e.target === this.settingsModal) this.closeSettings();
    });
  }

  private onResize = (): void => {
    this.renderer.resize();
    this.updateCamera(0);
    if (this.mode === 'lobby' && !this.garage) this.renderLobby();
    if (this.garage) this.renderGarage();
  };

  // -------------------------------------------------------------------------
  // Mode & screen management
  // -------------------------------------------------------------------------
  private applyModeUi(): void {
    this.app.dataset.mode = this.mode;
    this.screenTitle.classList.toggle('hidden', this.mode !== 'title');
    this.screenLobby.classList.toggle('hidden', this.mode !== 'lobby');
    this.hud.classList.toggle('hidden', this.mode !== 'race');
    if (this.mode !== 'race') this.wrongWay.classList.add('hidden');
  }

  private hideOverlays(): void {
    this.resultsOverlay.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.garageModal.classList.add('hidden');
    this.settingsModal.classList.add('hidden');
    this.settingsOpen = false;
  }

  private enterTitle(): void {
    this.mode = 'title';
    this.paused = false;
    this.garage = null;
    this.players = emptySeats();
    this.aiCount = MAX_AI;
    this.aiLevel = 'club';
    this.hideOverlays();
    this.audio.setPaused(false);
    this.audio.setMusicMode('title');
    this.audio.silenceEngines();
    this.applyModeUi();
    this.countdownEl.classList.add('hidden');
    this.raceToast.classList.remove('show');
    this.attract = this.createAttract();
    this.attractResetTimer = 0;
    this.acc = 0;
    this.input.clearPressedEdges();
  }

  private createAttract(): RaceSession {
    // Six-car AI demo pack: the two cover cars plus the four AI drivers.
    const specs: RacerSpec[] = [];
    PLAYERS.forEach((theme, i) => {
      specs.push({
        slot: i,
        deviceId: `demo-${i}`,
        config: cloneConfig(DEFAULT_CONFIGS[i]),
        name: theme.name,
        isAI: true,
      });
    });
    AI_DRIVERS.forEach((driver, i) => {
      specs.push({
        slot: MAX_PLAYERS + i,
        deviceId: `demo-ai-${i}`,
        config: cloneConfig(driver.config),
        name: driver.name,
        isAI: true,
      });
    });
    const session = new RaceSession({ track: getTrack(0), laps: 2, racers: specs, demo: true, countdown: false });
    const demoSpeed = [194, 197, 192, 196, 193, 198];
    session.racers.forEach((r, i) => (r.autopilotSpeed = demoSpeed[i % demoSpeed.length]));
    return session;
  }

  private enterLobby(deviceId: string | null): void {
    this.mode = 'lobby';
    this.paused = false;
    this.garage = null;
    this.players = emptySeats();
    this.hideOverlays();
    this.audio.setPaused(false);
    this.audio.setMusicMode('lobby');
    this.audio.silenceEngines();
    this.acc = 0;
    if (deviceId) this.joinPlayer(deviceId);
    this.applyModeUi();
    this.renderLobby();
    this.input.clearPressedEdges();
  }

  private joinPlayer(deviceId: string): boolean {
    if (this.players.some((p) => p?.deviceId === deviceId)) return false;
    const dev = this.input.get(deviceId);
    if (!dev || !dev.connected) return false;
    const slot = this.players.findIndex((p) => p === null);
    if (slot < 0) return false;
    this.players[slot] = {
      slot,
      deviceId,
      ready: false,
      config: cloneConfig(this.configs[slot]),
    };
    return true;
  }

  private joinedPlayers(): LobbyPlayer[] {
    return this.players.filter((p): p is LobbyPlayer => p !== null);
  }

  private hostSlot(): number {
    return this.players.findIndex((p) => p !== null);
  }

  private allReady(): boolean {
    const joined = this.joinedPlayers();
    return joined.length > 0 && joined.every((p) => p.ready);
  }

  private canStartRace(): boolean {
    return this.mode === 'lobby' && !this.garage && this.allReady();
  }

  private leavePlayer(slot: number): void {
    if (!this.players[slot]) return;
    this.players[slot] = null;
    if (this.garage?.slot === slot) {
      this.garage = null;
      this.garageModal.classList.add('hidden');
    }
    if (this.joinedPlayers().length === 0) {
      this.enterTitle();
      return;
    }
    this.renderLobby();
    this.input.clearPressedEdges();
  }

  private handleReadyPress(slot: number): void {
    const p = this.players[slot];
    if (!p) return;
    const host = this.hostSlot();
    if (slot === host && p.ready && this.allReady() && !this.garage) {
      this.audio.ui('confirm');
      this.startRace();
      return;
    }
    p.ready = !p.ready;
    this.audio.ui(p.ready ? 'ready' : 'back');
    this.renderLobby();
  }

  private changeTrack(delta: number): void {
    if (this.garage) return;
    this.trackIndex = (this.trackIndex + delta + TRACKS.length) % TRACKS.length;
    const host = this.players[this.hostSlot()];
    if (host) host.ready = false;
    this.audio.ui('move');
    this.renderLobby();
  }

  private changeLaps(delta: number): void {
    if (this.garage) return;
    const idx = LAP_OPTIONS.indexOf(this.laps);
    const next = LAP_OPTIONS[(Math.max(0, idx) + delta + LAP_OPTIONS.length) % LAP_OPTIONS.length];
    this.laps = next;
    const host = this.players[this.hostSlot()];
    if (host) host.ready = false;
    this.audio.ui('move');
    this.renderLobby();
  }

  private changeAiCount(delta: number): void {
    if (this.garage) return;
    const next = clamp(this.aiCount + delta, 0, MAX_AI);
    if (next === this.aiCount) return;
    this.aiCount = next;
    const host = this.players[this.hostSlot()];
    if (host) host.ready = false;
    this.audio.ui('move');
    this.renderLobby();
  }

  private cycleAiLevel(delta: number): void {
    if (this.garage || this.aiCount <= 0) return;
    const idx = Math.max(0, AI_LEVELS.indexOf(this.aiLevel));
    this.aiLevel = AI_LEVELS[(idx + delta + AI_LEVELS.length) % AI_LEVELS.length];
    const host = this.players[this.hostSlot()];
    if (host) host.ready = false;
    this.audio.ui('move');
    this.renderLobby();
  }

  private commitNameInput(input: HTMLInputElement): void {
    const slot = Number(input.dataset.nameSlot);
    if (slot !== 0 && slot !== 1) return;
    const next = sanitizePlayerName(input.value, DEFAULT_NAMES[slot]);
    input.value = next;
    if (this.names[slot] !== next) {
      this.names[slot] = next;
      this.persist();
    }
  }

  private deviceLabel(deviceId: string): string {
    if (deviceId === 'kb1') return t('device.kb1');
    if (deviceId === 'kb2') return t('device.kb2');
    const pad = /^pad(\d+)$/.exec(deviceId);
    if (pad) return t('device.pad', { n: Number(pad[1]) + 1 });
    return deviceId.toUpperCase();
  }

  private renderLobby(): void {
    if (this.mode !== 'lobby') return;
    const track = getTrack(this.trackIndex);
    const meta = THEME_META[track.def.theme];
    const host = this.hostSlot();
    const hostDev = host >= 0 ? this.input.get(this.players[host]!.deviceId) : undefined;
    const allReady = this.allReady();

    const themeLabel = themeDisplayLabel(track.def.theme, meta.label);
    this.trackName.textContent = trackDisplayName(track.def);
    this.trackSubtitle.textContent = trackDisplaySubtitle(track.def).toUpperCase();
    this.trackBlurb.textContent = trackDisplayBlurb(track.def);
    this.themeTag.textContent = themeLabel.toUpperCase();
    this.trackLength.textContent = t('lobby.trackLength', { m: Math.round(track.length / 9.5) });
    const hasDirt = track.surfaces.includes('dirt');
    this.trackSurface.textContent = hasDirt ? t('lobby.surfaceTarmacDirt') : t('lobby.surfaceTarmac');
    this.trackDifficulty.textContent = t('lobby.difficulty', {
      stars: `${'★'.repeat(track.def.difficulty)}${'☆'.repeat(4 - track.def.difficulty)}`,
    });
    this.trackPips.innerHTML = TRACKS.map((_, i) => `<span class="track-pip ${i === this.trackIndex ? 'is-active' : ''}"></span>`).join('');
    this.lapsValue.textContent = String(this.laps);
    this.aiCountValue.textContent = String(this.aiCount);
    this.aiMinus.disabled = this.aiCount <= 0;
    this.aiPlus.disabled = this.aiCount >= MAX_AI;
    const aiLevelLabel = t(`ai.level.${this.aiLevel}` as TranslationKey).toUpperCase();
    this.aiLevelBtn.classList.toggle('hidden', this.aiCount <= 0);
    if (this.aiCount > 0) {
      this.aiLevelValue.textContent = aiLevelLabel;
      const paceAria = t('lobby.aiPaceAria', { level: aiLevelLabel });
      this.aiLevelBtn.setAttribute('aria-label', paceAria);
      this.aiLevelBtn.title = paceAria;
    }
    this.hostKeyHint.textContent =
      host >= 0
        ? hostDev?.kind === 'gamepad'
          ? t('lobby.hostKeyPad')
          : t('lobby.hostKeyKb')
        : t('lobby.hostJoinCompact');

    const joined = this.joinedPlayers();
    const seated = new Set(joined.map((p) => p.deviceId));
    if (joined.length >= MAX_PLAYERS) {
      this.lobbyJoinHint.innerHTML = t('lobby.joinBoth');
    } else {
      const prompts: string[] = [];
      if (!seated.has('kb1')) prompts.push(t('lobby.joinKb1Html'));
      if (!seated.has('kb2')) prompts.push(t('lobby.joinKb2Html'));
      prompts.push(t('lobby.joinPadHtml'));
      this.lobbyJoinHint.innerHTML = `${t('lobby.joinPrefix')} ${prompts.join(' · ')}`;
    }

    this.lobbyPlayers.innerHTML = this.players
      .map((player, slot) => {
        const theme = PLAYERS[slot];
        const commonStyle = `--pc:${theme.color};--pc-soft:${theme.soft}`;
        if (!player) {
          return `
            <article class="player-card is-empty" style="${commonStyle}" data-slot="${slot}">
              <div class="pc-top">
                <span class="slot-pill">${theme.name}</span>
                <span class="chip">${t('lobby.openSeat')}</span>
              </div>
              <div class="pc-preview">
                <div class="pc-empty-art">+</div>
              </div>
              <div class="pc-body">
                <div class="pc-name" style="color:rgba(255,245,223,.72)">${t('lobby.waitingDriver')}</div>
                <div class="pc-meta">${t('lobby.emptyJoinHtml')}</div>
              </div>
              <div class="empty-join">
                <span class="big-join">${t('lobby.addDriver')}</span>
                <small>${t('lobby.emptySmall')}</small>
              </div>
            </article>`;
        }
        const isHost = slot === host;
        const devLabel = this.deviceLabel(player.deviceId);
        const driverName = this.names[slot] ?? DEFAULT_NAMES[slot];
        return `
          <article class="player-card is-joined ${isHost ? 'is-host' : ''} ${player.ready ? 'is-ready' : ''}" style="${commonStyle}" data-slot="${slot}">
            <div class="pc-top">
              <span class="slot-pill">${theme.name}</span>
              ${isHost ? `<span class="chip host">${t('lobby.host')}</span>` : ''}
              ${player.ready ? `<span class="chip ready">${t('lobby.ready')}</span>` : `<span class="chip">${t('lobby.notReady')}</span>`}
            </div>
            <div class="pc-preview">
              <canvas class="pc-canvas" data-preview-slot="${slot}" aria-label="${escapeHtml(t('lobby.carPreviewAria', { player: driverName }))}"></canvas>
            </div>
            <div class="pc-body">
              <input class="pc-name-input" type="text" maxlength="${MAX_NAME_LENGTH}" value="${escapeHtml(driverName)}" data-name-slot="${slot}" aria-label="${escapeHtml(t('lobby.nameAria', { player: theme.name }))}" title="${escapeHtml(t('lobby.nameTitle'))}" spellcheck="false" autocomplete="off" />
              <div class="pc-car-name">${escapeHtml(carDisplayName(player.config))}</div>
              <div class="pc-meta"><span class="dev-chip">${devLabel}</span><span>${player.ready ? t('lobby.lockedIn') : t('lobby.tapEdit')}</span></div>
            </div>
            <div class="pc-actions">
              <button class="btn btn-card-edit" type="button" data-action="edit" data-slot="${slot}">${t('lobby.editCar')}</button>
              <button class="btn ${player.ready ? 'btn-ready-on' : 'btn-card-ready'}" type="button" data-action="ready" data-slot="${slot}">${player.ready ? t('lobby.ready') : t('lobby.readyUp')}</button>
            </div>
          </article>`;
      })
      .join('');

    this.btnStartRace.disabled = !allReady;
    this.btnStartRace.classList.toggle('is-ready', allReady);
    this.btnStartRace.textContent = allReady
      ? t('lobby.btnStart')
      : this.joinedPlayers().length === 0
        ? t('lobby.btnWaiting')
        : t('lobby.btnGetReady');

    // Previews and minimap (call after the markup is in the DOM).
    drawTrackMiniMap(this.lobbyMinimap, track);
    for (const canvas of Array.from(this.lobbyPlayers.querySelectorAll<HTMLCanvasElement>('.pc-canvas'))) {
      const slot = Number(canvas.dataset.previewSlot);
      const p = this.players[slot];
      if (!p) continue;
      drawCarShowcase(canvas, p.config, slot, {
        glow: PLAYERS[slot].color,
        angle: -0.24,
        wheelAngle: 0.2,
        scale: 0.98,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Garage
  // -------------------------------------------------------------------------
  private openGarage(slot: number): void {
    const player = this.players[slot];
    if (!player) return;
    const tab = clamp(this.lastGarageTab, 0, GARAGE_TABS.length - 1);
    this.garage = { slot, tab, opt: player.config[GARAGE_TABS[tab].field] };
    this.garageRepeat = { dir: 0, hold: 0, next: 0.36 };
    this.garageModal.classList.remove('hidden');
    this.renderGarage();
    this.input.clearPressedEdges();
  }

  private closeGarage(playSound: boolean): void {
    if (!this.garage) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && this.garageModal.contains(active)) active.blur();
    this.lastGarageTab = this.garage.tab;
    this.garage = null;
    this.garageModal.classList.add('hidden');
    if (playSound) this.audio.ui('back');
    this.persist();
    this.renderLobby();
    this.input.clearPressedEdges();
  }

  private garagePlayer(): LobbyPlayer | null {
    if (!this.garage) return null;
    return this.players[this.garage.slot];
  }

  private switchGarageTab(tabIndex: number, playSound = true): void {
    if (!this.garage) return;
    const p = this.garagePlayer();
    if (!p) return;
    const len = GARAGE_TABS.length;
    this.garage.tab = ((tabIndex % len) + len) % len;
    const tab = GARAGE_TABS[this.garage.tab];
    this.garage.opt = p.config[tab.field];
    this.garageRepeat = { dir: 0, hold: 0, next: 0.36 };
    if (playSound) this.audio.ui('move');
    this.renderGarage();
  }

  private setGarageOption(index: number, tab: GarageTabDef, playSound = true): void {
    if (!this.garage) return;
    const p = this.garagePlayer();
    if (!p) return;
    const len = tab.items.length;
    const value = ((index % len) + len) % len;
    const field = tab.field;
    if (p.config[field] === value) return;
    (p.config as unknown as Record<string, number>)[field] = value;
    this.garage.opt = value;
    this.configs[p.slot] = cloneConfig(p.config);
    this.persist();
    if (playSound) this.audio.ui('move');
    this.renderGarage();
  }

  private cycleGarageOption(delta: number): void {
    if (!this.garage) return;
    const p = this.garagePlayer();
    if (!p) return;
    const tab = GARAGE_TABS[this.garage.tab];
    const cur = p.config[tab.field] as number;
    this.setGarageOption(cur + delta, tab, true);
  }

  private randomizeGarage(playSound = true): void {
    if (!this.garage) return;
    const p = this.garagePlayer();
    if (!p) return;
    const next = randomConfig(Math.random, p.config);
    // Make sure the randomiser actually changes something noticeable.
    if (
      next.body === p.config.body &&
      next.paint === p.config.paint &&
      next.accent === p.config.accent &&
      next.decal === p.config.decal &&
      next.spoiler === p.config.spoiler &&
      next.roof === p.config.roof
    ) {
      next.paint = (p.config.paint + 1 + Math.floor(Math.random() * (PAINTS.length - 1))) % PAINTS.length;
    }
    p.config = next;
    this.configs[p.slot] = cloneConfig(next);
    this.garage.opt = next[GARAGE_TABS[this.garage.tab].field];
    this.persist();
    if (playSound) this.audio.ui('random');
    this.renderGarage();
  }

  private updateGarageInput(dt: number): void {
    const g = this.garage;
    if (!g) return;
    const p = this.garagePlayer();
    if (!p) {
      this.closeGarage(false);
      return;
    }
    const dev = this.input.get(p.deviceId);
    if (!dev || !dev.connected) {
      this.leavePlayer(p.slot);
      return;
    }

    if ((this.input.keyPressed('Escape') && !this.escapeExitedFullscreen()) || dev.pressed.back) {
      this.closeGarage(true);
      return;
    }

    let handled = false;

    if (dev.pressed.shoulderL || dev.pressed.up) {
      this.switchGarageTab(g.tab - 1);
      handled = true;
    } else if (dev.pressed.shoulderR || dev.pressed.down) {
      this.switchGarageTab(g.tab + 1);
      handled = true;
    }
    if (handled) return;

    // Randomize is on the "alt" action: Y on a gamepad, R for P1 keys, "." for P2 keys.
    if (dev.pressed.alt) {
      this.randomizeGarage(true);
      return;
    }

    const pressedDir = (dev.pressed.right ? 1 : 0) - (dev.pressed.left ? 1 : 0);
    const heldDir = (dev.held.right ? 1 : 0) - (dev.held.left ? 1 : 0);
    let step = 0;
    if (pressedDir !== 0) {
      step = pressedDir;
      this.garageRepeat.dir = pressedDir;
      this.garageRepeat.hold = 0;
      this.garageRepeat.next = 0.36;
    } else if (heldDir !== 0 && heldDir === this.garageRepeat.dir) {
      this.garageRepeat.hold += dt;
      this.garageRepeat.next -= dt;
      if (this.garageRepeat.hold > 0.36 && this.garageRepeat.next <= 0) {
        step = heldDir;
        this.garageRepeat.next = 0.085;
      }
    } else {
      this.garageRepeat.dir = heldDir;
      this.garageRepeat.hold = 0;
      this.garageRepeat.next = 0.36;
    }
    if (step !== 0) {
      this.cycleGarageOption(step);
    }
  }

  private garageHintsFor(dev: DeviceSnapshot | undefined): string {
    if (!dev || dev.kind === 'gamepad') return t('garage.hintsPadHtml');
    if (dev.id === 'kb2') return t('garage.hintsKb2Html');
    return t('garage.hintsKb1Html');
  }

  private renderGarage(): void {
    const g = this.garage;
    if (!g) return;
    const p = this.garagePlayer();
    if (!p) return;
    const slot = p.slot;
    const theme = PLAYERS[slot];
    const cfg = p.config;
    const dev = this.input.get(p.deviceId);
    const tab = GARAGE_TABS[g.tab];
    const kind = tab.id as CarItemKind;
    const curIdx = cfg[tab.field] as number;
    const curItem = tab.items[curIdx];
    const curName = itemDisplayName(kind, curItem);
    const curBlurb = itemDisplayBlurb(kind, curItem);

    const driverName = (this.names[slot] ?? DEFAULT_NAMES[slot]).toUpperCase();
    this.garageEyebrow.textContent = t('garage.eyebrow', { player: driverName });
    this.garageTitle.textContent = carDisplayName(cfg);
    this.garageSlotDot.style.background = theme.color;
    this.garageDevice.textContent = this.deviceLabel(p.deviceId);
    this.garageHints.innerHTML = this.garageHintsFor(dev);

    // Left tab list
    this.garageTabs.innerHTML = GARAGE_TABS.map((entry, i) => {
      const value = entry.items[cfg[entry.field] as number];
      const dot = value?.color ? `<i class="gt-dot" style="background:${value.color}"></i>` : '';
      return `<button class="g-tab ${i === g.tab ? 'is-active' : ''}" type="button" data-tab-index="${i}">
        <span class="gt-num">${String(i + 1).padStart(2, '0')}</span><span>${tabDisplayLabel(entry)}</span>${dot}
      </button>`;
    }).join('');

    // Description line
    this.garageTabDesc.innerHTML = `<span class="gtab-kicker">${tabDisplayLabel(tab).toUpperCase()} ${curIdx + 1}/${tab.items.length}</span>${tabDisplayIntro(tab)} <b>${curName}</b>${curBlurb ? ` — ${curBlurb}` : ''}`;

    // Options
    const colorTab = tab.kind === 'color' || tab.kind === 'rim';
    this.garageOptions.className = `garage-options ${colorTab ? 'cols-3' : ''}`;
    this.garageOptions.innerHTML = tab.items
      .map((item, i) => {
        const selected = i === curIdx;
        const swatch = item.color
          ? `<span class="opt-swatch" style="--sw:${item.color}"></span>`
          : `<span class="opt-index">${String(i + 1).padStart(2, '0')}</span>`;
        const name = itemDisplayName(kind, item);
        const blurb = itemDisplayBlurb(kind, item);
        return `<button class="g-option ${colorTab ? 'opt-color' : ''} ${selected ? 'is-selected' : ''}" type="button" data-option-index="${i}" aria-pressed="${selected}">
          ${swatch}
          <span class="opt-text"><b>${name}</b>${blurb ? `<small>${blurb}</small>` : ''}</span>
          <span class="opt-check">✓</span>
        </button>`;
      })
      .join('');

    // Restore scroll position of tabs / keep selected option visible
    const activeTab = this.garageTabs.querySelector<HTMLElement>('.g-tab.is-active');
    if (activeTab) activeTab.scrollIntoView({ block: 'nearest' });

    // Big preview
    drawCarShowcase(this.garagePreviewCanvas, cfg, slot, {
      glow: theme.color,
      angle: -0.34,
      wheelAngle: 0.28,
      scale: 1.06,
    });
  }

  // -------------------------------------------------------------------------
  // Settings modal
  // -------------------------------------------------------------------------
  private openSettings(): void {
    if (this.settingsOpen) return;
    this.ensureAudio();
    this.settingsOpen = true;
    this.settingsFocus = 0;
    this.applyAudioSliders();
    this.updateLanguageUi();
    this.updateFullscreenUi();
    this.updateSettingsFocus();
    this.settingsModal.classList.remove('hidden');
    this.audio.ui('confirm');
    this.input.clearPressedEdges();
  }

  private closeSettings(): void {
    if (!this.settingsOpen) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && this.settingsModal.contains(active)) active.blur();
    this.settingsOpen = false;
    this.settingsModal.classList.add('hidden');
    this.applyAudioSettings();
    if (this.mode === 'race' && this.paused) this.audio.setPaused(true);
    this.audio.ui('back');
    this.input.clearPressedEdges();
  }

  /** Devices that can drive the settings modal right now (host first). */
  private settingsDevices(): DeviceSnapshot[] {
    if (this.mode === 'race' || this.mode === 'results') return this.menuDevices();
    if (this.mode === 'lobby') {
      const host = this.hostSlot();
      const ordered = this.joinedPlayers().sort((a, b) => (a.slot === host ? -1 : b.slot === host ? 1 : a.slot - b.slot));
      return ordered.map((p) => this.input.get(p.deviceId)).filter((d): d is DeviceSnapshot => !!d && d.connected);
    }
    return this.input.devices().filter((d) => d.connected);
  }

  /** Visible settings controls in DOM/keyboard order; unsupported fullscreen is skipped. */
  private settingControls(): HTMLElement[] {
    return Array.from(this.settingsModal.querySelectorAll<HTMLElement>('[data-setting]')).filter(
      (el) => !el.classList.contains('hidden'),
    );
  }

  private focusedSettingId(): string {
    const controls = this.settingControls();
    if (controls.length === 0) return 'done';
    this.settingsFocus = clamp(this.settingsFocus, 0, controls.length - 1);
    return controls[this.settingsFocus].dataset.setting ?? 'master';
  }

  private updateSettingsFocus(): void {
    const controls = this.settingControls();
    this.settingsFocus = clamp(this.settingsFocus, 0, Math.max(0, controls.length - 1));
    controls.forEach((el, i) => el.classList.toggle('is-focused', i === this.settingsFocus));
  }

  /** Adjust or activate the setting at the given focus index. */
  private adjustSetting(index: number, delta: number): void {
    const controls = this.settingControls();
    const el = controls[index];
    if (!el) return;
    const id = el.dataset.setting;
    const sliders = [
      { id: 'master', el: this.setMaster, out: this.setMasterOut, key: 'master' as const },
      { id: 'music', el: this.setMusic, out: this.setMusicOut, key: 'music' as const },
      { id: 'sfx', el: this.setSfx, out: this.setSfxOut, key: 'sfx' as const },
    ];
    const slider = sliders.find((s) => s.id === id);
    if (slider) {
      const pct = clamp(Number(slider.el.value) + delta * 5, 0, 100);
      slider.el.value = String(pct);
      slider.out.textContent = `${pct}%`;
      this.audioSettings[slider.key] = pct / 100;
      this.audio.applySettings(this.audioSettings);
      this.persist();
      this.audio.ui('move');
      return;
    }
    if (id === 'language' && delta !== 0) {
      this.changeLocale(this.locale === 'en' ? 'fr' : 'en');
    } else if (id === 'fullscreen' && delta !== 0) {
      this.toggleFullscreen();
    } else if (id === 'shake' && delta !== 0) {
      this.screenShake = !this.screenShake;
      this.setShake.checked = this.screenShake;
      this.persist();
      this.audio.ui('move');
    }
  }

  private updateSettingsInput(): void {
    const devs = this.settingsDevices();
    const esc = this.input.keyPressed('Escape');
    if ((esc && !this.escapeExitedFullscreen()) || devs.some((d) => d.pressed.back)) {
      this.closeSettings();
      return;
    }
    let moved = 0;
    let handled = false;
    for (const dev of devs) {
      if (handled) break;
      if (dev.pressed.up) {
        moved = -1;
        handled = true;
      } else if (dev.pressed.down) {
        moved = 1;
        handled = true;
      } else if (dev.pressed.left) {
        this.adjustSetting(this.settingsFocus, -1);
        handled = true;
      } else if (dev.pressed.right) {
        this.adjustSetting(this.settingsFocus, 1);
        handled = true;
      } else if (dev.pressed.confirm) {
        const id = this.focusedSettingId();
        if (id === 'done') {
          this.audio.ui('confirm');
          this.closeSettings();
        } else if (id === 'language' || id === 'fullscreen' || id === 'shake') {
          this.adjustSetting(this.settingsFocus, 1);
        } else {
          this.audio.ui('move');
        }
        handled = true;
      }
    }
    if (moved !== 0) {
      const n = Math.max(1, this.settingControls().length);
      this.settingsFocus = (this.settingsFocus + moved + n) % n;
      this.audio.ui('move');
      this.updateSettingsFocus();
    }
  }

  // -------------------------------------------------------------------------
  // Race lifecycle
  // -------------------------------------------------------------------------
  private buildRaceSpecs(): RacerSpec[] {
    const specs: RacerSpec[] = [];
    for (const p of this.joinedPlayers()) {
      specs.push({
        slot: p.slot,
        deviceId: p.deviceId,
        config: cloneConfig(p.config),
        name: this.names[p.slot] ?? DEFAULT_NAMES[p.slot],
        isAI: false,
      });
    }
    for (let i = 0; i < this.aiCount; i++) {
      const driver = AI_DRIVERS[i];
      if (!driver) break;
      specs.push({
        slot: MAX_PLAYERS + i,
        deviceId: `ai-${i}`,
        config: cloneConfig(driver.config),
        name: driver.name,
        isAI: true,
        aiLevel: this.aiLevel,
      });
    }
    return specs;
  }

  private startRace(): void {
    const specs = this.buildRaceSpecs();
    if (specs.length === 0) return;
    const track = getTrack(this.trackIndex);
    const session = new RaceSession({ track, laps: this.laps, racers: specs, countdown: true });
    this.race = session;
    this.mode = 'race';
    this.paused = false;
    this.pauseNote = '';
    this.garage = null;
    this.acc = 0;
    this.alpha = 0;
    this.simTick = 0;
    this.impactCooldown = 0;
    this.lastPhase = 'countdown';
    this.lastCountdownNum = 3;
    this.prevLaps = session.racers.map(() => 0);
    this.prevFinished = session.racers.map(() => false);
    this.countdownHideTimer = 0;

    this.hideOverlays();
    this.applyModeUi();
    this.refreshRaceLabels();
    this.wrongWay.classList.add('hidden');
    this.raceToast.classList.remove('show');
    this.toastTimer = 0;

    this.renderer.effects.reset();
    this.ensureAudio();
    this.audio.setPaused(false);
    this.audio.setMusicMode('race');
    this.audio.silenceEngines();

    // Kick off the visual countdown immediately, even before the first physics tick.
    this.lastCountdownNum = 3;
    this.showCountdownText('3', false);
    this.audio.countdown(false);
    this.input.clearPressedEdges();
  }

  /** Re-render locale-dependent race chrome (track header, HUD cards, HUD values). */
  private refreshRaceLabels(): void {
    const session = this.race;
    if (!session) return;
    const track = session.track;
    const themeLabel = themeDisplayLabel(track.def.theme, THEME_META[track.def.theme].label);
    this.hudTrack.textContent = `${trackDisplayName(track.def).toUpperCase()} · ${themeLabel.toUpperCase()}`;
    this.buildHud();
    this.updateHud(session);
  }

  private buildHud(): void {
    const session = this.race;
    if (!session) return;
    const lapShort = t('hud.lapShort');
    this.hudCardsEl.classList.toggle('is-multi', session.racers.length > 2);
    this.hudCardsEl.innerHTML = session.racers
      .map((r) => {
        const color = racerTheme(r.slot).color;
        const aiChip = r.isAI ? `<span class="rc-ai">${t('ai.tag')}</span>` : '';
        return `<div class="racer-card" data-racer="${r.id}" style="--pc:${color}">
          <div class="rc-pos">1</div>
          <div class="rc-main">
            <div class="rc-line"><span class="rc-name">${escapeHtml(r.name.toUpperCase())}</span>${aiChip}<span class="rc-lap">${lapShort}1/${this.laps}</span></div>
            <div class="rc-best">${t('hud.bestNone')}</div>
          </div>
        </div>`;
      })
      .join('');
    this.hudCards = session.racers.map((r) => {
      const root = this.hudCardsEl.querySelector<HTMLElement>(`.racer-card[data-racer="${r.id}"]`)!;
      return {
        root,
        pos: root.querySelector<HTMLElement>('.rc-pos')!,
        lap: root.querySelector<HTMLElement>('.rc-lap')!,
        best: root.querySelector<HTMLElement>('.rc-best')!,
      };
    });
  }

  private updateHud(session: RaceSession): void {
    for (const r of session.racers) {
      const refs = this.hudCards[r.id];
      if (!refs) continue;
      refs.pos.textContent = String(r.position);
      refs.lap.textContent = r.finished
        ? t('hud.finish')
        : `${t('hud.lapShort')}${Math.min(this.laps, r.lap + 1)}/${this.laps}`;
      refs.best.textContent = r.bestLap != null ? t('hud.best', { time: formatTime(r.bestLap) }) : t('hud.bestNone');
      refs.root.classList.toggle('is-finished', r.finished);
    }
    const allFinished = session.racers.every((r) => r.finished);
    this.hudLap.textContent = allFinished ? 'FIN' : `${session.leaderLap()}/${this.laps}`;
    this.hudTime.textContent = formatTime(session.time);
    const wrong = session.racers.some((r) => !r.isAI && !r.finished && r.wrongWayTime > 0.85);
    this.wrongWay.classList.toggle('hidden', !wrong);
  }

  private showCountdownText(text: string, isGo: boolean): void {
    const el = this.countdownEl;
    el.classList.remove('hidden');
    el.classList.toggle('is-go', isGo);
    el.textContent = text;
    if (typeof el.animate === 'function') {
      el.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1.7)', opacity: 0.1 },
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: 0.22 },
          { transform: 'translate(-50%, -50%) scale(1.04)', opacity: 1, offset: 0.78 },
          { transform: 'translate(-50%, -50%) scale(0.92)', opacity: 0 },
        ],
        { duration: isGo ? 1000 : 980, easing: 'linear' },
      );
    }
  }

  private hideCountdown(): void {
    this.countdownEl.classList.add('hidden');
  }

  private showToast(text: string, color = '#ffd23f', duration = 1.8): void {
    this.raceToast.textContent = text;
    this.raceToast.style.setProperty('--toast-color', color);
    this.raceToast.classList.add('show');
    this.toastTimer = duration;
  }

  private handleRaceStep(session: RaceSession): void {
    this.simTick += 1;
    this.impactCooldown = Math.max(0, this.impactCooldown - FIXED_DT);

    // Countdown / GO cues
    if (session.phase === 'countdown') {
      const n = Math.ceil(session.countdown - 1e-6);
      if (n > 0 && n !== this.lastCountdownNum) {
        this.lastCountdownNum = n;
        this.audio.countdown(false);
        this.showCountdownText(String(n), false);
      }
    } else if (this.lastPhase === 'countdown' && session.phase === 'racing') {
      this.lastPhase = 'racing';
      this.lastCountdownNum = 0;
      this.audio.countdown(true);
      this.showCountdownText(t('hud.go'), true);
      const g0 = session.track.gridSlots[0];
      const g1 = session.track.gridSlots[session.track.gridSlots.length - 1];
      this.renderer.effects.emitRing((g0.x + g1.x) / 2, (g0.y + g1.y) / 2, '#ffd23f', 30);
    }

    // Particles, skidmarks, camera shake
    this.renderer.effects.step(session, session.lastEvents, FIXED_DT);

    // Collision audio (throttled)
    if (this.impactCooldown <= 0) {
      let best: (typeof session.lastEvents)[number] | null = null;
      for (const ev of session.lastEvents) {
        if (!best || ev.strength > best.strength) best = ev;
      }
      if (best && best.strength > 26) {
        const pan = clamp(cameraPanX(this.camera.view(session), best.x), -0.85, 0.85);
        this.audio.impact(best.strength, pan, best.type);
        this.impactCooldown = 0.07;
      }
    }

    // Lap + finish feedback (human racers only; AI laps stay silent)
    const humanCount = session.racers.filter((r) => !r.isAI).length;
    session.racers.forEach((r, i) => {
      const lc = r.lapTimes.length;
      if (lc > (this.prevLaps[i] ?? 0)) {
        this.prevLaps[i] = lc;
        const lt = r.lapTimes[lc - 1];
        const isBest = r.bestLap != null && Math.abs(r.bestLap - lt) < 1e-9;
        if (!r.finished && !r.isAI) {
          this.audio.lapDing(isBest);
          if (humanCount === 1) {
            this.showToast(
              t('hud.toastLap', {
                lap: lc,
                time: formatTime(lt),
                best: isBest && lc > 1 ? t('hud.toastBest') : '',
              }),
              racerTheme(r.slot).color,
              1.5,
            );
          }
        }
      }
      if (r.finished && !this.prevFinished[i]) {
        this.prevFinished[i] = true;
        if (!r.isAI) {
          const color = racerTheme(r.slot).color;
          this.audio.finishFanfare(r.position);
          this.showToast(
            t('hud.toastFinished', {
              player: r.name.toUpperCase(),
              ordinal: displayOrdinal(r.position).toUpperCase(),
            }),
            color,
            2.2,
          );
        }
      }
    });
  }

  private buildRaceInputs(session: RaceSession): CarInput[] {
    return session.racers.map((r) => {
      if (r.isAI) return EMPTY_INPUT;
      const dev = this.input.get(r.deviceId);
      if (!dev || !dev.connected) return EMPTY_INPUT;
      return { throttle: dev.throttle, brake: dev.brake, steer: dev.steer, handbrake: dev.handbrake };
    });
  }

  private anyGamepadStartPressed(): boolean {
    if (!this.race) return false;
    for (const r of this.race.racers) {
      if (r.isAI) continue;
      const dev = this.input.get(r.deviceId);
      if (dev && dev.kind === 'gamepad' && dev.connected && dev.pressed.start) return true;
    }
    return false;
  }

  private anyRacerDisconnected(): boolean {
    if (!this.race) return false;
    return this.race.racers.some((r) => !r.isAI && r.deviceId.startsWith('pad') && !this.input.get(r.deviceId)?.connected);
  }

  /** Connected devices of current racers, host first, used for menus. */
  private menuDevices(): DeviceSnapshot[] {
    const session = this.race;
    if (!session) return [];
    const sorted = session.racers
      .filter((r) => !r.isAI)
      .sort((a, b) => {
        const ha = a.slot === this.hostSlot() ? 0 : 1;
        const hb = b.slot === this.hostSlot() ? 0 : 1;
        return ha - hb || a.slot - b.slot;
      });
    const out: DeviceSnapshot[] = [];
    for (const r of sorted) {
      const dev = this.input.get(r.deviceId);
      if (dev && dev.connected) out.push(dev);
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Frame updates
  // -------------------------------------------------------------------------
  private update(dt: number): void {
    // Toast timers use real (clamped) frame time.
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastTimer = 0;
        this.raceToast.classList.remove('show');
      }
    }

    // Debug toggle (always available, even inside races)
    if (this.input.keyPressed('Backquote')) this.toggleDebug();

    // Settings modal sits on top of everything and freezes the sim.
    if (this.settingsOpen) {
      this.updateSettingsInput();
      this.updateEnginesAudio();
      return;
    }

    // Mute shortcut (M) — ignore while a modal text input is focused (there are none).
    if (this.input.keyPressed('KeyM')) this.toggleMute();

    switch (this.mode) {
      case 'title':
        this.updateTitle(dt);
        break;
      case 'lobby':
        this.updateLobby(dt);
        break;
      case 'race':
        this.updateRace(dt);
        break;
      case 'results':
        this.updateResults();
        break;
    }

    this.updateCamera(dt);
    this.updateEnginesAudio();
    this.updateDebug(dt);
  }

  /**
   * Advance the follow camera on live frames. The lobby, pause, settings and results
   * all freeze the view; a new session snaps straight to its ideal framing.
   */
  private updateCamera(dt: number): void {
    const session = this.mode === 'race' || this.mode === 'results' ? this.race : this.attract;
    if (!session) return;
    const aspect = this.renderer.width / this.renderer.height;
    const isNew = session !== this.cameraSession;
    const active = this.mode === 'title' || (this.mode === 'race' && !this.paused && !this.settingsOpen);
    if (isNew) {
      this.cameraSession = session;
      this.camera.reset(session, this.alpha, aspect);
      return;
    }
    this.camera.follow(session, this.alpha, active ? dt : 0, aspect);
  }

  private updateTitle(dt: number): void {
    // Attract-mode demo race runs behind the title screen.
    this.acc += dt;
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < 6) {
      this.attract.fixedStep(FIXED_DT, []);
      this.renderer.effects.step(this.attract, this.attract.lastEvents, FIXED_DT);
      this.acc -= FIXED_DT;
      steps++;
    }
    if (this.acc > FIXED_DT) this.acc = FIXED_DT;
    this.alpha = clamp(this.acc / FIXED_DT, 0, 1);

    if (this.attract.complete) {
      this.attractResetTimer += dt;
      if (this.attractResetTimer > 2.2) {
        this.attract = this.createAttract();
        this.attractResetTimer = 0;
        this.acc = 0;
      }
    }

    // First fresh confirm/start joins the lobby with that device.
    for (const dev of this.input.devices()) {
      if (dev.pressed.confirm || dev.pressed.start) {
        this.ensureAudio();
        this.audio.ui('confirm');
        this.enterLobby(dev.id);
        return;
      }
    }
  }

  private updateLobby(dt: number): void {
    if (this.garage) {
      this.updateGarageInput(dt);
      return;
    }

    // Global host keyboard shortcuts
    if (this.input.keyPressed('KeyQ')) {
      this.changeTrack(-1);
      return;
    }
    if (this.input.keyPressed('KeyE')) {
      this.changeTrack(1);
      return;
    }
    if (this.input.keyPressed('KeyZ')) {
      this.changeLaps(-1);
      return;
    }
    if (this.input.keyPressed('KeyX')) {
      this.changeLaps(1);
      return;
    }
    if (this.input.keyPressed('KeyC')) {
      this.changeAiCount(-1);
      return;
    }
    if (this.input.keyPressed('KeyV')) {
      this.changeAiCount(1);
      return;
    }
    if (this.input.keyPressed('KeyR')) {
      this.cycleAiLevel(1);
      return;
    }

    // Drop disconnected gamepad seats in the lobby.
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p && p.deviceId.startsWith('pad') && !this.input.get(p.deviceId)?.connected) {
        this.leavePlayer(i);
        return;
      }
    }

    const devices = this.input.devices();
    const host = this.hostSlot();

    // Joined players first
    for (let slot = 0; slot < this.players.length; slot++) {
      const p = this.players[slot];
      if (!p) continue;
      const dev = this.input.get(p.deviceId);
      if (!dev || !dev.connected) continue;

      if (dev.pressed.back) {
        this.audio.ui('back');
        this.leavePlayer(slot);
        return;
      }
      if (dev.pressed.confirm) {
        this.ensureAudio();
        this.audio.ui('confirm');
        this.openGarage(slot);
        return;
      }
      if (dev.pressed.start) {
        this.ensureAudio();
        this.handleReadyPress(slot);
        return;
      }
      if (slot === host) {
        if (dev.pressed.shoulderL) {
          this.changeTrack(-1);
          return;
        }
        if (dev.pressed.shoulderR) {
          this.changeTrack(1);
          return;
        }
        if (dev.pressed.alt && dev.kind === 'gamepad') {
          this.changeLaps(1);
          return;
        }
        if (dev.kind === 'gamepad') {
          if (dev.pressed.left) {
            this.changeAiCount(-1);
            return;
          }
          if (dev.pressed.right) {
            this.changeAiCount(1);
            return;
          }
          if (dev.pressed.up) {
            this.cycleAiLevel(-1);
            return;
          }
          if (dev.pressed.down) {
            this.cycleAiLevel(1);
            return;
          }
        }
      }
    }

    // Then let any unseated device join the next free slot.
    for (const dev of devices) {
      if (!dev.connected) continue;
      if (this.players.some((p) => p?.deviceId === dev.id)) continue;
      if (dev.anyPressed) {
        if (this.joinPlayer(dev.id)) {
          this.ensureAudio();
          this.audio.ui('confirm');
          this.renderLobby();
          return;
        }
      }
    }
  }

  private updateRace(dt: number): void {
    const session = this.race;
    if (!session) return;

    if (this.paused) {
      this.updatePauseInput();
      return;
    }

    // Pause triggers (Esc that just exited fullscreen should not also pause)
    if ((this.input.keyPressed('Escape') && !this.escapeExitedFullscreen()) || this.anyGamepadStartPressed()) {
      this.setPaused(true);
      return;
    }
    if (this.anyRacerDisconnected()) {
      this.setPaused(true, 'pause.gamepadDisconnected');
      return;
    }

    // Reset-car inputs (edge triggered)
    session.racers.forEach((racer, i) => {
      if (racer.isAI) return;
      const dev = this.input.get(racer.deviceId);
      if (!dev || !dev.connected) return;
      if (dev.pressed.reset && !racer.finished) {
        if (session.resetRacer(i)) {
          this.renderer.effects.emitRing(racer.x, racer.y, racerTheme(racer.slot).color, 18);
          this.audio.ui('move');
        }
      }
    });

    // Fixed-timestep simulation
    this.acc += dt;
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < 6) {
      const inputs = this.buildRaceInputs(session);
      session.fixedStep(FIXED_DT, inputs);
      this.handleRaceStep(session);
      this.acc -= FIXED_DT;
      steps++;
      if (session.phase === 'done') break;
    }
    if (this.acc > FIXED_DT) this.acc = FIXED_DT;
    this.alpha = clamp(this.acc / FIXED_DT, 0, 1);

    this.updateHud(session);

    if (session.phase === 'done') {
      this.showResults();
      return;
    }
    if (session.phase === 'racing' && session.goFlash <= 0) {
      this.hideCountdown();
    }
  }

  private setPaused(value: boolean, note: TranslationKey | '' = ''): void {
    if (!this.race) return;
    this.paused = value;
    this.pauseNote = value ? note : '';
    this.pauseFocus = 0;
    this.pauseOverlay.classList.toggle('hidden', !value);
    this.pauseNoteEl.textContent = this.pauseNote ? t(this.pauseNote) : '';
    if (value) {
      this.audio.setPaused(true);
      this.audio.silenceEngines();
      this.updatePauseFocus();
    } else {
      this.audio.setPaused(false);
      this.acc = 0;
    }
    this.input.clearPressedEdges();
  }

  private updatePauseFocus(): void {
    const buttons = Array.from(this.pauseActions.querySelectorAll<HTMLButtonElement>('button'));
    buttons.forEach((b, i) => b.classList.toggle('is-focused', i === this.pauseFocus));
  }

  private updatePauseInput(): void {
    if (this.input.keyPressed('Escape') && !this.escapeExitedFullscreen()) {
      this.resumeFromPause();
      return;
    }
    const devs = this.menuDevices();
    let moved = 0;
    for (const dev of devs) {
      if (dev.pressed.back) {
        this.resumeFromPause();
        return;
      }
      if (dev.pressed.start) {
        this.resumeFromPause();
        return;
      }
      if (moved === 0) {
        if (dev.pressed.up) moved = -1;
        else if (dev.pressed.down) moved = 1;
      }
      if (dev.pressed.confirm) {
        this.audio.ui('confirm');
        this.doPauseAction(PAUSE_ACTIONS[this.pauseFocus]);
        return;
      }
    }
    if (moved !== 0) {
      const n = PAUSE_ACTIONS.length;
      this.pauseFocus = (this.pauseFocus + moved + n) % n;
      this.audio.ui('move');
      this.updatePauseFocus();
    }
  }

  private resumeFromPause(): void {
    this.setPaused(false);
    this.audio.ui('back');
  }

  private doPauseAction(action: PauseAction): void {
    switch (action) {
      case 'resume':
        this.resumeFromPause();
        break;
      case 'restart':
        this.paused = false;
        this.pauseOverlay.classList.add('hidden');
        this.audio.setPaused(false);
        this.startRace();
        break;
      case 'settings':
        this.openSettings();
        break;
      case 'quit':
        this.quitToLobby();
        break;
    }
  }

  private quitToLobby(): void {
    this.paused = false;
    this.pauseNote = '';
    this.pauseOverlay.classList.add('hidden');
    this.countdownEl.classList.add('hidden');
    this.raceToast.classList.remove('show');
    this.race = null;
    this.mode = 'lobby';
    for (const p of this.players) if (p) p.ready = false;
    this.audio.setPaused(false);
    this.audio.setMusicMode('lobby');
    this.audio.silenceEngines();
    this.acc = 0;
    this.applyModeUi();
    this.renderLobby();
    this.input.clearPressedEdges();
  }

  // -------------------------------------------------------------------------
  // Results
  // -------------------------------------------------------------------------
  private showResults(): void {
    const session = this.race;
    if (!session) return;
    this.mode = 'results';
    this.paused = false;
    this.resultsFocus = 0;
    this.hideCountdown();
    this.raceToast.classList.remove('show');
    this.hud.classList.add('hidden');
    this.pauseOverlay.classList.add('hidden');
    this.applyModeUi();
    this.buildResults(session);
    this.resultsOverlay.classList.remove('hidden');
    this.updateResultsFocus();
    this.audio.setPaused(false);
    this.audio.setMusicMode('results');
    this.audio.silenceEngines();
    this.input.clearPressedEdges();
  }

  private buildResults(session: RaceSession): void {
    const rows = session.results();
    const solo = rows.length === 1;
    const winner = rows[0] ? session.racers[rows[0].racerId] : null;
    const lapWord = session.laps > 1 ? t('results.lapPlural') : t('results.lapSingular');
    this.resultsEyebrow.textContent = t('results.eyebrow', {
      track: trackDisplayName(session.track.def).toUpperCase(),
      laps: session.laps,
      lapWord,
      solo: solo ? t('results.soloSuffix') : '',
    });
    this.resultsTitle.textContent = solo
      ? t('results.titleSolo')
      : t('results.titleWinner', { player: (winner?.name ?? 'P1').toUpperCase() });
    this.resultsRows.innerHTML = rows
      .map((row) => {
        const racer = session.racers[row.racerId];
        const color = racerTheme(row.slot).color;
        const aiChip = row.isAI ? `<span class="rr-ai">${t('ai.tag')}</span>` : '';
        return `<div class="result-row ${row.position === 1 ? 'is-winner' : ''}" style="--pc:${color}">
          <div class="rr-pos">${displayOrdinal(row.position)}</div>
          <div class="rr-driver"><span class="rr-dot"></span><b>${escapeHtml(row.name.toUpperCase())}</b>${aiChip}<span class="rr-car">${escapeHtml(carDisplayName(racer.config))}</span></div>
          <div class="rr-time">${this.resultTime(row)}</div>
          <div class="rr-best">${row.bestLap != null ? formatTime(row.bestLap) : '--:--.--'}</div>
        </div>`;
      })
      .join('');
    const hostRacer =
      session.racers.find((r) => !r.isAI && r.slot === this.hostSlot()) ??
      session.racers.find((r) => !r.isAI) ??
      session.racers[0];
    const hostDev = this.input.get(hostRacer?.deviceId ?? 'kb1');
    this.resultsHint.textContent = hostDev?.kind === 'gamepad' ? t('results.hintPad') : t('results.hintKeys');
  }

  private resultTime(row: RaceResultRow): string {
    if (row.finishTime != null) return formatTime(row.finishTime);
    return t('results.dnf');
  }

  private updateResultsFocus(): void {
    const buttons = Array.from(this.resultsActions.querySelectorAll<HTMLButtonElement>('button'));
    buttons.forEach((b, i) => b.classList.toggle('is-focused', i === this.resultsFocus));
  }

  private updateResults(): void {
    if (this.input.keyPressed('Escape') && !this.escapeExitedFullscreen()) {
      this.doResultsAction('lobby');
      return;
    }
    const devs = this.menuDevices();
    let moved = 0;
    for (const dev of devs) {
      if (dev.pressed.back) {
        this.doResultsAction('lobby');
        return;
      }
      if (moved === 0) {
        if (dev.pressed.left || dev.pressed.up) moved = -1;
        else if (dev.pressed.right || dev.pressed.down) moved = 1;
      }
      if (dev.pressed.confirm || dev.pressed.start) {
        this.audio.ui('confirm');
        this.doResultsAction(RESULTS_ACTIONS[this.resultsFocus]);
        return;
      }
    }
    if (moved !== 0) {
      const n = RESULTS_ACTIONS.length;
      this.resultsFocus = (this.resultsFocus + moved + n) % n;
      this.audio.ui('move');
      this.updateResultsFocus();
    }
  }

  private doResultsAction(action: ResultsAction): void {
    switch (action) {
      case 'rematch':
        this.audio.ui('confirm');
        this.startRace();
        break;
      case 'lobby':
        this.audio.ui('back');
        this.exitResultsToLobby();
        break;
      case 'title':
        this.audio.ui('back');
        this.enterTitle();
        break;
    }
  }

  private exitResultsToLobby(): void {
    this.resultsOverlay.classList.add('hidden');
    this.mode = 'lobby';
    this.paused = false;
    for (const p of this.players) if (p) p.ready = false;
    this.audio.setMusicMode('lobby');
    this.audio.setPaused(false);
    this.audio.silenceEngines();
    this.acc = 0;
    this.applyModeUi();
    this.renderLobby();
    this.input.clearPressedEdges();
  }

  // -------------------------------------------------------------------------
  // Render loop
  // -------------------------------------------------------------------------
  private frame = (now: number): void => {
    const rawDt = this.lastTime > 0 ? (now - this.lastTime) / 1000 : 1 / 60;
    this.lastTime = now;
    if (rawDt > 0 && rawDt < 0.5) {
      this.perfTime += rawDt;
      this.perfFrames += 1;
      this.frameTimes.push(rawDt * 1000);
      if (this.frameTimes.length > 240) this.frameTimes.shift();
      if (this.perfTime >= 0.25) {
        this.fps = this.perfFrames / this.perfTime;
        this.frameMs = (this.perfTime / this.perfFrames) * 1000;
        this.perfTime = 0;
        this.perfFrames = 0;
      }
    }
    const dt = clamp(rawDt, 0, 0.05);

    this.input.poll();
    this.update(dt);
    this.renderFrame();
    this.input.endFrame();

    this.raf = requestAnimationFrame(this.frame);
  };

  private renderFrame(): void {
    if (this.mode === 'title' || this.mode === 'lobby') {
      this.renderer.renderAttract(this.attract, this.mode === 'title' ? this.alpha : 1, this.camera.view(this.attract));
      return;
    }
    if (this.race) {
      if (this.mode === 'race') this.drawRaceMiniMap(this.race);
      this.renderer.renderRace(this.race, {
        alpha: this.alpha,
        paused: this.paused,
        noShake: !this.screenShake,
        camera: this.camera.view(this.race),
      });
    }
  }

  private drawRaceMiniMap(session: RaceSession): void {
    drawTrackMiniMap(this.hudMinimap, session.track, {
      camera: this.camera.view(session),
      racers: session.racers.map((r) => ({
        x: lerp(r.prevX, r.x, this.alpha),
        y: lerp(r.prevY, r.y, this.alpha),
        slot: r.slot,
        finished: r.finished,
      })),
    });
  }

  // -------------------------------------------------------------------------
  // Debug / tuning lab
  // -------------------------------------------------------------------------
  private setupDebug(): void {
    const params = new URLSearchParams(window.location.search);
    this.debugOpen = params.has('debug');
    this.debugPanel.classList.toggle('hidden', !this.debugOpen);
    if (!params.has('debug')) return;
    const sliders: { key: keyof typeof TUNING; label: string; min: number; max: number; step: number }[] = [
      { key: 'grip', label: 'Tire grip', min: 260, max: 620, step: 5 },
      { key: 'engineForce', label: 'Engine force', min: 180, max: 420, step: 5 },
      { key: 'handbrakeGrip', label: 'HB rear grip', min: 0.12, max: 0.6, step: 0.01 },
      { key: 'handbrakeDrag', label: 'HB drag', min: 0, max: 180, step: 5 },
      { key: 'inertia', label: 'Yaw inertia', min: 180, max: 620, step: 10 },
      { key: 'yawDamp', label: 'Yaw damping', min: 0, max: 2, step: 0.05 },
      { key: 'steerRate', label: 'Steer rate', min: 3, max: 12, step: 0.25 },
      { key: 'handbrakeThrottle', label: 'HB throttle', min: 0.2, max: 1.15, step: 0.01 },
    ];
    this.debugPanel.innerHTML = `
      <h4>BOLIDE CLUB · TUNING LAB</h4>
      <div id="dbg-stats"></div>
      <h4 style="margin-top:8px">LIVE HANDLING SLIDERS</h4>
      ${sliders
        .map(
          (s) => `<div class="dbg-slider"><span>${s.label}</span><input type="range" data-tune="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${TUNING[s.key]}" /><output data-out="${s.key}">${Number(TUNING[s.key]).toFixed(s.step < 0.1 ? 2 : s.step < 1 ? 2 : 0)}</output></div>`,
        )
        .join('')}
      <div style="margin-top:6px;opacity:.55">\` toggles this panel · ?debug</div>`;
    this.debugPanel.querySelectorAll<HTMLInputElement>('input[data-tune]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.tune as keyof typeof TUNING | undefined;
        if (!key) return;
        TUNING[key] = Number(inp.value);
        const out = this.debugPanel.querySelector<HTMLElement>(`[data-out="${key}"]`);
        if (out) out.textContent = Number(inp.value).toFixed(Number(inp.step) < 0.1 ? 2 : Number(inp.step) < 1 ? 2 : 0);
      });
    });
  }

  private toggleDebug(): void {
    const params = new URLSearchParams(window.location.search);
    if (!params.has('debug')) return; // tuning panel only exists in ?debug sessions
    this.debugOpen = !this.debugOpen;
    this.debugPanel.classList.toggle('hidden', !this.debugOpen);
  }

  private updateDebug(dt: number): void {
    if (!this.debugOpen) return;
    this.debugAccum += dt;
    if (this.debugAccum < 0.15) return;
    this.debugAccum = 0;
    const stats = this.debugPanel.querySelector<HTMLElement>('#dbg-stats');
    if (!stats) return;
    const session = this.mode === 'race' || this.mode === 'results' ? this.race : this.mode === 'title' ? this.attract : this.attract;
    const r = session?.racers[0];
    const lines = [
      `fps ${this.fps.toFixed(1)}  frame ${this.frameMs.toFixed(1)}ms  mode ${this.mode}${this.paused ? ' (paused)' : ''}`,
      session ? `phase ${session.phase}  t ${session.time.toFixed(2)}  tick ${this.simTick}` : '',
      r
        ? `P1 spd ${r.speed.toFixed(0)}  vL ${r.vLong.toFixed(0)}  vT ${r.vLat.toFixed(0)}  yaw ${r.yawRate.toFixed(2)}`
        : '',
      r ? `slipF ${r.slipFront.toFixed(2)}  slipR ${r.slipRear.toFixed(2)}  β ${(r.bodySlip * 57.3).toFixed(0)}°  skid ${r.skidRear.toFixed(2)}` : '',
      session && this.cameraSession === session
        ? `cam ${this.camera.x.toFixed(0)},${this.camera.y.toFixed(0)}  viewH ${this.camera.viewH.toFixed(0)}  zoom-out ${(this.camera.viewH / 600).toFixed(2)}×`
        : '',
    ];
    stats.innerHTML = lines.filter(Boolean).map((l) => `<div class="dbg-row"><span>${l}</span></div>`).join('');
  }

  // -------------------------------------------------------------------------
  // Test / inspection API (used by browser verification; harmless in normal play)
  // -------------------------------------------------------------------------
  private installTestApi(): void {
    let getState: () => unknown;
    const api = {
      info: () => ({
        title: 'Bolide Club',
        version: '1.0.0',
        mode: this.mode,
        tracks: TRACKS.map((t) => ({ id: t.def.id, name: t.def.name, length: Math.round(t.length), n: t.n })),
      }),
      state: (getState = () => {
        const s = this.race;
        const cam = s && this.cameraSession === s ? this.camera.view(s) : null;
        return {
          mode: this.mode,
          camera: cam
            ? {
                x: +cam.x.toFixed(2),
                y: +cam.y.toFixed(2),
                viewH: +cam.viewH.toFixed(2),
                viewW: +(cam.viewH * cam.aspect).toFixed(2),
              }
            : null,
          paused: this.paused,
          settingsOpen: this.settingsOpen,
          locale: this.locale,
          fullscreen: this.isFullscreen(),
          fullscreenSupported: this.fullscreenSupported,
          garage: this.garage ? { ...this.garage } : null,
          names: [...this.names],
          players: this.players.map((p) =>
            p
              ? { slot: p.slot, deviceId: p.deviceId, name: this.names[p.slot], ready: p.ready, config: { ...p.config } }
              : null,
          ),
          hostSlot: this.hostSlot(),
          trackIndex: this.trackIndex,
          laps: this.laps,
          aiCount: this.aiCount,
          aiLevel: this.aiLevel,
          audio: { ...this.audioSettings },
          audioCtx: this.audio.contextState,
          audioUnlocked: this.audio.isUnlocked,
          shake: this.screenShake,
          race: s
            ? {
                phase: s.phase,
                countdown: s.countdown,
                time: s.time,
                laps: s.laps,
                track: s.track.def.id,
                racers: s.racers.map((r) => ({
                  slot: r.slot,
                  deviceId: r.deviceId,
                  name: r.name,
                  isAI: r.isAI,
                  aiLevel: r.aiLevel,
                  x: +r.x.toFixed(2),
                  y: +r.y.toFixed(2),
                  angle: +r.angle.toFixed(3),
                  speed: +r.speed.toFixed(2),
                  vLong: +r.vLong.toFixed(2),
                  vLat: +r.vLat.toFixed(2),
                  yawRate: +r.yawRate.toFixed(3),
                  steer: +r.steerPos.toFixed(3),
                  lap: r.lap,
                  lapTimes: r.lapTimes.map((t) => +t.toFixed(3)),
                  bestLap: r.bestLap,
                  nextCp: r.nextCp,
                  finished: r.finished,
                  finishTime: r.finishTime,
                  position: r.position,
                  bodySlip: +r.bodySlip.toFixed(3),
                  slipRear: +r.slipRear.toFixed(3),
                  skidRear: +r.skidRear.toFixed(3),
                })),
              }
            : null,
        };
      }),
      perf: () => {
        const sorted = this.frameTimes.slice().sort((a, b) => a - b);
        const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : null;
        return {
          fps: +this.fps.toFixed(2),
          frameMs: +this.frameMs.toFixed(2),
          p95FrameMs: p95 != null ? +p95.toFixed(2) : null,
          samples: this.frameTimes.length,
          dpr: this.renderer.dpr,
          canvas: [this.renderer.width, this.renderer.height],
          simTick: this.simTick,
        };
      },
      quickRace: (
        opts: {
          track?: number;
          laps?: number;
          slots?: number[];
          skipCountdown?: boolean;
          ai?: number;
          aiLevel?: AiLevel;
          names?: string[];
        } = {},
      ) => {
        if (opts.track != null) this.trackIndex = ((opts.track % TRACKS.length) + TRACKS.length) % TRACKS.length;
        if (opts.laps != null) this.laps = clamp(Math.round(opts.laps), 1, 9);
        if (opts.names) {
          for (let i = 0; i < MAX_PLAYERS; i++) {
            this.names[i] = sanitizePlayerName(opts.names[i], DEFAULT_NAMES[i]);
          }
        }
        this.aiCount = clamp(Math.round(opts.ai ?? MAX_AI), 0, MAX_AI);
        this.aiLevel = isAiLevel(opts.aiLevel) ? opts.aiLevel : 'club';
        const slots = (opts.slots ?? [0, 1]).filter((s) => Number.isInteger(s) && s >= 0 && s < MAX_PLAYERS);
        const devices = ['kb1', 'kb2'];
        this.players = emptySeats();
        for (const slot of slots) {
          this.players[slot] = {
            slot,
            deviceId: devices[slot] ?? `pad${slot}`,
            ready: true,
            config: cloneConfig(this.configs[slot]),
          };
        }
        this.startRace();
        if (opts.skipCountdown && this.race) {
          this.race.countdown = 0.01;
        }
        return getState();
      },
      autopilot: (on = true) => {
        if (this.race) for (const r of this.race.racers) this.race.setAutopilot(r.id, on);
      },
      openGarage: (slot = 0) => {
        if (this.mode !== 'lobby') this.enterLobby('kb1');
        this.openGarage(slot);
        return getState();
      },
      closeGarage: () => {
        this.closeGarage(false);
        return getState();
      },
      exitToTitle: () => {
        this.enterTitle();
        return getState();
      },
    };
    (window as unknown as { __bolideClub?: typeof api }).__bolideClub = api;
  }
}

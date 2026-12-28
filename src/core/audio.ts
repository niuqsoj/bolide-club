export interface AudioSettings {
  master: number; // 0..1
  music: number; // 0..1
  sfx: number; // 0..1
  muted: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.82,
  music: 0.5,
  sfx: 0.85,
  muted: false,
};

export type MusicMode = 'none' | 'title' | 'lobby' | 'race' | 'results';

export interface EngineUpdate {
  id: number;
  slot: number;
  isAI?: boolean;
  speedFrac: number;
  load: number;
  throttle: number;
  skid: number;
  rough: number;
  pan: number;
  active: boolean;
  finished?: boolean;
}

interface EngineVoice {
  osc1: OscillatorNode;
  osc2: OscillatorNode;
  osc3: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  panner: StereoPannerNode;
  noise: AudioBufferSourceNode;
  squealFilter: BiquadFilterNode;
  squealGain: GainNode;
  dirtFilter: BiquadFilterNode;
  dirtGain: GainNode;
  noisePanner: StereoPannerNode;
  lastGear: number;
}

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------------------
// A small four-bar synth groove that gives the menus and races some bounce.
// ---------------------------------------------------------------------------
const BPM = 108;
const STEP_DUR = 60 / BPM / 4;
const BARS = [
  { root: 36, notes: [48, 52, 55, 59], lead: [72, 76, 79, 76, 72, 79] },
  { root: 43, notes: [43, 47, 50, 55], lead: [74, 79, 83, 79, 74, 81] },
  { root: 45, notes: [45, 48, 52, 55], lead: [76, 79, 84, 83, 79, 76] },
  { root: 41, notes: [41, 45, 48, 52], lead: [77, 81, 84, 81, 79, 76] },
];
const BASS_STEPS: Record<number, number> = { 0: 0, 2: 0, 3: 12, 6: 7, 8: 0, 10: 12, 11: 7, 14: 12 };
const KICK_STEPS = new Set([0, 6, 8, 10]);
const SNARE_STEPS = new Set([4, 12]);
const LEAD_STEPS: Record<number, number> = { 0: 0, 3: 1, 6: 2, 10: 3, 12: 4, 14: 5 };

export class AudioEngine {
  ctx: AudioContext | null = null;
  private masterGain!: GainNode;
  private musicGain!: GainNode;
  private musicDuck!: GainNode;
  private sfxGain!: GainNode;
  private oneShotBus!: GainNode;
  private noiseBuffer!: AudioBuffer;
  private voices = new Map<number, EngineVoice>();
  private settings: AudioSettings = { ...DEFAULT_AUDIO_SETTINGS };
  private mode: MusicMode = 'none';
  private paused = false;
  private musicTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;
  private unlocked = false;

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  get contextState(): string {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  /** Must be called from a user gesture. Idempotent. */
  async unlock(): Promise<void> {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;
      this.unlocked = true;

      this.masterGain = ctx.createGain();
      this.masterGain.connect(ctx.destination);
      this.musicGain = ctx.createGain();
      this.musicDuck = ctx.createGain();
      this.sfxGain = ctx.createGain();
      this.musicGain.connect(this.musicDuck);
      this.musicDuck.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.oneShotBus = ctx.createGain();
      this.oneShotBus.gain.value = 1;
      this.oneShotBus.connect(this.sfxGain);

      // Two seconds of white noise, reused for all synthesized noise effects.
      const len = Math.floor(ctx.sampleRate * 2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      this.applySettings(this.settings);
      this.setMusicMode(this.mode);
      await ctx.resume().catch(() => {});
      if (this.mode !== 'none') this.startMusicScheduler();
    } catch (err) {
      console.warn('Audio unavailable', err);
      this.unlocked = false;
    }
  }

  applySettings(s: AudioSettings): void {
    this.settings = { ...s };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = s.muted ? 0 : s.master;
    this.masterGain.gain.setTargetAtTime(master, t, 0.02);
    this.musicGain.gain.setTargetAtTime(s.music * 0.5, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfx * 0.9, t, 0.03);
  }

  /** Call each frame during title/lobby so the audio graph wakes after a gesture. */
  tickUnlock(): void {
    if (this.unlocked && this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
  }

  // -------------------------------------------------------------------------
  // Music
  // -------------------------------------------------------------------------
  setMusicMode(mode: MusicMode): void {
    this.mode = mode;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const duck = mode === 'none' ? 0 : this.paused ? 0.3 : mode === 'race' ? 0.7 : 1;
    this.musicDuck.gain.setTargetAtTime(duck, t, 0.12);
    if (mode === 'none') {
      this.stopMusicScheduler();
    } else if (this.unlocked) {
      this.startMusicScheduler();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    const duck = this.mode === 'none' ? 0 : paused ? 0.25 : this.mode === 'race' ? 0.7 : 1;
    this.musicDuck.gain.setTargetAtTime(duck, this.ctx.currentTime, 0.1);
  }

  private startMusicScheduler(): void {
    if (!this.ctx || this.musicTimer != null) return;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 30);
  }

  private stopMusicScheduler(): void {
    if (this.musicTimer != null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.nextStepTime < ctx.currentTime - 0.2) this.nextStepTime = ctx.currentTime + 0.05;
    while (this.nextStepTime < ctx.currentTime + 0.14) {
      this.scheduleStep(this.stepIndex, this.nextStepTime);
      this.stepIndex = (this.stepIndex + 1) % 64;
      this.nextStepTime += STEP_DUR;
    }
  }

  private scheduleStep(step: number, t: number): void {
    const ctx = this.ctx!;
    const bar = Math.floor(step / 16);
    const pos = step % 16;
    const chord = BARS[bar % BARS.length];

    // Drums
    if (KICK_STEPS.has(pos)) this.musicKick(t);
    if (SNARE_STEPS.has(pos)) this.musicSnare(t);
    if (pos % 2 === 0) this.musicHat(t, pos % 4 === 2 ? 0.075 : 0.045, pos === 14);

    // Bass
    if (pos in BASS_STEPS) {
      const note = chord.root + BASS_STEPS[pos];
      this.musicBass(note, t, POSITION_LENGTH(pos));
    }

    // Pad chord at the start of each bar
    if (pos === 0) {
      for (const n of chord.notes) this.musicPad(n, t, STEP_DUR * 15.5);
    }

    // Lead plucks
    if (pos in LEAD_STEPS && bar % 2 === 1) {
      const note = chord.lead[LEAD_STEPS[pos] % chord.lead.length];
      this.musicPluck(note, t);
    } else if (pos === 8 && bar % 2 === 0) {
      this.musicPluck(chord.lead[2], t);
    }
    void ctx;
  }

  private musicKick(t: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + 0.22);
  }

  private musicSnare(t: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    src.connect(f).connect(g).connect(this.musicGain);
    src.start(t, Math.random() * 1.5, 0.14);
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    og.gain.setValueAtTime(0.09, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(og).connect(this.musicGain);
    o.start(t);
    o.stop(t + 0.09);
  }

  private musicHat(t: number, gain: number, open = false): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7200;
    const g = ctx.createGain();
    const dur = open ? 0.14 : 0.035;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.musicGain);
    src.start(t, Math.random() * 1.7, dur + 0.02);
  }

  private musicBass(midi: number, t: number, dur: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = midiToFreq(midi);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(520, t);
    f.frequency.exponentialRampToValueAtTime(180, t + dur);
    f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f).connect(g).connect(this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private musicPad(midi: number, t: number, dur: number): void {
    const ctx = this.ctx!;
    for (const detune of [-5, 6]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = midiToFreq(midi);
      o.detune.value = detune;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.034, t + 0.12);
      g.gain.setValueAtTime(0.034, t + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g).connect(this.musicGain);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  private musicPluck(midi: number, t: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = midiToFreq(midi);
    o2.type = 'sine';
    o2.frequency.value = midiToFreq(midi + 12);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(this.musicGain);
    o.start(t);
    o2.start(t);
    o.stop(t + 0.28);
    o2.stop(t + 0.28);
  }

  // -------------------------------------------------------------------------
  // Engine, tire & surface voices
  // -------------------------------------------------------------------------
  private ensureVoice(id: number, slot: number): EngineVoice | null {
    const ctx = this.ctx;
    if (!ctx) return null;
    let v = this.voices.get(id);
    if (v) return v;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.1;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const panner = ctx.createStereoPanner();
    const oscGain2 = ctx.createGain();
    oscGain2.gain.value = 0.42;
    const oscGain3 = ctx.createGain();
    oscGain3.gain.value = 0.3;
    osc1.connect(filter);
    osc2.connect(oscGain2).connect(filter);
    osc3.connect(oscGain3).connect(filter);
    filter.connect(gain).connect(panner).connect(this.sfxGain);
    osc1.start();
    osc2.start();
    osc3.start();

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;
    const squealFilter = ctx.createBiquadFilter();
    squealFilter.type = 'bandpass';
    squealFilter.frequency.value = 1300;
    squealFilter.Q.value = 2.2;
    const squealGain = ctx.createGain();
    squealGain.gain.value = 0;
    const dirtFilter = ctx.createBiquadFilter();
    dirtFilter.type = 'lowpass';
    dirtFilter.frequency.value = 360;
    const dirtGain = ctx.createGain();
    dirtGain.gain.value = 0;
    const noisePanner = ctx.createStereoPanner();
    noise.connect(squealFilter).connect(squealGain).connect(noisePanner);
    noise.connect(dirtFilter).connect(dirtGain).connect(noisePanner);
    noisePanner.connect(this.sfxGain);
    noise.start();

    v = {
      osc1, osc2, osc3, filter, gain, panner,
      noise, squealFilter, squealGain, dirtFilter, dirtGain, noisePanner,
      lastGear: 0,
    };
    this.voices.set(id, v);
    void slot;
    return v;
  }

  /**
   * Update all engine voices from the current race state. Call every frame.
   * Pass an empty array outside of a race to fade everything out.
   */
  updateEngines(updates: EngineUpdate[]): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const seen = new Set<number>();
    for (const u of updates) {
      seen.add(u.id);
      const v = this.ensureVoice(u.id, u.slot);
      if (!v) continue;
      const character = [1.0, 1.055, 0.945, 1.11, 0.985, 1.03][u.slot % 6];
      const mix = u.isAI ? 0.52 : 1;
      const sf = Math.max(0, Math.min(1, u.speedFrac));
      // Fake a 3-speed gearbox so the engine note climbs and drops as you accelerate.
      const gearPos = sf * 3;
      const gear = Math.min(2, Math.floor(gearPos));
      const inGear = gearPos - gear;
      const revving = u.speedFrac < 0.03 && u.load > 0.08;
      const rpm = revving
        ? 0.28 + 0.62 * u.load
        : gear >= 2
          ? 0.3 + 0.5 * Math.min(1, inGear / 0.7) + 0.2 * u.load
          : 0.24 + 0.55 * Math.min(1, inGear * 1.15) + 0.2 * u.load;
      const base = (54 + 128 * rpm) * character;
      const vol = u.active ? (u.finished ? 0.035 : 0.072 + 0.028 * u.load) * mix : 0;
      v.osc1.frequency.setTargetAtTime(base, now, 0.035);
      v.osc2.frequency.setTargetAtTime(base * 0.5, now, 0.035);
      v.osc3.frequency.setTargetAtTime(base * 2.01, now, 0.035);
      v.filter.frequency.setTargetAtTime(260 + 1500 * rpm + 300 * u.load, now, 0.045);
      v.gain.gain.setTargetAtTime(vol, now, 0.05);
      v.panner.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, u.pan)), now, 0.06);

      const squealVol = u.active ? Math.max(0, u.skid) * 0.13 * mix : 0;
      v.squealGain.gain.setTargetAtTime(squealVol, now, 0.035);
      v.squealFilter.frequency.setTargetAtTime(900 + 700 * Math.min(1, u.skid) + 250 * sf, now, 0.05);
      const dirtVol = u.active ? Math.max(0, u.rough - 0.25) * 0.22 * Math.min(1, sf * 1.6) * mix : 0;
      v.dirtGain.gain.setTargetAtTime(dirtVol, now, 0.05);
      v.noisePanner.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, u.pan)), now, 0.06);
      v.lastGear = gear;
    }
    for (const [id, v] of this.voices) {
      if (seen.has(id)) continue;
      v.gain.gain.setTargetAtTime(0, now, 0.08);
      v.squealGain.gain.setTargetAtTime(0, now, 0.08);
      v.dirtGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  // -------------------------------------------------------------------------
  // One-shot sound effects
  // -------------------------------------------------------------------------
  private tone(
    freq: number,
    dur: number,
    opts: { type?: OscillatorType; gain?: number; to?: number; delay?: number; pan?: number } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
    const vol = opts.gain ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    if (opts.pan != null && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(p).connect(this.oneShotBus);
    } else {
      g.connect(this.oneShotBus);
    }
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  private burst(
    dur: number,
    opts: { type?: BiquadFilterType; freq?: number; to?: number; q?: number; gain?: number; delay?: number; pan?: number } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'lowpass';
    f.frequency.setValueAtTime(opts.freq ?? 800, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    f.Q.value = opts.q ?? 0.8;
    const g = ctx.createGain();
    const vol = opts.gain ?? 0.2;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g);
    if (opts.pan != null && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(p).connect(this.oneShotBus);
    } else {
      g.connect(this.oneShotBus);
    }
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }

  ui(kind: 'move' | 'confirm' | 'back' | 'error' | 'ready' | 'random'): void {
    if (!this.ctx) return;
    switch (kind) {
      case 'move':
        this.tone(520, 0.045, { type: 'triangle', gain: 0.07 });
        break;
      case 'confirm':
        this.tone(520, 0.07, { type: 'triangle', gain: 0.1 });
        this.tone(780, 0.1, { type: 'triangle', gain: 0.1, delay: 0.055 });
        break;
      case 'back':
        this.tone(440, 0.07, { type: 'triangle', gain: 0.08, to: 300 });
        break;
      case 'error':
        this.tone(150, 0.14, { type: 'square', gain: 0.08, to: 110 });
        break;
      case 'ready':
        this.tone(660, 0.08, { type: 'sine', gain: 0.12 });
        this.tone(990, 0.12, { type: 'sine', gain: 0.1, delay: 0.06 });
        break;
      case 'random':
        this.tone(600, 0.05, { type: 'square', gain: 0.05, to: 900 });
        this.tone(900, 0.08, { type: 'triangle', gain: 0.08, delay: 0.04, to: 1300 });
        break;
    }
  }

  countdown(final: boolean): void {
    if (!this.ctx) return;
    if (final) {
      this.tone(880, 0.55, { type: 'triangle', gain: 0.2 });
      this.tone(1320, 0.55, { type: 'triangle', gain: 0.12, delay: 0.02 });
      this.tone(660, 0.55, { type: 'sine', gain: 0.1 });
    } else {
      this.tone(440, 0.16, { type: 'triangle', gain: 0.18 });
      this.tone(220, 0.16, { type: 'sine', gain: 0.08 });
    }
  }

  lapDing(best: boolean): void {
    if (!this.ctx) return;
    this.tone(880, 0.12, { type: 'sine', gain: 0.1 });
    this.tone(best ? 1320 : 1100, 0.18, { type: 'sine', gain: 0.09, delay: 0.08 });
    if (best) this.tone(1760, 0.24, { type: 'triangle', gain: 0.07, delay: 0.16 });
  }

  finishFanfare(place: number): void {
    if (!this.ctx) return;
    const notes = place === 1 ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 988];
    notes.forEach((n, i) => {
      this.tone(n, i === notes.length - 1 ? 0.5 : 0.16, {
        type: 'triangle',
        gain: 0.13,
        delay: i * 0.1,
      });
      this.tone(n / 2, 0.2, { type: 'sine', gain: 0.07, delay: i * 0.1 });
    });
  }

  /** Collision or wall-scrape thump. Strength is relative closing speed (px/s). */
  impact(strength: number, pan: number, kind: 'wall' | 'car'): void {
    if (!this.ctx) return;
    const s = Math.max(0, Math.min(1.4, strength / 260));
    const vol = 0.12 + s * 0.34;
    const p = Math.max(-0.85, Math.min(0.85, pan));
    this.tone(kind === 'car' ? 150 : 110, 0.16, { type: 'sine', gain: vol, to: 45, pan: p });
    this.burst(0.12 + s * 0.08, {
      type: 'lowpass',
      freq: kind === 'car' ? 900 : 650,
      to: 180,
      gain: vol * 0.85,
      pan: p,
    });
    if (kind === 'wall' && strength > 150) {
      this.burst(0.16, { type: 'bandpass', freq: 1900, q: 2, gain: 0.08 + s * 0.08, pan: p });
    }
  }

  /** Called when leaving a race so stray voices fall silent. */
  silenceEngines(): void {
    this.updateEngines([]);
  }
}

function POSITION_LENGTH(pos: number): number {
  // Length of the bass note depending on where it sits in the 16-step bar.
  return pos === 6 || pos === 14 ? 0.24 : 0.16;
}

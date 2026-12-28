import { clamp, lerp, lerpAngle } from '../core/math';
import { racerTheme } from '../content/cars';
import type { RaceSession } from '../sim/race';
import type { ThemeId } from '../sim/track';
import { BASE_VIEW_HEIGHT, fullTrackView, type CameraView } from './camera';
import { drawCar } from './carArt';
import { RaceEffects } from './effects';
import { drawTrackScene } from './scene';

const BACKDROP: Record<ThemeId, string> = {
  table: '#b9824a',
  study: '#143c45',
  workshop: '#8d603c',
  night: '#0a0c1d',
};

export interface RenderRaceOptions {
  alpha?: number;
  attract?: boolean;
  paused?: boolean;
  debug?: boolean;
  noShake?: boolean;
  camera?: CameraView;
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly effects = new RaceEffects();
  width = 1;
  height = 1;
  dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('2D canvas not supported');
    this.ctx = ctx;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.dpr = dpr;
    this.width = Math.round(w * dpr);
    this.height = Math.round(h * dpr);
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  renderRace(session: RaceSession, opts: RenderRaceOptions = {}): void {
    const { ctx, width, height } = this;
    const alpha = opts.alpha ?? 1;
    const track = session.track;
    const theme = track.def.theme;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BACKDROP[theme];
    ctx.fillRect(0, 0, width, height);

    // Follow-camera transform. viewH maps to the full canvas height; the camera is
    // clamped inside the track world so the tiled backdrop always covers the view.
    const cam = opts.camera ?? fullTrackView(session, width / height);
    const base = height / cam.viewH;
    const fx = opts.attract || opts.noShake ? 0 : this.effects.shake;
    const sx = fx > 0 ? (Math.random() * 2 - 1) * fx : 0;
    const sy = fx > 0 ? (Math.random() * 2 - 1) * fx : 0;
    const tx = width / 2 - cam.x * base + sx * base;
    const ty = height / 2 - cam.y * base + sy * base;
    ctx.setTransform(base, 0, 0, base, tx, ty);

    // Pre-rendered diorama tiles covering the visible slice (plus room for screen shake).
    const pad = 28;
    drawTrackScene(ctx, track, {
      x: cam.x - width / (2 * base) - pad,
      y: cam.y - height / (2 * base) - pad,
      width: width / base + pad * 2,
      height: height / base + pad * 2,
    });

    // Packed grid: interpolate each racer pose once
    const poses = session.racers.map((r) => ({
      r,
      x: lerp(r.prevX, r.x, alpha),
      y: lerp(r.prevY, r.y, alpha),
      angle: lerpAngle(r.prevAngle, r.angle, alpha),
      wheel: lerp(r.prevWheelAngle, r.wheelAngle, alpha),
    }));

    // Headlights on the night circuit
    if (theme === 'night') {
      for (const p of poses) {
        this.drawHeadlights(ctx, p.x, p.y, p.angle, p.r.speed, p.r.finished);
      }
    }

    // Rubber & scuff marks
    this.effects.drawSkid(ctx);

    // Low smoke and dust
    this.effects.drawParticles(ctx, 'under');

    // Cars sorted by vertical position so lower cars overlap upper ones
    const sorted = poses.slice().sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const r = p.r;
      let carAlpha = 1;
      if (r.finished) carAlpha = 0.58;
      else if (r.ghostTimer > 0) carAlpha = 0.62 + 0.25 * Math.sin(session.clock * 30 + r.id);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      drawCar(ctx, r.config, { wheelAngle: p.wheel, slot: r.slot, alpha: carAlpha });
      ctx.restore();
    }

    // Sparkles, smoke highlights, confetti
    this.effects.drawParticles(ctx, 'over');

    // Player tags above every car. Counter-scale when the shared camera zooms out
    // so names stay readable instead of shrinking with the cars.
    const tagScale = clamp(cam.viewH / BASE_VIEW_HEIGHT, 1, 2.6);
    for (const p of poses) {
      this.drawRacerTag(ctx, p.x, p.y - 25, p.r.name, racerTheme(p.r.slot).color, p.r.finished, tagScale);
    }

    if (opts.debug) this.drawDebug(ctx, session, poses);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawScreenOverlay(ctx, width, height, theme);
  }

  /** Camera-space vignette / night falloff; never baked into world tiles. */
  private drawScreenOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemeId): void {
    const cx = w / 2;
    const cy = h / 2;
    const reach = Math.hypot(w, h) * 0.62;
    if (theme === 'night') {
      const glow = ctx.createRadialGradient(cx, cy, reach * 0.18, cx, cy, reach);
      glow.addColorStop(0, 'rgba(80,130,255,0.05)');
      glow.addColorStop(0.65, 'rgba(0,0,0,0)');
      glow.addColorStop(1, 'rgba(4,5,18,0.44)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }
    const vign = ctx.createRadialGradient(cx, cy, reach * 0.34, cx, cy, reach);
    vign.addColorStop(0, 'rgba(0,0,0,0)');
    vign.addColorStop(0.72, 'rgba(0,0,0,0)');
    vign.addColorStop(1, theme === 'night' ? 'rgba(0,0,0,0.30)' : 'rgba(30,16,4,0.20)');
    ctx.fillStyle = vign;
    ctx.fillRect(0, 0, w, h);
  }

  private drawHeadlights(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    speed: number,
    finished: boolean,
  ): void {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const fx = x + cos * 16;
    const fy = y + sin * 16;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(fx, fy);
    ctx.rotate(angle);
    const reach = 104 + Math.min(24, speed * 0.06);
    const grad = ctx.createLinearGradient(0, 0, reach, 0);
    grad.addColorStop(0, finished ? 'rgba(255,236,190,0.12)' : 'rgba(255,236,190,0.22)');
    grad.addColorStop(0.55, 'rgba(255,236,190,0.08)');
    grad.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.quadraticCurveTo(reach * 0.45, -18, reach, -31);
    ctx.lineTo(reach, 31);
    ctx.quadraticCurveTo(reach * 0.45, 18, 0, 3.5);
    ctx.closePath();
    ctx.fill();
    const pool = ctx.createRadialGradient(reach * 0.55, 0, 2, reach * 0.55, 0, 42);
    pool.addColorStop(0, 'rgba(255,232,178,0.15)');
    pool.addColorStop(1, 'rgba(255,232,178,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(reach * 0.55, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    // red tail glow
    ctx.globalCompositeOperation = 'lighter';
    const tail = ctx.createRadialGradient(-24, 0, 1, -24, 0, 18);
    tail.addColorStop(0, 'rgba(255,70,70,0.22)');
    tail.addColorStop(1, 'rgba(255,70,70,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.arc(-24, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawRacerTag(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    name: string,
    color: string,
    finished: boolean,
    scale = 1,
  ): void {
    const font = "800 8px 'Outfit Variable', system-ui, sans-serif";
    const label = name.toUpperCase();
    const shown = label.length > 10 ? `${label.slice(0, 9)}…` : label;
    ctx.save();
    ctx.font = font;
    const textW = ctx.measureText(shown).width;
    const w = Math.max(25, textW + 17);
    const h = 13.5;
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = finished ? 0.6 : 0.94;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 6.8);
    ctx.fillStyle = 'rgba(12,14,22,0.86)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-w / 2 + 5.8, 0.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbf6ea';
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(shown, -w / 2 + 10, 0.6);
    ctx.restore();
  }

  private drawDebug(
    ctx: CanvasRenderingContext2D,
    session: RaceSession,
    poses: { x: number; y: number; angle: number; r: RaceSession['racers'][number] }[],
  ): void {
    ctx.save();
    for (const p of poses) {
      const cos = Math.cos(p.angle);
      const sin = Math.sin(p.angle);
      ctx.strokeStyle = 'rgba(0,255,200,0.7)';
      ctx.lineWidth = 0.8;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(p.x + cos * 9.5 * sign, p.y + sin * 9.5 * sign, 10.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,0,0.6)';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      const hx = p.x + Math.cos(p.angle) * 34;
      const hy = p.y + Math.sin(p.angle) * 34;
      ctx.lineTo(hx, hy);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Renders the demo/attract drive used behind the title screen. */
  renderAttract(session: RaceSession, alpha: number, camera?: CameraView): void {
    this.renderRace(session, { alpha, attract: true, camera });
  }
}

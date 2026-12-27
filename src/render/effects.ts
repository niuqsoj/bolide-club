import { clamp, randomRange } from '../core/math';
import { PLAYERS } from '../content/cars';
import type { CollisionEvent } from '../sim/collision';
import type { RaceSession } from '../sim/race';
import { FIXED_DT } from '../sim/race';

type ParticleKind = 'smoke' | 'dust' | 'spark' | 'confetti' | 'ring';

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  drag: number;
  rot: number;
  vr: number;
  color: string;
  alpha: number;
  gravity: number;
}

const MAX_PARTICLES = 520;
const CONFETTI_COLORS = ['#ff5c45', '#ffd23f', '#2ed6a6', '#22b8e6', '#9a6bff', '#ff7eb6', '#fff4e0'];
/** Skid layer resolution relative to world units. */
const SKID_SCALE = 1.5;

export class RaceEffects {
  particles: Particle[] = [];
  private skidCanvas: HTMLCanvasElement;
  private skidCtx: CanvasRenderingContext2D;
  private skidWorldW = 2300;
  private skidWorldH = 1400;
  private prevRear = new Map<number, { lx: number; ly: number; rx: number; ry: number; valid: boolean }>();
  private smokeAcc = new Map<number, number>();
  private dustAcc = new Map<number, number>();
  private wasFinished = new Set<number>();
  private seeded = false;
  shake = 0;
  private lastSession: RaceSession | null = null;

  constructor() {
    this.skidCanvas = document.createElement('canvas');
    this.skidCanvas.width = Math.round(this.skidWorldW * SKID_SCALE);
    this.skidCanvas.height = Math.round(this.skidWorldH * SKID_SCALE);
    this.skidCtx = this.skidCanvas.getContext('2d')!;
    this.skidCtx.setTransform(SKID_SCALE, 0, 0, SKID_SCALE, 0, 0);
  }

  /** Match the persistent skid layer to the current track's world size. */
  private ensureSkidLayer(track: { world: { width: number; height: number } }): void {
    const w = track.world.width;
    const h = track.world.height;
    if (w === this.skidWorldW && h === this.skidWorldH) return;
    this.skidWorldW = w;
    this.skidWorldH = h;
    this.skidCanvas.width = Math.round(w * SKID_SCALE);
    this.skidCanvas.height = Math.round(h * SKID_SCALE);
    this.skidCtx.setTransform(SKID_SCALE, 0, 0, SKID_SCALE, 0, 0);
  }

  reset(): void {
    this.particles.length = 0;
    this.prevRear.clear();
    this.smokeAcc.clear();
    this.dustAcc.clear();
    this.wasFinished.clear();
    this.shake = 0;
    this.skidCtx.clearRect(0, 0, this.skidWorldW, this.skidWorldH);
    this.seeded = false;
  }

  /** Advance particle FX and react to a race simulation step. */
  step(session: RaceSession, events: CollisionEvent[], dt = FIXED_DT): void {
    if (this.lastSession !== session) {
      this.ensureSkidLayer(session.track);
      this.reset();
      this.lastSession = session;
      for (const r of session.racers) {
        if (r.finished) this.wasFinished.add(r.id);
      }
    }
    if (session.phase === 'countdown') {
      this.updateParticles(dt);
      this.shake = 0;
      return;
    }

    const track = session.track;
    for (const r of session.racers) {
      // --- Skid marks -------------------------------------------------------
      const cos = Math.cos(r.angle);
      const sin = Math.sin(r.angle);
      const rearOff = -12.4;
      const sideOff = 7.3;
      const lx = r.x + cos * rearOff - sin * -sideOff;
      const ly = r.y + sin * rearOff + cos * -sideOff;
      const rx = r.x + cos * rearOff - sin * sideOff;
      const ry = r.y + sin * rearOff + cos * sideOff;
      const prev = this.prevRear.get(r.id);
      const skidStrength = Math.max(r.skidRear, r.skidFront * 0.55);
      const moving = r.speed > 45;
      if (prev && prev.valid && moving && skidStrength > 0.16 && r.ghostTimer <= 0) {
        const dist = Math.hypot(lx - prev.lx, ly - prev.ly);
        if (dist < 40) {
          const onDirt = track.surfaceAtU(r.nearestU) === 'dirt';
          const alpha = clamp(skidStrength * (onDirt ? 0.34 : 0.42), 0, 0.52);
          const col = onDirt ? `rgba(72,46,28,${alpha})` : `rgba(20,21,27,${alpha})`;
          const ctx = this.skidCtx;
          ctx.strokeStyle = col;
          ctx.lineCap = 'round';
          ctx.lineWidth = 3.1;
          ctx.beginPath();
          ctx.moveTo(prev.lx, prev.ly);
          ctx.lineTo(lx, ly);
          ctx.moveTo(prev.rx, prev.ry);
          ctx.lineTo(rx, ry);
          ctx.stroke();
          if (r.skidRear > 0.55 && !onDirt) {
            // dual rear tires for a fatter, darker slide when the handbrake is down
            ctx.strokeStyle = `rgba(15,16,21,${alpha * 0.6})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(prev.lx - sin * 3.6, prev.ly + cos * 3.6);
            ctx.lineTo(lx - sin * 3.6, ly + cos * 3.6);
            ctx.moveTo(prev.rx + sin * 3.6, prev.ry - cos * 3.6);
            ctx.lineTo(rx + sin * 3.6, ry - cos * 3.6);
            ctx.stroke();
          }
        }
      }
      this.prevRear.set(r.id, { lx, ly, rx, ry, valid: true });

      // --- Tire smoke / dirt dust ------------------------------------------
      if (!r.finished && r.speed > 55) {
        const onDirt = track.surfaceAtU(r.nearestU) === 'dirt';
        const rearSlip = Math.abs(r.skidRear);
        const drift = rearSlip > 0.28 && r.speed > 80;
        let rate = drift ? (onDirt ? 18 : 26) * clamp(rearSlip, 0.3, 1.2) : 0;
        if (onDirt) rate += clamp(r.speed / 300, 0, 1) * 10;
        rate += (drift ? 1 : 0) * (r.rough > 0.5 ? 8 : 0);
        const acc = (this.smokeAcc.get(r.id) ?? 0) + rate * dt;
        let count = Math.floor(acc);
        this.smokeAcc.set(r.id, acc - count);
        count = Math.min(count, 3);
        for (let k = 0; k < count; k++) {
          const side = Math.random() < 0.5 ? -1 : 1;
          const ox = r.x + cos * (rearOff - 1.5) - sin * side * sideOff;
          const oy = r.y + sin * (rearOff - 1.5) + cos * side * sideOff;
          if (onDirt) {
            this.emitDust(ox + randomRange(Math.random, -3, 3), oy + randomRange(Math.random, -3, 3), -cos * 30 + randomRange(Math.random, -22, 22), -sin * 30 + randomRange(Math.random, -22, 22), 0.75 + Math.random() * 0.5, 4 + Math.random() * 3.5, 0.24 + Math.random() * 0.12);
          } else {
            this.emitSmoke(ox + randomRange(Math.random, -2, 2), oy + randomRange(Math.random, -2, 2), -cos * 22 + randomRange(Math.random, -16, 16), -sin * 22 + randomRange(Math.random, -16, 16), 0.55 + Math.random() * 0.45, 3 + Math.random() * 2.4, 0.26 * clamp(rearSlip + 0.2, 0.3, 1));
          }
        }
      }

      // --- Finish confetti --------------------------------------------------
      if (r.finished && !this.wasFinished.has(r.id)) {
        this.wasFinished.add(r.id);
        this.emitConfetti(r.x, r.y, 46, PLAYERS[r.slot % PLAYERS.length]?.color ?? '#ffd23f');
        this.addShake(4);
      }

      // --- Ambient heavy dust while driving on dirt even without sliding ----
      const onDirtNow = track.surfaceAtU(r.nearestU) === 'dirt';
      if (onDirtNow && r.speed > 90 && !r.finished) {
        const acc = (this.dustAcc.get(r.id) ?? 0) + 5.5 * dt * clamp(r.speed / 220, 0.4, 1.3);
        let n = Math.floor(acc);
        this.dustAcc.set(r.id, acc - n);
        n = Math.min(n, 2);
        for (let k = 0; k < n; k++) {
          this.emitDust(
            r.x - cos * 15 + randomRange(Math.random, -5, 5),
            r.y - sin * 15 + randomRange(Math.random, -5, 5),
            -cos * 26 + randomRange(Math.random, -16, 16),
            -sin * 26 + randomRange(Math.random, -16, 16),
            0.7 + Math.random() * 0.4,
            3 + Math.random() * 2.5,
            0.15 + Math.random() * 0.08,
          );
        }
      }
    }

    // --- Collision sparks -----------------------------------------------------
    for (const ev of events) {
      const strength = ev.strength;
      if (strength < 28) continue;
      const n = clamp(Math.round(strength / 28), 2, 12);
      for (let i = 0; i < n; i++) {
        const base = Math.atan2(ev.ny, ev.nx) + (ev.type === 'wall' ? 0 : randomRange(Math.random, -1.2, 1.2));
        const a = base + randomRange(Math.random, -0.9, 0.9);
        const sp = randomRange(Math.random, 60, 190) * clamp(strength / 160, 0.5, 1.6);
        this.emitSpark(ev.x + randomRange(Math.random, -3, 3), ev.y + randomRange(Math.random, -3, 3), Math.cos(a) * sp, Math.sin(a) * sp, 0.22 + Math.random() * 0.24, '#ffd45c');
      }
      if (strength > 70) {
        this.emitSmoke(ev.x, ev.y, randomRange(Math.random, -20, 20), randomRange(Math.random, -20, 20), 0.6, 5, 0.22);
      }
      this.addShake(clamp(strength / 85, 0.5, 5.5));
    }

    this.updateParticles(dt);
    this.shake *= Math.exp(-7 * dt);
    if (this.shake < 0.02) this.shake = 0;
    void this.seeded;
    void this.dustAcc;
  }

  /** Particles-only advance (used if needed while the overlay is up). */
  updateParticles(dt: number): void {
    const arr = this.particles;
    let write = 0;
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vy *= d;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.size += p.grow * dt;
      p.rot += p.vr * dt;
      arr[write++] = p;
    }
    arr.length = write;
  }

  addShake(amount: number): void {
    this.shake = Math.min(10, Math.max(this.shake, amount));
  }

  private push(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(p);
  }

  emitSmoke(x: number, y: number, vx: number, vy: number, life: number, size: number, alpha: number): void {
    this.push({
      kind: 'smoke', x, y, vx, vy, life, maxLife: life, size, grow: 20, drag: 2.2, rot: 0, vr: 0,
      color: '#f4f1e9', alpha, gravity: 0,
    });
  }

  emitDust(x: number, y: number, vx: number, vy: number, life: number, size: number, alpha: number): void {
    this.push({
      kind: 'dust', x, y, vx, vy, life, maxLife: life, size, grow: 16, drag: 2.0, rot: 0, vr: 0,
      color: '#b98b62', alpha, gravity: 0,
    });
  }

  emitSpark(x: number, y: number, vx: number, vy: number, life: number, color: string): void {
    this.push({
      kind: 'spark', x, y, vx, vy, life, maxLife: life, size: 1.4 + Math.random() * 1.4, grow: -1.2, drag: 1.2, rot: 0, vr: 0,
      color, alpha: 1, gravity: 0,
    });
  }

  emitConfetti(x: number, y: number, count: number, accent: string): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = randomRange(Math.random, 60, 280);
      const life = 1.5 + Math.random() * 1.6;
      this.push({
        kind: 'confetti',
        x: x + randomRange(Math.random, -8, 8),
        y: y + randomRange(Math.random, -8, 8),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life,
        maxLife: life,
        size: randomRange(Math.random, 2.4, 4.6),
        grow: -0.4,
        drag: 1.5,
        rot: Math.random() * Math.PI * 2,
        vr: randomRange(Math.random, -12, 12),
        color: Math.random() < 0.2 ? accent : CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        alpha: 0.95,
        gravity: 70,
      });
    }
  }

  emitRing(x: number, y: number, color = '#fff4dc', size = 20): void {
    this.push({
      kind: 'ring', x, y, vx: 0, vy: 0, life: 0.55, maxLife: 0.55, size, grow: 185, drag: 0, rot: 0, vr: 0,
      color, alpha: 0.65, gravity: 0,
    });
  }

  /** Draw skid marks & particles beneath/above cars (caller controls transform). */
  drawSkid(ctx: CanvasRenderingContext2D): void {
    ctx.drawImage(this.skidCanvas, 0, 0, this.skidWorldW, this.skidWorldH);
  }

  drawParticles(ctx: CanvasRenderingContext2D, layer: 'under' | 'over' = 'over'): void {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      if (p.kind === 'smoke' || p.kind === 'dust') {
        if (layer !== 'under') continue;
        const a = p.alpha * Math.sin(Math.min(1, (1 - t) * 8) * Math.PI * 0.5) * Math.min(1, t * 2.2);
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size), 0, Math.PI * 2);
        ctx.fill();
      } else if (layer === 'over') {
        if (p.kind === 'spark') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, t * 1.8);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
          ctx.stroke();
          ctx.restore();
        } else if (p.kind === 'confetti') {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, t * 4));
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
          ctx.restore();
        } else if (p.kind === 'ring') {
          ctx.save();
          ctx.globalAlpha = p.alpha * t;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3 * t + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

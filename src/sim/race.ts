import { angleDiff, clamp } from '../core/math';
import { MAX_PLAYERS, type CarConfig } from '../content/cars';
import { resolveCarPair, resolveCarWalls, type CollisionEvent } from './collision';
import {
  CAR_CIRCLE_RADIUS,
  EMPTY_INPUT,
  TUNING,
  createCarBody,
  resetCarBody,
  stepCar,
  type CarBody,
  type CarInput,
} from './physics';
import { SURFACES, type Track } from './track';

export const FIXED_DT = 1 / 120;
export const COUNTDOWN_SECONDS = 3.0;
export const FINISH_DELAY = 1.5;

export type AiLevel = 'chill' | 'club' | 'pro';
export const AI_LEVELS: AiLevel[] = ['chill', 'club', 'pro'];
export const AI_PACE: Record<AiLevel, { speed: number; corner: number }> = {
  chill: { speed: 188, corner: 0.52 },
  club: { speed: 218, corner: 0.6 },
  pro: { speed: 244, corner: 0.68 },
};

export function isAiLevel(value: unknown): value is AiLevel {
  return value === 'chill' || value === 'club' || value === 'pro';
}

export interface RacerSpec {
  slot: number;
  deviceId: string;
  config: CarConfig;
  name?: string;
  isAI?: boolean;
  aiLevel?: AiLevel;
}

export interface Racer extends CarBody {
  id: number;
  slot: number;
  deviceId: string;
  config: CarConfig;
  name: string;
  isAI: boolean;
  aiLevel: AiLevel | null;
  aiCorner: number;
  gridIndex: number;
  /** Completed laps. */
  lap: number;
  /** Next checkpoint index to cross (0 = finish line). */
  nextCp: number;
  lapStartTime: number;
  lapTimes: number[];
  bestLap: number | null;
  finished: boolean;
  finishTime: number | null;
  finishOrder: number;
  position: number;
  progressDistance: number;
  wrongWayTime: number;
  autopilot: boolean;
  autopilotSpeed: number;
  laneOffset: number;
  ghostTimer: number;
  lastResetAt: number;
  nearestU: number;
  nearestSide: number;
  aiStuck: number;
  aiReverse: number;
  aiWedge: number;
}

export interface RaceOptions {
  track: Track;
  laps: number;
  racers: RacerSpec[];
  countdown?: boolean;
  demo?: boolean;
}

export interface RaceResultRow {
  racerId: number;
  slot: number;
  name: string;
  isAI: boolean;
  position: number;
  finished: boolean;
  finishTime: number | null;
  bestLap: number | null;
  lapTimes: number[];
  progressDistance: number;
}

export class RaceSession {
  readonly track: Track;
  readonly laps: number;
  readonly demo: boolean;
  readonly racers: Racer[] = [];
  readonly countdownTotal: number;

  phase: 'countdown' | 'racing' | 'done' = 'countdown';
  countdown: number;
  goFlash = 0;
  time = 0;
  finishDelay = 0;
  lastEvents: CollisionEvent[] = [];
  private finishCounter = 0;
  private demoStartClock = 0;

  constructor(opts: RaceOptions) {
    this.track = opts.track;
    this.laps = opts.laps;
    this.demo = !!opts.demo;
    this.countdownTotal = opts.countdown === false ? 0 : COUNTDOWN_SECONDS;
    this.countdown = this.countdownTotal;
    this.phase = this.countdownTotal > 0 ? 'countdown' : 'racing';

    const slots = this.track.gridSlots;
    const maxLane = Math.max(0, this.track.halfWidth - 24);
    const demoLanes = [-0.34, 0.34, -0.18, 0.18, 0, 0];
    const aiLanes = [-0.32, 0.32, -0.1, 0.1];
    const demoSpeeds = [0.985, 1.0, 0.975, 0.995, 0.965, 1.005];
    const aiSpeeds = [1.0, 0.975, 0.955, 1.015];
    opts.racers.forEach((spec, i) => {
      const grid = slots[Math.min(i, slots.length - 1)];
      const base = createCarBody(grid.x, grid.y, grid.angle);
      const isAI = !!(opts.demo || spec.isAI);
      const aiLevel: AiLevel = spec.aiLevel && isAiLevel(spec.aiLevel) ? spec.aiLevel : 'club';
      const aiIndex = (((spec.slot - MAX_PLAYERS) % aiLanes.length) + aiLanes.length) % aiLanes.length;
      const pace = AI_PACE[aiLevel];
      const speedScale = opts.demo
        ? demoSpeeds[i % demoSpeeds.length]
        : spec.isAI
          ? aiSpeeds[aiIndex]
          : 1;
      const laneFrac = opts.demo
        ? demoLanes[i % demoLanes.length]
        : spec.isAI
          ? aiLanes[aiIndex]
          : 0;
      const racer: Racer = {
        ...base,
        id: i,
        slot: spec.slot,
        deviceId: spec.deviceId,
        config: spec.config,
        name: spec.name?.trim() || (spec.isAI ? `AI ${aiIndex + 1}` : `P${spec.slot + 1}`),
        isAI,
        aiLevel: spec.isAI ? aiLevel : null,
        aiCorner: spec.isAI ? pace.corner : 0.6,
        gridIndex: i,
        lap: 0,
        nextCp: 1,
        lapStartTime: 0,
        lapTimes: [],
        bestLap: null,
        finished: false,
        finishTime: null,
        finishOrder: -1,
        position: i + 1,
        progressDistance: 0,
        wrongWayTime: 0,
        autopilot: isAI,
        autopilotSpeed: isAI ? pace.speed * speedScale : 205,
        laneOffset: laneFrac * maxLane,
        ghostTimer: 0,
        lastResetAt: -10,
        nearestU: 0,
        nearestSide: 0,
        aiStuck: 0,
        aiReverse: 0,
        aiWedge: 0,
      };
      const near = this.track.nearest(racer.x, racer.y);
      racer.nearestU = near.u;
      racer.nearestSide = near.side;
      racer.progressDistance = near.s;
      this.racers.push(racer);
    });
    this.updateStandings();
  }

  /** Advance the simulation by one fixed timestep. */
  fixedStep(dt: number, inputs: CarInput[] = []): void {
    this.lastEvents = [];
    if (this.phase === 'done') return;

    const track = this.track;

    if (this.phase === 'countdown') {
      for (let i = 0; i < this.racers.length; i++) {
        const racer = this.racers[i];
        const input = inputs[i] ?? EMPTY_INPUT;
        stepCar(racer, { ...input, handbrake: false }, SURFACES.asphalt, dt, true);
      }
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.phase = 'racing';
        this.goFlash = 1.0;
        this.time = 0;
        for (const r of this.racers) r.lapStartTime = 0;
      }
      this.updateStandings();
      return;
    }

    this.time += dt;
    this.goFlash = Math.max(0, this.goFlash - dt);
    this.demoStartClock += dt;

    // --- Step every car -------------------------------------------------------
    for (let i = 0; i < this.racers.length; i++) {
      const racer = this.racers[i];
      const near = track.nearest(racer.x, racer.y);
      racer.nearestU = near.u;
      racer.nearestSide = near.side;
      const surface = SURFACES[track.surfaceAtU(near.u)];

      let input: CarInput;
      if (racer.finished || racer.autopilot) {
        this.updateAiRecovery(racer, dt);
        input = racer.finished
          ? this.autopilotInput(racer, 120, 0.6)
          : this.autopilotInput(racer, racer.autopilotSpeed, racer.aiCorner);
      } else {
        input = inputs[i] ?? EMPTY_INPUT;
      }
      stepCar(racer, input, surface, dt);
    }

    // --- Collisions -----------------------------------------------------------
    for (let i = 0; i < this.racers.length; i++) {
      const racer = this.racers[i];
      resolveCarWalls(racer, track, i, this.lastEvents);
    }
    for (const racer of this.racers) {
      if (racer.ghostTimer > 0) racer.ghostTimer = Math.max(0, racer.ghostTimer - dt);
    }
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.ghostTimer > 0) continue;
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        if (b.ghostTimer > 0) continue;
        // Finished cars and reset ghosts pass through other cars.
        if (a.finished || b.finished) continue;
        resolveCarPair(a, b, i, j, this.lastEvents);
      }
    }

    // --- Lap & checkpoint logic ----------------------------------------------
    for (const racer of this.racers) {
      if (racer.finished) continue;
      this.checkGates(racer);
      const near = track.nearest(racer.x, racer.y);
      racer.nearestU = near.u;
      racer.nearestSide = near.side;

      // Wrong-way timer (HUD warning): check where the car is actually moving along the track.
      const along = racer.speed > 20 ? (racer.vx * near.tx + racer.vy * near.ty) / racer.speed : 0;
      if (along < -0.3 && racer.speed > 40) {
        racer.wrongWayTime = Math.min(4, racer.wrongWayTime + dt);
      } else {
        racer.wrongWayTime = Math.max(0, racer.wrongWayTime - dt * 2.5);
      }
    }

    // --- Finish handling ------------------------------------------------------
    if (this.finishDelay > 0) {
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) {
        this.finishDelay = 0;
        this.phase = 'done';
      }
    }

    this.updateStandings();
  }

  private checkGates(racer: Racer): void {
    const cp = this.track.checkpoints[racer.nextCp];
    if (!cp) return;
    const prevSide = (racer.prevX - cp.x) * cp.tx + (racer.prevY - cp.y) * cp.ty;
    const curSide = (racer.x - cp.x) * cp.tx + (racer.y - cp.y) * cp.ty;
    if (!(prevSide < 0 && curSide >= 0)) return;
    // Lateral check at the crossing point.
    const curLat = (racer.x - cp.x) * cp.nx + (racer.y - cp.y) * cp.ny;
    const prevLat = (racer.prevX - cp.x) * cp.nx + (racer.prevY - cp.y) * cp.ny;
    const lat = Math.abs(curSide) > 1e-6 ? curLat : prevLat;
    if (Math.abs(lat) > cp.halfWidth + 8) return;

    if (racer.nextCp === 0) {
      // Crossed the finish line with all checkpoints collected: complete a lap.
      const lapTime = Math.max(0, this.time - racer.lapStartTime);
      racer.lapTimes.push(lapTime);
      racer.bestLap = racer.bestLap == null ? lapTime : Math.min(racer.bestLap, lapTime);
      racer.lapStartTime = this.time;
      racer.lap += 1;
      racer.nextCp = 1;
      if (racer.lap >= this.laps) {
        racer.finished = true;
        racer.finishTime = this.time;
        racer.finishOrder = this.finishCounter++;
        racer.autopilot = true;
        racer.ghostTimer = 0;
        if (this.racers.every((r) => r.finished) && this.finishDelay <= 0) {
          this.finishDelay = FINISH_DELAY;
        }
      }
    } else {
      racer.nextCp = (racer.nextCp + 1) % this.track.checkpoints.length;
    }
  }

  /** Teleport a stuck car back onto the centre line at its current track position. */
  resetRacer(racerId: number): boolean {
    if (this.phase !== 'racing') return false;
    const racer = this.racers[racerId];
    if (!racer || racer.finished) return false;
    if (this.time - racer.lastResetAt < 0.35) return false;
    const near = this.track.nearest(racer.x, racer.y);
    const s = this.track.sampleAtU(near.u);
    resetCarBody(racer, s.x, s.y, Math.atan2(s.ty, s.tx));
    racer.ghostTimer = 0.9;
    racer.lastResetAt = this.time;
    racer.wrongWayTime = 0;
    return true;
  }

  setAutopilot(racerId: number, on: boolean): void {
    const r = this.racers[racerId];
    if (r) r.autopilot = on;
  }

  private updateAiRecovery(r: Racer, dt: number): void {
    if (this.phase !== 'racing') return;
    if (r.finished) {
      r.aiStuck = 0;
      r.aiWedge = 0;
      r.aiReverse = 0;
      return;
    }
    if (r.aiReverse > 0) {
      r.aiReverse = Math.max(0, r.aiReverse - dt);
      r.aiWedge += dt;
    } else if (r.speed < 24) {
      r.aiStuck += dt;
      r.aiWedge += dt;
    } else {
      r.aiStuck = Math.max(0, r.aiStuck - dt * 2.5);
      r.aiWedge = Math.max(0, r.aiWedge - dt * 4);
    }
    // Failsafe: if reversing out of a wall wedge keeps failing, place the car back
    // on the centre line at its current track position (checkpoints are preserved).
    if (r.aiWedge > 2.2) {
      const near = this.track.nearest(r.x, r.y);
      const s = this.track.sampleAtU(near.u);
      resetCarBody(r, s.x, s.y, Math.atan2(s.ty, s.tx));
      r.ghostTimer = 0.9;
      r.wrongWayTime = 0;
      r.aiStuck = 0;
      r.aiWedge = 0;
      r.aiReverse = 0;
      return;
    }
    if (r.aiReverse <= 0 && r.aiStuck > 0.65) {
      r.aiStuck = 0;
      r.aiReverse = 0.9;
    }
  }

  private autopilotInput(r: Racer, maxSpeed: number, cornerFactor = 0.6): CarInput {
    const track = this.track;
    const near = track.nearest(r.x, r.y);
    const speed = r.speed;
    const lookDist = 46 + speed * 0.26;
    const targetSample = track.sampleAtS(near.s + lookDist);
    const maxLane = Math.max(0, track.halfWidth - 22);
    let lane = clamp(r.laneOffset, -maxLane, maxLane);

    let closeGap = Infinity;
    let blockSpeed = 0;
    if (r.isAI && !r.finished) {
      // Gentle line weave keeps the AI pack lively without leaving its lane.
      lane += Math.sin((this.time + r.id * 1.7) * 0.55) * Math.min(4, maxLane * 0.14);
      // Look ahead for a car in the same lane corridor, move to the other side
      // and ease off if the gap closes.
      for (const other of this.racers) {
        if (other === r || other.ghostTimer > 0) continue;
        const otherS = other.nearestU * track.length;
        let ds = otherS - near.s;
        if (ds > track.length / 2) ds -= track.length;
        if (ds < -track.length / 2) ds += track.length;
        if (ds <= 6 || ds > 86) continue;
        if (Math.abs(other.nearestSide - near.side) > 23) continue;
        const preferSide = other.nearestSide >= 0 ? -1 : 1;
        lane = clamp(lane + preferSide * Math.min(24, track.halfWidth * 0.34), -maxLane, maxLane);
        closeGap = ds;
        blockSpeed = other.speed;
        break;
      }
    }

    const tx = targetSample.x + targetSample.nx * lane;
    const ty = targetSample.y + targetSample.ny * lane;
    const desired = Math.atan2(ty - r.y, tx - r.x);
    const diff = angleDiff(r.angle, desired);
    const steer = clamp(diff * 2.2, -1, 1);

    // Reversing out of a wall wedge: steer so the nose swings toward the target.
    if (r.aiReverse > 0) {
      return { throttle: 0, brake: 1, steer: -steer, handbrake: false };
    }

    // Curvature estimate from tangents ~35px and ~100px ahead.
    const sA = track.sampleAtS(near.s + 30);
    const sB = track.sampleAtS(near.s + 105);
    const angA = Math.atan2(sA.ty, sA.tx);
    const angB = Math.atan2(sB.ty, sB.tx);
    const curvature = Math.abs(angleDiff(angA, angB)) / 75;
    const cornerSpeed = Math.sqrt((cornerFactor * TUNING.grip) / Math.max(curvature, 0.0006));
    const targetSpeed = clamp(Math.min(maxSpeed, cornerSpeed), 75, maxSpeed);
    // Extra caution when the car is not yet pointing at the target.
    let speedCap = targetSpeed * clamp(1 - Math.abs(diff) * 0.55, 0.42, 1);
    if (closeGap < 30) speedCap = Math.min(speedCap, Math.max(70, blockSpeed + 14));

    let throttle = 0;
    let brake = 0;
    if (speed < speedCap) throttle = clamp((speedCap - speed) / 40, 0.25, 1);
    else if (speed > speedCap + 28) brake = clamp((speed - speedCap - 28) / 60, 0.2, 1);

    // Recover if the autopilot car is nearly stopped or facing backwards.
    if (speed < 14 && this.phase === 'racing') {
      const forwardDot = Math.cos(r.angle) * near.tx + Math.sin(r.angle) * near.ty;
      if (forwardDot < -0.2) {
        return { throttle: 0, brake: 0.75, steer: -steer, handbrake: false };
      }
    }
    return { throttle, brake, steer, handbrake: false };
  }

  updateStandings(): void {
    const t = this.track;
    for (const r of this.racers) {
      const near = t.nearest(r.x, r.y);
      r.nearestU = near.u;
      r.nearestSide = near.side;
      r.progressDistance = r.lap + near.u;
    }
    const sorted = this.racers.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.progressDistance - a.progressDistance;
    });
    sorted.forEach((r, i) => (r.position = i + 1));
  }

  sortedRacers(): Racer[] {
    return this.racers.slice().sort((a, b) => a.position - b.position);
  }

  results(): RaceResultRow[] {
    this.updateStandings();
    return this.sortedRacers().map((r) => ({
      racerId: r.id,
      slot: r.slot,
      name: r.name,
      isAI: r.isAI,
      position: r.position,
      finished: r.finished,
      finishTime: r.finishTime,
      bestLap: r.bestLap,
      lapTimes: r.lapTimes.slice(),
      progressDistance: r.progressDistance,
    }));
  }

  /** True once the chequered flag has been shown and the short cooldown elapsed. */
  get complete(): boolean {
    return this.phase === 'done';
  }

  /** Winner's current lap for the HUD (1-based). */
  leaderLap(): number {
    let best = 1;
    for (const r of this.racers) {
      const lap = r.finished ? this.laps : Math.min(this.laps, r.lap + 1);
      if (lap > best) best = lap;
    }
    return best;
  }

  /** Seconds since race start, used by the demo scene too. */
  get clock(): number {
    return this.demo ? this.demoStartClock : this.time;
  }
}

export { CAR_CIRCLE_RADIUS };

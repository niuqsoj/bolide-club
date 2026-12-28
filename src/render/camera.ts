import { clamp, lerp } from '../core/math';
import type { RaceSession } from '../sim/race';

/** Default vertical slice of the world shown on screen, in world units. */
export const BASE_VIEW_HEIGHT = 600;
/** Extra world-space breathing room around the framed cars. */
export const FRAME_PAD_X = 80;
export const FRAME_PAD_Y = 64;
/** Lookahead reaches this many world units in front of a car at speed. */
export const MAX_LOOKAHEAD = 108;

const POS_LAMBDA = 7.5;
const ZOOM_OUT_LAMBDA = 11;
const ZOOM_IN_LAMBDA = 4.2;

export interface CameraView {
  /** Centre of the view in world coordinates. */
  x: number;
  y: number;
  /** Visible world height. Visible width = viewH * aspect. */
  viewH: number;
  aspect: number;
  worldW: number;
  worldH: number;
}

export interface CameraPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface CameraGoal {
  x: number;
  y: number;
  viewH: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Interpolated, lookahead-shifted focus points for one camera update. */
export function raceCameraPoints(session: RaceSession, alpha: number): CameraPoint[] {
  const racers = session.racers;
  if (racers.length === 0) return [];
  // Real races follow the human drivers only; AI opponents are tracked on the minimap.
  // AI-only sessions (title demo) frame every car.
  const humans = racers.filter((r) => !r.isAI);
  const focus = humans.length > 0 ? humans : racers;
  // Once someone finishes they become a ghost on autopilot; keep the camera on the racers still fighting.
  const unfinished = focus.filter((r) => !r.finished);
  const active = unfinished.length > 0 ? unfinished : focus;
  return active.map((r) => {
    const x = lerp(r.prevX, r.x, alpha);
    const y = lerp(r.prevY, r.y, alpha);
    const speed = Math.hypot(r.vx, r.vy);
    let lx = 0;
    let ly = 0;
    if (speed > 20) {
      const lead = Math.min(MAX_LOOKAHEAD, speed * 0.3);
      lx = (r.vx / speed) * lead;
      ly = (r.vy / speed) * lead;
    }
    return { x: x + lx, y: y + ly, vx: r.vx, vy: r.vy };
  });
}

export function computeCameraGoal(
  points: CameraPoint[],
  aspect: number,
  worldW: number,
  worldH: number,
  baseViewH = BASE_VIEW_HEIGHT,
): CameraGoal {
  const safeAspect = Math.max(0.5, aspect);
  // Never zoom out past the whole world: the backdrop tiles end at the world edge.
  const maxViewH = Math.max(120, Math.min(worldH, worldW / safeAspect));
  if (points.length === 0) {
    return { x: worldW / 2, y: worldH / 2, viewH: Math.min(baseViewH, maxViewH) };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const neededW = maxX - minX + FRAME_PAD_X * 2;
  const neededH = maxY - minY + FRAME_PAD_Y * 2;
  const viewH = clamp(Math.max(baseViewH, neededH, neededW / safeAspect), 120, maxViewH);
  const halfW = (viewH * safeAspect) / 2;
  const halfH = viewH / 2;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    x: clampCenter(cx, halfW, worldW),
    y: clampCenter(cy, halfH, worldH),
    viewH,
  };
}

function clampCenter(c: number, half: number, worldSize: number): number {
  if (worldSize <= half * 2) return worldSize / 2;
  return clamp(c, half, worldSize - half);
}

/**
 * Smooth follow camera. Pure state + math (no DOM), so it can be unit-tested in Node.
 * Pan and zoom are damped; screen shake is applied by the renderer and never feeds back here.
 */
export class FollowCamera {
  x = 0;
  y = 0;
  viewH = BASE_VIEW_HEIGHT;
  worldW = 2300;
  worldH = 1400;
  aspect = 16 / 9;
  initialized = false;

  get viewW(): number {
    return this.viewH * this.aspect;
  }

  /** Snap straight to the ideal framing for this session. */
  reset(session: RaceSession, alpha: number, aspect: number, baseViewH = BASE_VIEW_HEIGHT): void {
    this.follow(session, alpha, 0, aspect, true, baseViewH);
  }

  follow(
    session: RaceSession,
    alpha: number,
    dt: number,
    aspect: number,
    snap = false,
    baseViewH = BASE_VIEW_HEIGHT,
  ): void {
    const worldW = session.track.world.width;
    const worldH = session.track.world.height;
    if (worldW !== this.worldW || worldH !== this.worldH) {
      this.worldW = worldW;
      this.worldH = worldH;
      this.initialized = false;
    }
    this.aspect = Math.max(0.5, aspect);
    const goal = computeCameraGoal(raceCameraPoints(session, alpha), this.aspect, worldW, worldH, baseViewH);
    const step = Math.max(0, dt);
    if (!this.initialized || snap) {
      this.x = goal.x;
      this.y = goal.y;
      this.viewH = goal.viewH;
      this.initialized = true;
    } else if (step > 0) {
      const kp = 1 - Math.exp(-POS_LAMBDA * step);
      this.x += (goal.x - this.x) * kp;
      this.y += (goal.y - this.y) * kp;
      const lambda = goal.viewH > this.viewH ? ZOOM_OUT_LAMBDA : ZOOM_IN_LAMBDA;
      this.viewH += (goal.viewH - this.viewH) * (1 - Math.exp(-lambda * step));
    }
    this.clampToWorld();
  }

  clampToWorld(): void {
    const maxViewH = Math.max(120, Math.min(this.worldH, this.worldW / this.aspect));
    this.viewH = clamp(this.viewH, 120, maxViewH);
    this.x = clampCenter(this.x, this.viewW / 2, this.worldW);
    this.y = clampCenter(this.y, this.viewH / 2, this.worldH);
  }

  view(session: RaceSession): CameraView {
    return {
      x: this.x,
      y: this.y,
      viewH: this.viewH,
      aspect: this.aspect,
      worldW: session.track.world.width,
      worldH: session.track.world.height,
    };
  }

  /** Visible world rectangle, used by the minimap and drawing culling. */
  rect(): Rect {
    return {
      x: this.x - this.viewW / 2,
      y: this.y - this.viewH / 2,
      width: this.viewW,
      height: this.viewH,
    };
  }
}

/** Project a world point to CSS-pixel space for a viewport of cssW × cssH. */
export function worldToScreen(
  view: CameraView,
  wx: number,
  wy: number,
  cssW: number,
  cssH: number,
): { x: number; y: number } {
  const scale = cssH / view.viewH;
  return {
    x: (wx - view.x) * scale + cssW / 2,
    y: (wy - view.y) * scale + cssH / 2,
  };
}

/** Stereo pan (-0.75..0.75) for a sound at world x, relative to what is on screen. */
export function cameraPanX(view: CameraView, worldX: number): number {
  const halfW = (view.viewH * view.aspect) / 2;
  return clamp((worldX - view.x) / Math.max(1, halfW), -1, 1) * 0.75;
}

/** Fallback view that frames the whole track when no camera rig has been primed yet. */
export function fullTrackView(session: RaceSession, aspect: number): CameraView {
  const worldW = session.track.world.width;
  const worldH = session.track.world.height;
  const viewH = Math.min(worldH, worldW / Math.max(0.5, aspect));
  return { x: worldW / 2, y: worldH / 2, viewH, aspect: Math.max(0.5, aspect), worldW, worldH };
}

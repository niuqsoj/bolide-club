import { clamp } from '../core/math';
import { CAR_CIRCLE_OFFSET, CAR_CIRCLE_RADIUS, TUNING, type CarBody } from './physics';
import type { Track } from './track';

export interface CollisionEvent {
  type: 'wall' | 'car';
  carA: number;
  carB: number;
  strength: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
}

const WALL_RESTITUTION = 0.1;
const WALL_FRICTION = 0.32;
const CAR_RESTITUTION = 0.24;
const CAR_FRICTION = 0.2;

function circleCenters(car: CarBody): { fx: number; fy: number; rx: number; ry: number } {
  const c = Math.cos(car.angle);
  const s = Math.sin(car.angle);
  return {
    fx: car.x + c * CAR_CIRCLE_OFFSET,
    fy: car.y + s * CAR_CIRCLE_OFFSET,
    rx: car.x - c * CAR_CIRCLE_OFFSET,
    ry: car.y - s * CAR_CIRCLE_OFFSET,
  };
}

/**
 * Collide both collision circles of a car against the track's inner and outer
 * wall polylines. Appends at most one aggregated wall event per call.
 */
export function resolveCarWalls(
  car: CarBody,
  track: Track,
  carIndex: number,
  events?: CollisionEvent[],
): void {
  const r = CAR_CIRCLE_RADIUS;
  const invI = 1 / TUNING.inertia;
  let maxStrength = 0;
  let hitX = 0;
  let hitY = 0;
  let hitNx = 0;
  let hitNy = 0;

  for (let iter = 0; iter < 2; iter++) {
    const c = Math.cos(car.angle);
    const s = Math.sin(car.angle);
    for (let ci = 0; ci < 2; ci++) {
      const sign = ci === 0 ? 1 : -1;
      const offX = c * CAR_CIRCLE_OFFSET * sign;
      const offY = s * CAR_CIRCLE_OFFSET * sign;

      for (let wi = 0; wi < track.walls.length; wi++) {
        const w = track.walls[wi];
        const dx = w.bx - w.ax;
        const dy = w.by - w.ay;
        const len2 = dx * dx + dy * dy || 1;
        const cx = car.x + offX;
        const cy = car.y + offY;
        const t = clamp(((cx - w.ax) * dx + (cy - w.ay) * dy) / len2, 0, 1);
        const px = w.ax + dx * t;
        const py = w.ay + dy * t;
        let nx = cx - px;
        let ny = cy - py;
        const d2 = nx * nx + ny * ny;
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2);
        if (d > 1e-5) {
          nx /= d;
          ny /= d;
        } else {
          nx = w.nx;
          ny = w.ny;
        }
        const pen = r - d;
        car.x += nx * pen;
        car.y += ny * pen;

        // Contact point relative to the center of mass.
        const rvx = offX - nx * r;
        const rvy = offY - ny * r;
        const vpx = car.vx - car.yawRate * rvy;
        const vpy = car.vy + car.yawRate * rvx;
        const vn = vpx * nx + vpy * ny;
        if (vn < 0) {
          const rn = rvx * ny - rvy * nx;
          const denom = 1 + rn * rn * invI;
          const j = (-(1 + WALL_RESTITUTION) * vn) / denom;
          car.vx += j * nx;
          car.vy += j * ny;
          car.yawRate = clamp(car.yawRate + rn * j * invI, -TUNING.maxYawRate, TUNING.maxYawRate);

          // Coulomb friction along the wall tangent.
          const tx = -ny;
          const ty = nx;
          const vt = vpx * tx + vpy * ty;
          const rt = rvx * ty - rvy * tx;
          const jt = clamp(-vt / (1 + rt * rt * invI), -WALL_FRICTION * j, WALL_FRICTION * j);
          car.vx += jt * tx;
          car.vy += jt * ty;
          car.yawRate = clamp(car.yawRate + rt * jt * invI, -TUNING.maxYawRate, TUNING.maxYawRate);

          const strength = -vn;
          if (strength > maxStrength) {
            maxStrength = strength;
            hitX = px;
            hitY = py;
            hitNx = nx;
            hitNy = ny;
          }
        }
      }
    }
  }

  if (maxStrength > 0) car.impact = Math.max(car.impact, maxStrength);
  if (maxStrength > 12 && events) {
    events.push({
      type: 'wall',
      carA: carIndex,
      carB: -1,
      strength: maxStrength,
      x: hitX,
      y: hitY,
      nx: hitNx,
      ny: hitNy,
    });
  }
}

/** Resolve collisions between the two-circle bodies of two cars. */
export function resolveCarPair(
  a: CarBody,
  b: CarBody,
  idA: number,
  idB: number,
  events?: CollisionEvent[],
): void {
  const r = CAR_CIRCLE_RADIUS;
  const invI = 1 / TUNING.inertia;
  let maxStrength = 0;
  let hitX = 0;
  let hitY = 0;
  let hitNx = 0;
  let hitNy = 0;

  for (let iter = 0; iter < 2; iter++) {
    const ca = Math.cos(a.angle);
    const sa = Math.sin(a.angle);
    const cb = Math.cos(b.angle);
    const sb = Math.sin(b.angle);
    for (let ai = 0; ai < 2; ai++) {
      const saSign = ai === 0 ? 1 : -1;
      const aOffX = ca * CAR_CIRCLE_OFFSET * saSign;
      const aOffY = sa * CAR_CIRCLE_OFFSET * saSign;
      const acx = a.x + aOffX;
      const acy = a.y + aOffY;
      for (let bi = 0; bi < 2; bi++) {
        const sbSign = bi === 0 ? 1 : -1;
        const bOffX = cb * CAR_CIRCLE_OFFSET * sbSign;
        const bOffY = sb * CAR_CIRCLE_OFFSET * sbSign;
        const bcx = b.x + bOffX;
        const bcy = b.y + bOffY;
        let nx = bcx - acx;
        let ny = bcy - acy;
        let d = Math.hypot(nx, ny);
        if (d >= 2 * r) continue;
        if (d < 1e-4) {
          nx = Math.cos(b.angle);
          ny = Math.sin(b.angle);
          d = 1e-4;
        } else {
          nx /= d;
          ny /= d;
        }
        const pen = 2 * r - d;
        a.x -= nx * pen * 0.5;
        a.y -= ny * pen * 0.5;
        b.x += nx * pen * 0.5;
        b.y += ny * pen * 0.5;

        // Contact point offsets relative to each center of mass.
        const contactX = (acx + bcx) * 0.5;
        const contactY = (acy + bcy) * 0.5;
        const rAx = contactX - a.x;
        const rAy = contactY - a.y;
        const rBx = contactX - b.x;
        const rBy = contactY - b.y;

        const vaX = a.vx - a.yawRate * rAy;
        const vaY = a.vy + a.yawRate * rAx;
        const vbX = b.vx - b.yawRate * rBy;
        const vbY = b.vy + b.yawRate * rBx;
        const relX = vbX - vaX;
        const relY = vbY - vaY;
        const vn = relX * nx + relY * ny;
        if (vn < 0) {
          const rnA = rAx * ny - rAy * nx;
          const rnB = rBx * ny - rBy * nx;
          const denom = 2 + (rnA * rnA + rnB * rnB) * invI;
          const j = (-(1 + CAR_RESTITUTION) * vn) / denom;
          a.vx -= j * nx;
          a.vy -= j * ny;
          b.vx += j * nx;
          b.vy += j * ny;
          a.yawRate = clamp(a.yawRate - rnA * j * invI, -TUNING.maxYawRate, TUNING.maxYawRate);
          b.yawRate = clamp(b.yawRate + rnB * j * invI, -TUNING.maxYawRate, TUNING.maxYawRate);

          const tx = -ny;
          const ty = nx;
          const vt = relX * tx + relY * ty;
          const rtA = rAx * ty - rAy * tx;
          const rtB = rBx * ty - rBy * tx;
          const jtDenom = 2 + (rtA * rtA + rtB * rtB) * invI;
          const jt = clamp(-vt / jtDenom, -CAR_FRICTION * j, CAR_FRICTION * j);
          a.vx -= jt * tx;
          a.vy -= jt * ty;
          b.vx += jt * tx;
          b.vy += jt * ty;
          a.yawRate = clamp(a.yawRate - rtA * jt * invI, -TUNING.maxYawRate, TUNING.maxYawRate);
          b.yawRate = clamp(b.yawRate + rtB * jt * invI, -TUNING.maxYawRate, TUNING.maxYawRate);

          const strength = -vn;
          if (strength > maxStrength) {
            maxStrength = strength;
            hitX = contactX;
            hitY = contactY;
            hitNx = nx;
            hitNy = ny;
          }
        }
      }
    }
  }

  if (maxStrength > 0) {
    a.impact = Math.max(a.impact, maxStrength);
    b.impact = Math.max(b.impact, maxStrength);
  }
  if (maxStrength > 12 && events) {
    events.push({
      type: 'car',
      carA: idA,
      carB: idB,
      strength: maxStrength,
      x: hitX,
      y: hitY,
      nx: hitNx,
      ny: hitNy,
    });
  }
}

export function carCirclePositions(car: CarBody): { x: number; y: number }[] {
  const c = circleCenters(car);
  return [
    { x: c.fx, y: c.fy },
    { x: c.rx, y: c.ry },
  ];
}

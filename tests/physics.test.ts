import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/core/math';
import { SURFACES } from '../src/sim/track';
import {
  TUNING,
  createCarBody,
  stepCar,
  type CarBody,
  type CarInput,
} from '../src/sim/physics';

const DT = 1 / 120;
const GAS: CarInput = { throttle: 1, brake: 0, steer: 0, handbrake: false };
const COAST: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };

interface Telemetry {
  speed: number;
  yaw: number;
  bodySlip: number;
  slipRear: number;
  skidRear: number;
}

function run(
  car: CarBody,
  inputs: (t: number, car: CarBody) => CarInput,
  seconds: number,
  onStep?: (t: number, car: CarBody) => void,
  surface = SURFACES.asphalt,
): void {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const t = i * DT;
    stepCar(car, inputs(t, car), surface, DT);
    onStep?.(t + DT, car);
  }
}

function telemetry(car: CarBody): Telemetry {
  return {
    speed: car.speed,
    yaw: car.yawRate,
    bodySlip: car.bodySlip,
    slipRear: car.slipRear,
    skidRear: car.skidRear,
  };
}

describe('car physics — straight line', () => {
  it('accelerates hard, stays straight and settles at a stable top speed', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => GAS, 1.1);
    expect(car.speed).toBeGreaterThan(215);
    run(car, () => GAS, 3.2);
    expect(car.speed).toBeGreaterThan(318);
    expect(car.speed).toBeLessThan(350);
    expect(car.vLong).toBeGreaterThan(300);
    expect(Math.abs(car.angle)).toBeLessThan(0.005);
    expect(Math.abs(car.y)).toBeLessThan(0.01);
    expect(car.x).toBeGreaterThan(900);
    // No NaN / runaway values.
    expect(Number.isFinite(car.x + car.y + car.vx + car.vy + car.angle)).toBe(true);
  });

  it('coasts down smoothly and stops without creeping forever', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => GAS, 2.6);
    const top = car.speed;
    run(car, () => COAST, 1.5);
    expect(car.speed).toBeLessThan(top - 60);
    expect(car.speed).toBeGreaterThan(40);
    run(car, () => COAST, 10);
    expect(car.speed).toBeLessThan(1);
  });

  it('brakes, then reverses, and can brake out of reverse', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => GAS, 2.5);
    expect(car.speed).toBeGreaterThan(280);
    let stopTime: number | null = null;
    run(
      car,
      () => ({ throttle: 0, brake: 1, steer: 0, handbrake: false }),
      1.2,
      (t, c) => {
        if (stopTime == null && c.vLong <= 0) stopTime = t;
      },
    );
    expect(stopTime).not.toBeNull();
    expect(stopTime!).toBeLessThan(1.15);
    // Still holding brake: rolling backwards now.
    expect(car.vLong).toBeLessThan(-55);
    // Throttle brakes the reverse roll and drives forward again.
    run(car, () => GAS, 0.8);
    expect(car.vLong).toBeGreaterThan(60);
  });

  it('caps reverse speed', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => ({ throttle: 0, brake: 1, steer: 0, handbrake: false }), 4);
    expect(car.vLong).toBeLessThan(-120);
    expect(car.vLong).toBeGreaterThan(-TUNING.reverseMax - 12);
  });
});

describe('car physics — cornering', () => {
  it('turns clockwise on right steering, stays planted without the handbrake and recovers straight', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => GAS, 1.2);
    let maxSlip = 0;
    let maxSkid = 0;
    run(
      car,
      () => ({ throttle: 0.45, brake: 0, steer: 1, handbrake: false }),
      0.8,
      (_t, c) => {
        maxSlip = Math.max(maxSlip, Math.abs(c.bodySlip));
        maxSkid = Math.max(maxSkid, c.skidRear);
      },
    );
    expect(car.angle).toBeGreaterThan(0.6);
    expect(car.yawRate).toBeGreaterThan(0.8);
    expect(maxSlip).toBeLessThan(0.32);
    expect(maxSkid).toBeLessThan(0.5);
    // Release steering: the car should settle into a straight line quickly.
    run(car, () => ({ throttle: 0.45, brake: 0, steer: 0, handbrake: false }), 1.4);
    expect(Math.abs(car.yawRate)).toBeLessThan(0.08);
    expect(Math.abs(car.bodySlip)).toBeLessThan(0.05);
  });

  it('turns the other way with left steering and is symmetric', () => {
    const right = createCarBody(0, 0, 0);
    const left = createCarBody(0, 0, 0);
    run(right, () => GAS, 1.0);
    run(left, () => GAS, 1.0);
    run(right, () => ({ throttle: 0.4, brake: 0, steer: 1, handbrake: false }), 0.7);
    run(left, () => ({ throttle: 0.4, brake: 0, steer: -1, handbrake: false }), 0.7);
    expect(right.angle).toBeGreaterThan(0.3);
    expect(left.angle).toBeLessThan(-0.3);
    expect(Math.abs(right.angle + left.angle)).toBeLessThan(0.02);
    expect(Math.abs(right.speed - left.speed)).toBeLessThan(2);
  });

  it('steering lock reduces with speed (tighter turn at low speed)', () => {
    const slow = createCarBody(0, 0, 0);
    const fast = createCarBody(0, 0, 0);
    run(slow, () => ({ throttle: 1, brake: 0, steer: 0, handbrake: false }), 0.45);
    run(slow, () => ({ throttle: 0.2, brake: 0, steer: 1, handbrake: false }), 0.9);
    run(fast, () => GAS, 1.8);
    run(fast, () => ({ throttle: 0.3, brake: 0, steer: 1, handbrake: false }), 0.9);
    const slowCurvature = Math.abs(slow.angle) / Math.hypot(slow.x, slow.y);
    const fastCurvature = Math.abs(fast.angle) / Math.hypot(fast.x, fast.y);
    expect(Math.abs(slow.wheelAngle)).toBeGreaterThan(Math.abs(fast.wheelAngle));
    expect(slowCurvature).toBeGreaterThan(fastCurvature);
  });
});

describe('car physics — handbrake drifting', () => {
  const driftInputs = (t: number): CarInput => {
    if (t < 2.2) return GAS;
    if (t < 2.45) return { throttle: 0.85, brake: 0, steer: 1, handbrake: false }; // load the front tires
    if (t < 2.67) return { throttle: 0.7, brake: 0, steer: 1, handbrake: true }; // yank the handbrake
    if (t < 2.85) return { throttle: 0.65, brake: 0, steer: 0.5, handbrake: false }; // hold the slide
    if (t < 3.05) return { throttle: 0.6, brake: 0, steer: -0.45, handbrake: false }; // catch it
    return { throttle: 0.65, brake: 0, steer: 0, handbrake: false };
  };

  function measure(handbrakeOn: boolean) {
    const car = createCarBody(0, 0, 0);
    let maxSlip = 0;
    let maxYaw = 0;
    let maxSkid = 0;
    let headingAt3 = 0;
    run(
      car,
      (t) => {
        const inp = driftInputs(t);
        if (!handbrakeOn) inp.handbrake = false;
        return inp;
      },
      4.0,
      (t, c) => {
        if (t > 2.45) {
          maxSlip = Math.max(maxSlip, Math.abs(c.bodySlip));
          maxYaw = Math.max(maxYaw, Math.abs(c.yawRate));
          maxSkid = Math.max(maxSkid, c.skidRear);
        }
        if (t >= 3.0 && headingAt3 === 0) headingAt3 = c.angle;
      },
    );
    return { car, maxSlip, maxYaw, maxSkid, headingAt3, end: telemetry(car) };
  }

  it('breaks rear grip into a real slide, leaving skidmarks and keeping momentum', () => {
    const withHb = measure(true);
    expect(withHb.maxSlip).toBeGreaterThan(0.24);
    expect(withHb.maxSlip).toBeLessThan(1.2);
    expect(withHb.maxSkid).toBeGreaterThan(0.25);
    expect(withHb.maxYaw).toBeGreaterThan(2.0);
    // Car still carries most of its momentum after this big slide.
    expect(withHb.end.speed).toBeGreaterThan(125);
  });

  it('rotates more than the same maneuver without the handbrake', () => {
    const withHb = measure(true);
    const noHb = measure(false);
    expect(withHb.headingAt3).toBeGreaterThan(noHb.headingAt3 + 0.12);
    expect(withHb.maxSlip).toBeGreaterThan(noHb.maxSlip * 1.8);
  });

  it('recovers grip predictably after the handbrake is released', () => {
    const res = measure(true);
    expect(Math.abs(res.end.bodySlip)).toBeLessThan(0.06);
    expect(Math.abs(res.end.yaw)).toBeLessThan(0.08);
    expect(Number.isFinite(res.end.speed)).toBe(true);
  });

  it('a straight-line handbrake is a clean brake, not a spin', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => GAS, 2.2);
    const before = car.speed;
    run(car, () => ({ throttle: 0, brake: 0, steer: 0, handbrake: true }), 0.9);
    expect(car.speed).toBeLessThan(before - 80);
    expect(Math.abs(car.angle)).toBeLessThan(0.02);
    expect(Math.abs(car.bodySlip)).toBeLessThan(0.02);
  });

  it('a simultaneous steer + handbrake tap rotates the car without wrecking speed (keyboard flick)', () => {
    const car = createCarBody(0, 0, 0);
    run(car, () => GAS, 2.2);
    const before = car.speed;
    run(
      car,
      (t) => {
        if (t < 0.16) return { throttle: 0.75, brake: 0, steer: 1, handbrake: true };
        if (t < 0.5) return { throttle: 0.65, brake: 0, steer: 0.35, handbrake: false };
        return { throttle: 0.65, brake: 0, steer: 0, handbrake: false };
      },
      1.4,
    );
    expect(car.angle).toBeGreaterThan(0.22);
    expect(car.speed).toBeGreaterThan(before * 0.78);
    expect(Math.abs(car.bodySlip)).toBeLessThan(0.08);
  });
});

describe('car physics — surfaces, collisions & sanity', () => {
  it('dirt has less grip and drive than tarmac', () => {
    const tarmac = createCarBody(0, 0, 0);
    const dirt = createCarBody(0, 0, 0);
    run(tarmac, () => GAS, 3.2, undefined, SURFACES.asphalt);
    run(dirt, () => GAS, 3.2, undefined, SURFACES.dirt);
    expect(dirt.speed).toBeLessThan(tarmac.speed * 0.86);
    expect(SURFACES.dirt.grip).toBeLessThan(SURFACES.asphalt.grip);
  });

  it('is deterministic for identical inputs', () => {
    const seedInputs = mulberry32(42);
    const script: CarInput[] = [];
    for (let i = 0; i < 120 * 6; i++) {
      script.push({
        throttle: seedInputs() > 0.3 ? 1 : 0,
        brake: seedInputs() > 0.85 ? 1 : 0,
        steer: seedInputs() * 2 - 1,
        handbrake: seedInputs() > 0.8,
      });
    }
    const a = createCarBody(10, 20, 0.3);
    const b = createCarBody(10, 20, 0.3);
    for (let i = 0; i < script.length; i++) {
      stepCar(a, script[i], SURFACES.asphalt, DT);
      stepCar(b, script[i], SURFACES.asphalt, DT);
    }
    expect(a.x).toBe(b.x);
    expect(a.y).toBe(b.y);
    expect(a.angle).toBe(b.angle);
    expect(a.vx).toBe(b.vx);
    expect(a.vy).toBe(b.vy);
  });

  it('survives 45 seconds of chaotic random driving without NaNs or runaway spin', () => {
    const rng = mulberry32(1234);
    const car = createCarBody(0, 0, 0);
    let input: CarInput = GAS;
    for (let i = 0; i < 120 * 45; i++) {
      if (i % 18 === 0) {
        input = {
          throttle: rng() > 0.25 ? 1 : 0,
          brake: rng() > 0.88 ? 1 : 0,
          steer: rng() * 2 - 1,
          handbrake: rng() > 0.78,
        };
      }
      stepCar(car, input, i % 900 < 300 ? SURFACES.dirt : SURFACES.asphalt, DT);
      expect(Number.isFinite(car.x + car.y + car.vx + car.vy + car.angle + car.yawRate)).toBe(true);
    }
    expect(Math.abs(car.yawRate)).toBeLessThanOrEqual(TUNING.maxYawRate + 1e-6);
    expect(car.speed).toBeLessThan(420);
  });
});

import { approach, clamp, lerp } from '../core/math';

/** Live-tunable handling constants. The debug panel can tweak these at runtime. */
export interface Tuning {
  /** Peak lateral acceleration available from the tires, in px/s². */
  grip: number;
  /** Distance from CG to front axle (px). */
  a: number;
  /** Distance from CG to rear axle (px). */
  b: number;
  /** Yaw inertia per unit mass (px²). */
  inertia: number;
  engineForce: number;
  powerFadeSpeed: number;
  brakeForce: number;
  reverseForce: number;
  reverseMax: number;
  drag: number;
  rolling: number;
  handbrakeGrip: number;
  handbrakeDrag: number;
  handbrakeThrottle: number;
  tireStiffness: number;
  tireShape: number;
  slipEps: number;
  transferFactor: number;
  transferMax: number;
  steerLow: number;
  steerHigh: number;
  steerSpeedRef: number;
  steerExponent: number;
  steerRate: number;
  steerReturnRate: number;
  /** Multiplier for steering response while the handbrake is held (helps keyboard flicks). */
  handbrakeSteerBoost: number;
  maxYawRate: number;
  yawDamp: number;
}

export const TUNING: Tuning = {
  grip: 430,
  a: 13.5,
  b: 14.5,
  inertia: 330,
  engineForce: 300,
  powerFadeSpeed: 360,
  brakeForce: 390,
  reverseForce: 165,
  reverseMax: 155,
  drag: 0.0012,
  rolling: 0.055,
  handbrakeGrip: 0.3,
  handbrakeDrag: 50,
  handbrakeThrottle: 0.72,
  tireStiffness: 7.0,
  tireShape: 1.42,
  slipEps: 1.6,
  transferFactor: 0.00026,
  transferMax: 0.1,
  steerLow: 0.56,
  steerHigh: 0.19,
  steerSpeedRef: 170,
  steerExponent: 1.7,
  steerRate: 7.0,
  steerReturnRate: 10.0,
  handbrakeSteerBoost: 2.4,
  maxYawRate: 5.6,
  yawDamp: 0.22,
};

export interface SurfaceParams {
  grip: number;
  drive: number;
  drag: number;
  rough: number;
}

export interface CarInput {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: boolean;
}

export const EMPTY_INPUT: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };

export interface CarBody {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  yawRate: number;
  /** Normalized steering input currently held (-1..1). */
  steerPos: number;
  /** Visual front wheel angle in radians. */
  wheelAngle: number;
  /** Render interpolation anchors. */
  prevX: number;
  prevY: number;
  prevAngle: number;
  prevWheelAngle: number;
  throttle: number;
  brake: number;
  handbrake: boolean;
  engineLoad: number;
  speed: number;
  vLong: number;
  vLat: number;
  accelLong: number;
  accelSmooth: number;
  slipFront: number;
  slipRear: number;
  bodySlip: number;
  skidRear: number;
  skidFront: number;
  drifting: boolean;
  rough: number;
  /** Continuous collision/impact pulses consumed by audio & FX. */
  impact: number;
}

export const CAR_CIRCLE_OFFSET = 9.5;
export const CAR_CIRCLE_RADIUS = 10.6;

export function createCarBody(x: number, y: number, angle: number): CarBody {
  return {
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    yawRate: 0,
    steerPos: 0,
    wheelAngle: 0,
    prevX: x,
    prevY: y,
    prevAngle: angle,
    prevWheelAngle: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    engineLoad: 0,
    speed: 0,
    vLong: 0,
    vLat: 0,
    accelLong: 0,
    accelSmooth: 0,
    slipFront: 0,
    slipRear: 0,
    bodySlip: 0,
    skidRear: 0,
    skidFront: 0,
    drifting: false,
    rough: 0,
    impact: 0,
  };
}

export function resetCarBody(car: CarBody, x: number, y: number, angle: number): void {
  car.x = car.prevX = x;
  car.y = car.prevY = y;
  car.angle = car.prevAngle = angle;
  car.vx = 0;
  car.vy = 0;
  car.yawRate = 0;
  car.steerPos = 0;
  car.wheelAngle = car.prevWheelAngle = 0;
  car.throttle = 0;
  car.brake = 0;
  car.handbrake = false;
  car.engineLoad = 0;
  car.speed = 0;
  car.vLong = 0;
  car.vLat = 0;
  car.accelLong = 0;
  car.accelSmooth = 0;
  car.slipFront = 0;
  car.slipRear = 0;
  car.bodySlip = 0;
  car.skidRear = 0;
  car.skidFront = 0;
  car.drifting = false;
  car.impact = 0;
}

export function savePrevious(car: CarBody): void {
  car.prevX = car.x;
  car.prevY = car.y;
  car.prevAngle = car.angle;
  car.prevWheelAngle = car.wheelAngle;
}

function tireCurve(slip: number, t: Tuning): number {
  return Math.sin(t.tireShape * Math.atan(t.tireStiffness * slip));
}

function maxSteerAtSpeed(speed: number, t: Tuning): number {
  const ratio = Math.pow(Math.max(speed, 0) / t.steerSpeedRef, t.steerExponent);
  return lerp(t.steerHigh, t.steerLow, 1 / (1 + ratio));
}

/**
 * Advance one car by a fixed timestep using a force-based 2D bicycle model.
 * When `locked` is true the car is held on the grid but can still rev and steer.
 */
export function stepCar(
  car: CarBody,
  input: CarInput,
  surface: SurfaceParams,
  dt: number,
  locked = false,
  t: Tuning = TUNING,
): void {
  savePrevious(car);

  const steerTarget = clamp(input.steer, -1, 1);
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const handbrakeReq = !!input.handbrake;

  // Smooth steering so digital keys feel analog without dulling analog sticks.
  // Handbrake flicks get faster steering so a simultaneous steer + handbrake tap bites.
  const sameDirection = steerTarget !== 0 && Math.sign(steerTarget) === Math.sign(car.steerPos);
  const rate = (sameDirection ? t.steerRate : t.steerReturnRate) * (handbrakeReq ? t.handbrakeSteerBoost : 1);
  car.steerPos = approach(car.steerPos, steerTarget, rate * dt);
  if (Math.abs(car.steerPos) < 0.0005) car.steerPos = 0;

  const speed = Math.hypot(car.vx, car.vy);
  const wheelAngle = car.steerPos * maxSteerAtSpeed(speed, t);
  car.wheelAngle = wheelAngle;
  car.throttle = throttle;
  car.brake = brake;
  car.handbrake = handbrakeReq && !locked && speed > 22;
  car.rough = surface.rough;

  if (locked) {
    car.vx = 0;
    car.vy = 0;
    car.yawRate = 0;
    car.speed = 0;
    car.vLong = 0;
    car.vLat = 0;
    car.engineLoad = throttle;
    car.accelLong = 0;
    car.accelSmooth = 0;
    car.slipFront = 0;
    car.slipRear = 0;
    car.bodySlip = 0;
    car.skidRear = 0;
    car.skidFront = 0;
    car.drifting = false;
    return;
  }

  const cos = Math.cos(car.angle);
  const sin = Math.sin(car.angle);
  const fwdX = cos;
  const fwdY = sin;
  const rightX = -sin;
  const rightY = cos;

  let vLong = car.vx * fwdX + car.vy * fwdY;
  let vLat = car.vx * rightX + car.vy * rightY;
  let yawRate = car.yawRate;

  // --- Longitudinal drive / brake / reverse ---------------------------------
  let fLong = 0; // along body forward
  let engineLoad = 0;

  if (throttle > 0 && brake > 0.1) {
    // Both pedals: treat as a brake.
    fLong -= Math.sign(vLong || 1) * t.brakeForce * Math.min(throttle, brake) * surface.grip;
    engineLoad = throttle * 0.4;
  } else if (throttle > 0) {
    if (vLong < -12) {
      // Braking out of a reverse roll.
      fLong += t.brakeForce * throttle * surface.grip;
      engineLoad = throttle * 0.3;
    } else {
      const fade = Math.max(0.08, 1 - 0.55 * clamp(vLong / t.powerFadeSpeed, 0, 1.15));
      fLong += t.engineForce * throttle * fade * surface.drive;
      engineLoad = throttle;
    }
  } else if (brake > 0) {
    if (vLong > 12) {
      fLong -= t.brakeForce * brake * surface.grip;
    } else if (vLong > -t.reverseMax) {
      const fade = 1 - 0.55 * clamp(-vLong / t.reverseMax, 0, 1);
      fLong -= t.reverseForce * brake * Math.max(0.1, fade) * surface.drive;
      engineLoad = brake * 0.55;
    } else {
      engineLoad = brake * 0.4;
    }
  }

  // Handbrake drag (never pushes the car backwards past zero).
  if (car.handbrake) {
    const hbDecel = Math.min(t.handbrakeDrag, Math.abs(vLong) / dt) * Math.sign(vLong);
    fLong -= hbDecel * (throttle > 0 ? 0.75 : 1);
    // Still allow a little power through the slide if the driver keeps their foot in it.
    if (throttle > 0 && vLong > -12) {
      const fade = Math.max(0.08, 1 - 0.55 * clamp(vLong / t.powerFadeSpeed, 0, 1.15));
      fLong += (t.handbrakeThrottle - 1) * t.engineForce * throttle * fade * surface.drive;
    }
  }

  // --- Tire lateral forces --------------------------------------------------
  const wheelbase = t.a + t.b;
  const baseFront = t.b / wheelbase;
  const transfer = clamp(-car.accelSmooth * t.transferFactor, -t.transferMax, t.transferMax);
  const frontShare = clamp(baseFront + transfer, 0.28, 0.72);
  const rearShare = 1 - frontShare;
  const mu = t.grip * surface.grip;
  const maxFront = mu * frontShare;
  const maxRear = mu * rearShare * (car.handbrake ? t.handbrakeGrip : 1);

  const cosD = Math.cos(wheelAngle);
  const sinD = Math.sin(wheelAngle);
  const vLatFront = vLat + yawRate * t.a;
  // Front wheel frame slip.
  const wheelLong = vLong * cosD + vLatFront * sinD;
  const wheelLat = -vLong * sinD + vLatFront * cosD;
  const slipFront = Math.atan2(wheelLat, Math.abs(wheelLong) + t.slipEps);
  const forceWheelLat = -maxFront * tireCurve(slipFront, t); // along wheel's right axis
  const forceFrontRight = forceWheelLat * cosD;
  const forceFrontLong = -forceWheelLat * sinD;

  // Rear axle slip (body frame).
  const vLatRear = vLat - yawRate * t.b;
  const slipRear = Math.atan2(vLatRear, Math.abs(vLong) + t.slipEps);
  const forceRearRight = -maxRear * tireCurve(slipRear, t);

  fLong += forceFrontLong;
  let fRight = forceFrontRight + forceRearRight;

  // --- Drag, rolling resistance, yaw dynamics -------------------------------
  const dragMul = surface.drag;
  fLong -= t.drag * dragMul * speed * vLong;
  fRight -= t.drag * dragMul * speed * vLat;
  const rolling = t.rolling * (throttle > 0 || brake > 0 || car.handbrake ? 1 : 1.9);
  fLong -= rolling * vLong;
  fRight -= rolling * 0.6 * vLat;
  if (throttle === 0 && brake === 0 && !car.handbrake) {
    // Engine braking: arcade cars should shed speed promptly when you lift off.
    fLong -= Math.sign(vLong) * Math.min(15, Math.abs(vLong) / dt);
  }

  let yawAccel = (t.a * forceFrontRight - t.b * forceRearRight) / t.inertia - yawRate * t.yawDamp;
  // Extra damping when nearly stationary so the car settles cleanly.
  if (speed < 18) yawAccel -= yawRate * 5;

  // Integrate velocities (semi-implicit Euler).
  const ax = fwdX * fLong + rightX * fRight;
  const ay = fwdY * fLong + rightY * fRight;
  car.vx += ax * dt;
  car.vy += ay * dt;
  yawRate = clamp(yawRate + yawAccel * dt, -t.maxYawRate, t.maxYawRate);
  car.yawRate = yawRate;

  // Settle tiny residual motion to a clean stop.
  if (throttle === 0 && brake === 0 && Math.hypot(car.vx, car.vy) < 4.5) {
    car.vx *= 0.82;
    car.vy *= 0.82;
    car.yawRate *= 0.8;
  }

  car.angle += car.yawRate * dt;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Recompute telemetry from the new world velocity.
  vLong = car.vx * fwdX + car.vy * fwdY;
  vLat = car.vx * rightX + car.vy * rightY;
  car.speed = Math.hypot(car.vx, car.vy);
  car.vLong = vLong;
  car.vLat = vLat;
  car.engineLoad = engineLoad;
  car.accelLong = fLong;
  car.accelSmooth = lerp(car.accelSmooth, fLong, 1 - Math.exp(-11 * dt));
  car.slipFront = slipFront;
  car.slipRear = slipRear;
  car.bodySlip = Math.atan2(vLat, Math.abs(vLong) + 0.01);
  const skidRef = Math.max(0, car.speed - 40) / 240;
  car.skidRear = clamp((Math.abs(slipRear) - 0.11) * 2.4, 0, 1) * clamp(skidRef, 0, 1);
  car.skidFront = clamp((Math.abs(slipFront) - 0.14) * 2.2, 0, 1) * clamp(skidRef, 0, 1);
  car.drifting = Math.abs(car.bodySlip) > 0.2 && car.speed > 65;
  car.impact = 0;
}

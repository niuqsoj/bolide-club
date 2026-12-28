import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIGS } from '../src/content/cars';
import {
  BASE_VIEW_HEIGHT,
  FollowCamera,
  MAX_LOOKAHEAD,
  cameraPanX,
  raceCameraPoints,
  worldToScreen,
} from '../src/render/camera';
import { FIXED_DT, RaceSession, type RacerSpec } from '../src/sim/race';
import { resetCarBody } from '../src/sim/physics';
import { TRACKS, getTrack } from '../src/sim/track';

function specs(n: number): RacerSpec[] {
  return Array.from({ length: n }, (_, i) => ({
    slot: i,
    deviceId: `dev-${i}`,
    config: DEFAULT_CONFIGS[i],
  }));
}

function makeRace(trackIndex: number, racers = 1): RaceSession {
  return new RaceSession({ track: getTrack(trackIndex), laps: 3, racers: specs(racers), countdown: false });
}

function placeAtU(race: RaceSession, racerIndex: number, u: number): void {
  const r = race.racers[racerIndex];
  const s = race.track.sampleAtU(u);
  resetCarBody(r, s.x, s.y, Math.atan2(s.ty, s.tx));
}

function stepCamera(cam: FollowCamera, race: RaceSession, seconds: number, aspect: number, dt = 1 / 60): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) cam.follow(race, 1, dt, aspect);
}

describe('follow camera', () => {
  it('follows a solo racer around the circuit and keeps the car on screen', () => {
    const race = makeRace(0, 1);
    const r = race.racers[0];
    placeAtU(race, 0, 0.08);
    race.setAutopilot(0, true);
    r.autopilotSpeed = 185;
    const cam = new FollowCamera();
    cam.reset(race, 1, 16 / 9);
    const startX = cam.x;
    const startY = cam.y;
    for (let i = 0; i < 480; i++) {
      race.fixedStep(FIXED_DT);
      cam.follow(race, 1, FIXED_DT, 16 / 9);
      const rect = cam.rect();
      expect(r.x).toBeGreaterThan(rect.x);
      expect(r.x).toBeLessThan(rect.x + rect.width);
      expect(r.y).toBeGreaterThan(rect.y);
      expect(r.y).toBeLessThan(rect.y + rect.height);
    }
    expect(Math.hypot(cam.x - startX, cam.y - startY)).toBeGreaterThan(350);
    expect(cam.viewH).toBeLessThan(BASE_VIEW_HEIGHT * 1.15);
  });

  it('frames both racers at once and zooms out only when they separate', () => {
    const race = makeRace(0, 2);
    placeAtU(race, 0, 0.05);
    placeAtU(race, 1, 0.55);
    const cam = new FollowCamera();
    cam.reset(race, 1, 16 / 9);
    let rect = cam.rect();
    for (const r of race.racers) {
      expect(r.x).toBeGreaterThan(rect.x);
      expect(r.x).toBeLessThan(rect.x + rect.width);
      expect(r.y).toBeGreaterThan(rect.y);
      expect(r.y).toBeLessThan(rect.y + rect.height);
    }
    expect(cam.viewH).toBeGreaterThan(BASE_VIEW_HEIGHT);
    expect(rect.x).toBeGreaterThanOrEqual(-1e-6);
    expect(rect.y).toBeGreaterThanOrEqual(-1e-6);
    expect(rect.x + rect.width).toBeLessThanOrEqual(race.track.world.width + 1e-6);
    expect(rect.y + rect.height).toBeLessThanOrEqual(race.track.world.height + 1e-6);
  });

  it('damps zoom changes, then zooms back in when the cars regroup', () => {
    const race = makeRace(0, 2);
    placeAtU(race, 0, 0.3);
    placeAtU(race, 1, 0.3);
    const cam = new FollowCamera();
    cam.reset(race, 1, 16 / 9);
    expect(cam.viewH).toBeCloseTo(BASE_VIEW_HEIGHT, 4);

    placeAtU(race, 1, 0.7);
    cam.follow(race, 1, 1 / 60, 16 / 9);
    const afterOneFrame = cam.viewH;
    expect(afterOneFrame).toBeGreaterThan(BASE_VIEW_HEIGHT);
    expect(afterOneFrame).toBeLessThan(BASE_VIEW_HEIGHT + 40); // smooth, not a hard cut
    stepCamera(cam, race, 2, 16 / 9);
    const zoomedOut = cam.viewH;
    expect(zoomedOut).toBeGreaterThan(afterOneFrame + 100);

    placeAtU(race, 1, 0.3);
    stepCamera(cam, race, 0.3, 16 / 9);
    expect(cam.viewH).toBeLessThan(zoomedOut);
    stepCamera(cam, race, 3, 16 / 9);
    expect(cam.viewH).toBeCloseTo(BASE_VIEW_HEIGHT, 1);
  });

  it('is frame-rate independent for the same elapsed time', () => {
    const raceA = makeRace(0, 2);
    const raceB = makeRace(0, 2);
    for (const race of [raceA, raceB]) {
      placeAtU(race, 0, 0.2);
      placeAtU(race, 1, 0.2);
    }
    const camA = new FollowCamera();
    const camB = new FollowCamera();
    camA.reset(raceA, 1, 16 / 9);
    camB.reset(raceB, 1, 16 / 9);
    for (const race of [raceA, raceB]) placeAtU(race, 1, 0.48);
    for (let i = 0; i < 60; i++) camA.follow(raceA, 1, 1 / 60, 16 / 9);
    for (let i = 0; i < 120; i++) camB.follow(raceB, 1, 1 / 120, 16 / 9);
    expect(camA.x).toBeCloseTo(camB.x, 3);
    expect(camA.y).toBeCloseTo(camB.y, 3);
    expect(camA.viewH).toBeCloseTo(camB.viewH, 3);
  });

  it('looks ahead in the direction of travel at speed, never beyond the cap', () => {
    const race = makeRace(0, 1);
    const r = race.racers[0];
    placeAtU(race, 0, 0.1);
    r.vx = 0;
    r.vy = 0;
    expect(raceCameraPoints(race, 1)[0].x).toBeCloseTo(r.x, 5);
    r.vx = 300;
    const slowLead = raceCameraPoints(race, 1)[0].x - r.x;
    expect(slowLead).toBeCloseTo(90, 4);
    r.vx = 900;
    const fastLead = raceCameraPoints(race, 1)[0].x - r.x;
    expect(fastLead).toBeCloseTo(MAX_LOOKAHEAD, 4);
  });

  it('drops a finished racer from the camera focus while the other is still racing', () => {
    const race = makeRace(0, 2);
    placeAtU(race, 0, 0.15);
    placeAtU(race, 1, 0.65);
    race.racers[0].finished = true;
    const cam = new FollowCamera();
    cam.reset(race, 1, 16 / 9);
    // Only the unfinished racer remains in focus, so no wide zoom-out is needed.
    expect(cam.viewH).toBeCloseTo(BASE_VIEW_HEIGHT, 4);
    const target = race.racers[1];
    const rect = cam.rect();
    expect(target.x).toBeGreaterThan(rect.x);
    expect(target.x).toBeLessThan(rect.x + rect.width);
    expect(target.y).toBeGreaterThan(rect.y);
    expect(target.y).toBeLessThan(rect.y + rect.height);
  });

  it('keeps both racers and the viewport inside the world on every track and aspect ratio', () => {
    for (let ti = 0; ti < TRACKS.length; ti++) {
      for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
        const race = makeRace(ti, 2);
        placeAtU(race, 0, 0.02);
        placeAtU(race, 1, 0.52);
        const cam = new FollowCamera();
        cam.reset(race, 1, aspect);
        const rect = cam.rect();
        const world = race.track.world;
        expect(rect.x).toBeGreaterThanOrEqual(-1e-6);
        expect(rect.y).toBeGreaterThanOrEqual(-1e-6);
        expect(rect.x + rect.width).toBeLessThanOrEqual(world.width + 1e-6);
        expect(rect.y + rect.height).toBeLessThanOrEqual(world.height + 1e-6);
        for (const r of race.racers) {
          expect(r.x).toBeGreaterThanOrEqual(rect.x);
          expect(r.x).toBeLessThanOrEqual(rect.x + rect.width);
          expect(r.y).toBeGreaterThanOrEqual(rect.y);
          expect(r.y).toBeLessThanOrEqual(rect.y + rect.height);
        }
      }
    }
  });

  it('snaps on reset, then stays stable when time is frozen (pause/results)', () => {
    const race = makeRace(0, 1);
    placeAtU(race, 0, 0.1);
    const cam = new FollowCamera();
    cam.reset(race, 1, 16 / 9);
    const before = { x: cam.x, y: cam.y, viewH: cam.viewH };
    placeAtU(race, 0, 0.55);
    // Frozen frames (dt = 0) must not drift or move toward the new pose...
    for (let i = 0; i < 30; i++) cam.follow(race, 1, 0, 16 / 9);
    expect(cam.x).toBeCloseTo(before.x, 4);
    expect(cam.y).toBeCloseTo(before.y, 4);
    expect(cam.viewH).toBeCloseTo(before.viewH, 4);
    // ...whereas a snap jumps straight to the new framing.
    cam.reset(race, 1, 16 / 9);
    const rect = cam.rect();
    const r = race.racers[0];
    expect(r.x).toBeGreaterThan(rect.x);
    expect(r.x).toBeLessThan(rect.x + rect.width);
    expect(r.y).toBeGreaterThan(rect.y);
    expect(r.y).toBeLessThan(rect.y + rect.height);
  });

  it('frames human racers only when AI opponents are present, and all cars in AI-only demos', () => {
    const track = getTrack(0);
    const tracked = new RaceSession({
      track,
      laps: 3,
      countdown: false,
      racers: [
        { slot: 0, deviceId: 'kb1', config: DEFAULT_CONFIGS[0], name: 'ALEX', isAI: false },
        { slot: 2, deviceId: 'ai-0', config: DEFAULT_CONFIGS[0], name: 'SUNNY', isAI: true },
        { slot: 3, deviceId: 'ai-1', config: DEFAULT_CONFIGS[1], name: 'PLUM', isAI: true },
      ],
    });
    placeAtU(tracked, 0, 0.2);
    placeAtU(tracked, 1, 0.65);
    placeAtU(tracked, 2, 0.85);
    const points = raceCameraPoints(tracked, 1);
    expect(points).toHaveLength(1);
    expect(points[0].x).toBeCloseTo(tracked.racers[0].x, 5);
    expect(points[0].y).toBeCloseTo(tracked.racers[0].y, 5);
    const cam = new FollowCamera();
    cam.reset(tracked, 1, 16 / 9);
    expect(cam.viewH).toBeCloseTo(BASE_VIEW_HEIGHT, 4);
    const rect = cam.rect();
    const human = tracked.racers[0];
    expect(human.x).toBeGreaterThan(rect.x);
    expect(human.x).toBeLessThan(rect.x + rect.width);
    expect(human.y).toBeGreaterThan(rect.y);
    expect(human.y).toBeLessThan(rect.y + rect.height);
    // At least one far-away AI car is off-screen and tracked by the minimap instead.
    const offscreen = tracked.racers.slice(1).some((r) => {
      return r.x < rect.x || r.x > rect.x + rect.width || r.y < rect.y || r.y > rect.y + rect.height;
    });
    expect(offscreen).toBe(true);

    const demo = new RaceSession({
      track,
      laps: 2,
      countdown: false,
      demo: true,
      racers: [
        { slot: 0, deviceId: 'demo-0', config: DEFAULT_CONFIGS[0] },
        { slot: 1, deviceId: 'demo-1', config: DEFAULT_CONFIGS[1] },
        { slot: 2, deviceId: 'demo-2', config: DEFAULT_CONFIGS[0], isAI: true },
      ],
    });
    placeAtU(demo, 0, 0.05);
    placeAtU(demo, 1, 0.55);
    placeAtU(demo, 2, 0.8);
    expect(raceCameraPoints(demo, 1)).toHaveLength(3);
    const demoCam = new FollowCamera();
    demoCam.reset(demo, 1, 16 / 9);
    expect(demoCam.viewH).toBeGreaterThan(BASE_VIEW_HEIGHT);
  });

  it('projects world points and pans audio relative to the camera', () => {
    const race = makeRace(0, 1);
    placeAtU(race, 0, 0.4);
    const cam = new FollowCamera();
    cam.reset(race, 1, 16 / 9);
    const view = cam.view(race);
    const centre = worldToScreen(view, cam.x, cam.y, 1280, 720);
    expect(centre.x).toBeCloseTo(640, 5);
    expect(centre.y).toBeCloseTo(360, 5);
    const halfW = (view.viewH * view.aspect) / 2;
    expect(cameraPanX(view, cam.x)).toBeCloseTo(0, 5);
    expect(cameraPanX(view, cam.x + halfW * 2)).toBeCloseTo(0.75, 5);
    expect(cameraPanX(view, cam.x - halfW * 2)).toBeCloseTo(-0.75, 5);
    expect(cameraPanX(view, cam.x + halfW)).toBeCloseTo(0.75, 5);
  });
});

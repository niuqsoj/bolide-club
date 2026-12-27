import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIGS, MAX_PLAYERS, PLAYERS } from '../src/content/cars';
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

describe('autopilot race sanity', () => {
  for (const track of TRACKS) {
    it(`completes a 2-lap demo race on ${track.def.name} with valid results`, () => {
      const race = new RaceSession({ track, laps: 2, racers: specs(2), demo: true });
      let steps = 0;
      const maxSteps = 120 * 150;
      while (!race.complete && steps < maxSteps) {
        race.fixedStep(FIXED_DT);
        steps++;
      }
      expect(race.complete).toBe(true);
      for (const r of race.racers) {
        expect(r.finished).toBe(true);
        expect(r.lapTimes).toHaveLength(2);
        expect(r.bestLap).toBeGreaterThan(4);
        expect(r.bestLap).toBeLessThan(45);
        expect(r.lap).toBe(2);
        // Checkpoints are always visited in order on a clean lap.
        expect(r.nextCp).toBe(1);
      }
      const results = race.results();
      expect(results.map((r) => r.position)).toEqual([1, 2]);
      for (let i = 1; i < results.length; i++) {
        expect(results[i].finishTime!).toBeGreaterThanOrEqual(results[i - 1].finishTime!);
      }
      // Finished cars can't be overtaken by unfinished ones.
      expect(race.racers.every((r) => r.finishTime != null)).toBe(true);
    });
  }
});

describe('race rules', () => {
  it('caps the roster, default cars and grid at two seats', () => {
    expect(MAX_PLAYERS).toBe(2);
    expect(PLAYERS).toHaveLength(2);
    expect(DEFAULT_CONFIGS).toHaveLength(2);
    for (const track of TRACKS) expect(track.gridSlots).toHaveLength(MAX_PLAYERS);
  });

  it('holds cars on the grid during countdown and launches when it hits zero', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: specs(2), countdown: true });
    const inputs = [
      { throttle: 1, brake: 0, steer: 0, handbrake: false },
      { throttle: 1, brake: 0, steer: 0, handbrake: false },
    ];
    const startX = race.racers[0].x;
    const startY = race.racers[0].y;
    for (let i = 0; i < 350; i++) race.fixedStep(FIXED_DT, inputs);
    expect(race.phase).toBe('countdown');
    expect(race.time).toBe(0);
    expect(race.racers[0].speed).toBe(0);
    expect(race.racers[0].x).toBe(startX);
    expect(race.racers[0].y).toBe(startY);
    expect(race.racers[0].engineLoad).toBeGreaterThan(0.9); // revving on the grid

    for (let i = 0; i < 15; i++) race.fixedStep(FIXED_DT, inputs);
    expect(race.phase).toBe('racing');
    for (let i = 0; i < 45; i++) race.fixedStep(FIXED_DT, inputs);
    expect(race.racers[0].speed).toBeGreaterThan(55);
    expect(race.time).toBeGreaterThan(0.4);
  });

  it('does not count a lap when the finish line is crossed without all checkpoints', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: specs(1), countdown: false });
    const r = race.racers[0];
    // Drop the car 14px before the finish line, pointing forwards, expecting checkpoint 1.
    const behind = track.sampleAtS(track.length - 14);
    resetCarBody(r, behind.x, behind.y, behind.angle);
    r.nextCp = 1; // has NOT collected CP1, CP2, CP3
    r.vx = behind.tx * 130;
    r.vy = behind.ty * 130;
    let crossed = false;
    for (let i = 0; i < 50; i++) {
      race.fixedStep(FIXED_DT, [{ throttle: 0.4, brake: 0, steer: 0, handbrake: false }]);
      const cp0 = track.checkpoints[0];
      const side = (r.x - cp0.x) * cp0.tx + (r.y - cp0.y) * cp0.ty;
      if (side > 2) crossed = true;
    }
    expect(crossed).toBe(true);
    expect(r.lap).toBe(0);
    expect(r.nextCp).toBe(1);
    expect(r.finished).toBe(false);
    expect(r.lapTimes).toHaveLength(0);
  });

  it('flags wrong-way driving based on actual motion, not just heading', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: specs(1), countdown: false });
    const r = race.racers[0];
    const start = track.sampleAtS(120);
    // Sit on the straight facing backwards and drive (forwards relative to the car).
    resetCarBody(r, start.x, start.y, start.angle + Math.PI);
    for (let i = 0; i < 100; i++) {
      race.fixedStep(FIXED_DT, [{ throttle: 1, brake: 0, steer: 0, handbrake: false }]);
    }
    expect(r.wrongWayTime).toBeGreaterThan(0.35);

    // Now face the proper direction and drive: the timer must drain away.
    const fwd = track.sampleAtS(120);
    resetCarBody(r, fwd.x, fwd.y, fwd.angle);
    for (let i = 0; i < 260; i++) {
      race.fixedStep(FIXED_DT, [{ throttle: 1, brake: 0, steer: 0.25, handbrake: false }]);
    }
    expect(r.wrongWayTime).toBeLessThan(0.1);
  });

  it('resets a stuck car back onto the centre line without gifting progress', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: specs(1), countdown: false });
    const r = race.racers[0];
    // Nudge the car toward the infield wall and give it some spin.
    const s = track.sampleAtS(300);
    resetCarBody(r, s.x + s.nx * (track.halfWidth - 4), s.y + s.ny * (track.halfWidth - 4), s.angle + 1.2);
    r.vx = 80;
    r.yawRate = 2;
    for (let i = 0; i < 20; i++) race.fixedStep(FIXED_DT);
    const cpBefore = r.nextCp;
    expect(race.resetRacer(0)).toBe(true);
    const near = track.nearest(r.x, r.y);
    expect(Math.abs(near.side)).toBeLessThan(1.2);
    expect(r.speed).toBe(0);
    expect(r.nextCp).toBe(cpBefore);
    expect(r.ghostTimer).toBeGreaterThan(0.5);
    // Spam protection: a second reset in the same instant is ignored.
    expect(race.resetRacer(0)).toBe(false);
  });
});

describe('collisions & containment', () => {
  it('keeps a wildly driven car inside the barriers and produces wall impacts', () => {
    const track = getTrack(1);
    const race = new RaceSession({ track, laps: 99, racers: specs(1), countdown: false, demo: false });
    const r = race.racers[0];
    let wallEvents = 0;
    let maxOver = 0;
    // Deterministic chaotic driver for 24 seconds.
    let phase = 0;
    let input = { throttle: 1, brake: 0, steer: 0, handbrake: false };
    for (let i = 0; i < 120 * 24; i++) {
      if (i % 30 === 0) {
        phase = (phase + 1) % 7;
        input = {
          throttle: phase === 3 ? 0 : 1,
          brake: phase === 4 ? 1 : 0,
          steer: phase % 3 === 0 ? 1 : phase % 3 === 1 ? -1 : 0.2,
          handbrake: phase === 2 || phase === 5,
        };
      }
      race.fixedStep(FIXED_DT, [input]);
      const near = track.nearest(r.x, r.y);
      maxOver = Math.max(maxOver, Math.abs(near.side) - track.halfWidth);
      wallEvents += race.lastEvents.filter((e) => e.type === 'wall').length;
      expect(Number.isFinite(r.x + r.y + r.speed + r.angle)).toBe(true);
    }
    expect(wallEvents).toBeGreaterThan(5);
    // Collision circles have radius 10.6; the body centre may never leave the road.
    expect(maxOver).toBeLessThan(1.5);
    expect(r.speed).toBeLessThan(360);
  });

  it('resolves a rear-end collision between two cars and exchanges momentum', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: specs(2), countdown: false, demo: false });
    const [a, b] = race.racers;
    const s = track.sampleAtS(180);
    resetCarBody(a, s.x, s.y, s.angle);
    resetCarBody(b, s.x - s.tx * 27, s.y - s.ty * 27, s.angle);
    // A is coasting, B rams it from behind at 160px/s.
    a.vx = s.tx * 30;
    a.vy = s.ty * 30;
    b.vx = s.tx * 160;
    b.vy = s.ty * 160;
    let carEvents = 0;
    for (let i = 0; i < 50; i++) {
      race.fixedStep(FIXED_DT, [
        { throttle: 0, brake: 0, steer: 0, handbrake: false },
        { throttle: 0, brake: 0, steer: 0, handbrake: false },
      ]);
      carEvents += race.lastEvents.filter((e) => e.type === 'car').length;
    }
    expect(carEvents).toBeGreaterThan(0);
    // A must have been shoved forwards, B slowed, and the cars are no longer overlapping.
    expect(a.speed).toBeGreaterThan(50);
    expect(b.speed).toBeLessThan(150);
    const gap = Math.hypot(a.x - b.x, a.y - b.y);
    expect(gap).toBeGreaterThan(24);
    // Both cars remain on the road.
    expect(Math.abs(track.nearest(a.x, a.y).side)).toBeLessThan(track.halfWidth);
    expect(Math.abs(track.nearest(b.x, b.y).side)).toBeLessThan(track.halfWidth);
  });
});

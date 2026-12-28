import { describe, expect, it } from 'vitest';
import {
  AI_DRIVERS,
  DEFAULT_CONFIGS,
  MAX_AI,
  MAX_PLAYERS,
  MAX_RACERS,
  PLAYERS,
  RACER_THEMES,
} from '../src/content/cars';
import { FIXED_DT, RaceSession, type AiLevel, type RacerSpec } from '../src/sim/race';
import { resetCarBody } from '../src/sim/physics';
import { TRACKS, getTrack } from '../src/sim/track';

function specs(n: number): RacerSpec[] {
  return Array.from({ length: n }, (_, i) => ({
    slot: i,
    deviceId: `dev-${i}`,
    config: DEFAULT_CONFIGS[i],
  }));
}

function mixedSpecs(humans: number, ai: number, level: AiLevel = 'club'): RacerSpec[] {
  const list = specs(humans);
  for (let i = 0; i < ai; i++) {
    const d = AI_DRIVERS[i];
    list.push({
      slot: MAX_PLAYERS + i,
      deviceId: `ai-${i}`,
      config: d.config,
      name: d.name,
      isAI: true,
      aiLevel: level,
    });
  }
  return list;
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
  it('caps human seats at two and supports up to four AI racers on a six-slot grid', () => {
    expect(MAX_PLAYERS).toBe(2);
    expect(MAX_AI).toBe(4);
    expect(MAX_RACERS).toBe(6);
    expect(PLAYERS).toHaveLength(2);
    expect(DEFAULT_CONFIGS).toHaveLength(2);
    expect(RACER_THEMES).toHaveLength(MAX_RACERS);
    expect(AI_DRIVERS).toHaveLength(MAX_AI);
    for (const track of TRACKS) expect(track.gridSlots).toHaveLength(MAX_RACERS);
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

describe('AI opponents', () => {
  for (const track of TRACKS) {
    it(`completes a 2-lap race with four AI opponents on ${track.def.name}`, () => {
      const race = new RaceSession({ track, laps: 2, racers: mixedSpecs(2, 4, 'club') });
      race.setAutopilot(0, true);
      race.setAutopilot(1, true);
      let steps = 0;
      const maxSteps = 120 * 200;
      while (!race.complete && steps < maxSteps) {
        race.fixedStep(FIXED_DT);
        steps++;
      }
      expect(race.complete).toBe(true);
      expect(race.racers).toHaveLength(6);
      const ai = race.racers.filter((r) => r.isAI);
      expect(ai).toHaveLength(4);
      expect(ai.every((r) => r.autopilot && r.name.length > 0)).toBe(true);
      for (const r of race.racers) {
        expect(r.finished).toBe(true);
        expect(r.lap).toBe(2);
        expect(r.lapTimes).toHaveLength(2);
        expect(r.lapTimes.every((t) => t > 4 && t < 60)).toBe(true);
        expect(r.nextCp).toBe(1);
      }
      const results = race.results();
      expect(results.map((r) => r.position)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(results.filter((r) => r.isAI)).toHaveLength(4);
      expect(results.every((r) => r.name.length > 0)).toBe(true);
      for (let i = 1; i < results.length; i++) {
        expect(results[i].finishTime!).toBeGreaterThanOrEqual(results[i - 1].finishTime! - 1e-9);
      }
    }, 15000);
  }

  it('drives AI cars while an idle human stays on the grid', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: mixedSpecs(1, 4, 'club'), countdown: false });
    const input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    for (let i = 0; i < 120 * 10; i++) race.fixedStep(FIXED_DT, [input]);
    const [human, ...ai] = race.racers;
    expect(human.isAI).toBe(false);
    // The idle human may get nudged by traffic, but never drives off on its own.
    expect(human.progressDistance).toBeLessThan(0.12);
    expect(ai.every((r) => r.isAI && r.autopilot)).toBe(true);
    expect(ai.every((r) => r.progressDistance > human.progressDistance + 0.15)).toBe(true);
    expect(ai.every((r) => r.speed > 30 || r.lap > 0)).toBe(true);
  });

  it('paces AI cars by level (chill < club < pro)', () => {
    const distanceAfter = (level: AiLevel) => {
      const race = new RaceSession({
        track: getTrack(0),
        laps: 2,
        racers: mixedSpecs(1, 1, level),
        countdown: false,
      });
      for (let i = 0; i < 120 * 12; i++) race.fixedStep(FIXED_DT);
      return race.racers[1].progressDistance;
    };
    const chill = distanceAfter('chill');
    const club = distanceAfter('club');
    const pro = distanceAfter('pro');
    expect(club).toBeGreaterThan(chill);
    expect(pro).toBeGreaterThan(club);
  });

  it('lets AI cars collide with human cars', () => {
    const track = getTrack(0);
    const race = new RaceSession({ track, laps: 1, racers: mixedSpecs(1, 1, 'club'), countdown: false });
    race.setAutopilot(1, false);
    const [a, b] = race.racers;
    expect(b.isAI).toBe(true);
    const s = track.sampleAtS(180);
    resetCarBody(a, s.x, s.y, s.angle);
    resetCarBody(b, s.x - s.tx * 27, s.y - s.ty * 27, s.angle);
    a.vx = s.tx * 30;
    a.vy = s.ty * 30;
    b.vx = s.tx * 160;
    b.vy = s.ty * 160;
    let carEvents = 0;
    const input = { throttle: 0, brake: 0, steer: 0, handbrake: false };
    for (let i = 0; i < 50; i++) {
      race.fixedStep(FIXED_DT, [input, input]);
      carEvents += race.lastEvents.filter((e) => e.type === 'car').length;
    }
    expect(carEvents).toBeGreaterThan(0);
    expect(a.speed).toBeGreaterThan(45);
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
    // The exact count varies slightly with the grid start across V8 versions; any wall impact proves events fire.
    expect(wallEvents).toBeGreaterThan(0);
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

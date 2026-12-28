import { describe, expect, it } from 'vitest';
import { TRACKS, closedPolylineSelfIntersects } from '../src/sim/track';

describe('track geometry', () => {
  for (const track of TRACKS) {
    describe(track.def.name, () => {
      it('has boundaries that do not self-intersect', () => {
        expect(closedPolylineSelfIntersects(track.inner)).toBe(false);
        expect(closedPolylineSelfIntersects(track.outer)).toBe(false);
      });

      it('leaves backdrop margin inside its own large world', () => {
        expect(track.world.width).toBeGreaterThanOrEqual(2300);
        expect(track.world.height).toBeGreaterThanOrEqual(1400);
        expect(track.bounds.minX).toBeGreaterThan(120);
        expect(track.bounds.maxX).toBeLessThan(track.world.width - 120);
        expect(track.bounds.minY).toBeGreaterThan(80);
        expect(track.bounds.maxY).toBeLessThan(track.world.height - 120);
        expect(track.bounds.maxX - track.bounds.minX).toBeGreaterThan(1450);
        expect(track.bounds.maxY - track.bounds.minY).toBeGreaterThan(850);
      });

      it('has six non-overlapping grid slots on the road just after the line', () => {
        expect(track.gridSlots).toHaveLength(6);
        let prevU = Infinity;
        for (const slot of track.gridSlots) {
          const near = track.nearest(slot.x, slot.y);
          expect(Math.abs(near.side)).toBeLessThan(track.halfWidth - 10);
          // Every slot sits ahead of the line so standings start in grid order.
          expect(near.u).toBeGreaterThan(0);
          expect(near.u).toBeLessThan(0.08);
          expect(near.u).toBeLessThanOrEqual(prevU + 1e-6);
          prevU = near.u;
        }
        for (let i = 0; i < track.gridSlots.length; i++) {
          for (let j = i + 1; j < track.gridSlots.length; j++) {
            const a = track.gridSlots[i];
            const b = track.gridSlots[j];
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(36);
          }
        }
      });

      it('has 8 ordered checkpoints and a bigger lap length', () => {
        expect(track.checkpoints).toHaveLength(8);
        track.checkpoints.forEach((cp, i) => {
          expect(cp.index).toBe(i);
          expect(cp.label).toBe(i === 0 ? 'Finish' : `Checkpoint ${i}`);
        });
        expect(track.length).toBeGreaterThan(4000);
        expect(track.length).toBeLessThan(6400);
        expect(track.samples.length).toBeGreaterThan(750);
      });

      it('never curves tighter than its inner offset can handle (no pinched/cusped walls)', () => {
        const n = track.n;
        const ds = track.length / n;
        let minRadius = Infinity;
        for (let i = 0; i < n; i++) {
          const a = track.samples[(i - 1 + n) % n];
          const b = track.samples[(i + 1) % n];
          const turn = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
          if (Math.abs(turn) > 1e-5) minRadius = Math.min(minRadius, (2 * ds) / Math.abs(turn));
        }
        // The inside of the tightest corner must stay at least ~6px wide.
        expect(minRadius).toBeGreaterThan(track.halfWidth + 6);
      });

      it('has a decorated diorama scene and a dirt section where advertised', () => {
        expect(track.def.props.length).toBeGreaterThanOrEqual(12);
        const dirt = track.surfaces.filter((s) => s === 'dirt').length;
        if (track.def.id === 'dusty-drawers') {
          expect(dirt).toBeGreaterThan(track.n * 0.15);
          expect(dirt).toBeLessThan(track.n * 0.4);
        } else {
          expect(dirt).toBe(0);
        }
      });
    });
  }
});

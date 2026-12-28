import { clamp, TAU, dist } from '../core/math';

export type SurfaceType = 'asphalt' | 'dirt';
export type ThemeId = 'table' | 'study' | 'workshop' | 'night';

export interface SurfaceDef {
  label: string;
  grip: number;
  drive: number;
  drag: number;
  rough: number;
}

export const SURFACES: Record<SurfaceType, SurfaceDef> = {
  asphalt: { label: 'Tarmac', grip: 1, drive: 1, drag: 1, rough: 0.12 },
  dirt: { label: 'Dirt', grip: 0.68, drive: 0.82, drag: 1.65, rough: 0.85 },
};

export interface PropDef {
  type: string;
  x: number;
  y: number;
  rot?: number;
  scale?: number;
  variant?: number;
}

export interface Corner {
  x: number;
  y: number;
  /** Fillet radius at this corner. Keep >= half the track width + ~14px to avoid offset folds. */
  r: number;
}

export interface WorldSize {
  width: number;
  height: number;
}

export interface TrackDef {
  id: string;
  name: string;
  subtitle: string;
  theme: ThemeId;
  /** World-space canvas bounds. The camera stays inside this rectangle. */
  world: WorldSize;
  width: number;
  /** Smooth spline control points (used when `corners` is not provided). */
  points?: [number, number][];
  /** Polyline corners with fillet radii: straights + constant-radius arcs, slot-car style. */
  corners?: Corner[];
  startAt: [number, number];
  surfaces?: { from: number; to: number; type: SurfaceType }[];
  props: PropDef[];
  difficulty: 1 | 2 | 3 | 4;
  blurb: string;
}

export interface TrackSample {
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Right-hand normal (points to the inside of a clockwise loop). */
  nx: number;
  ny: number;
  u: number;
  s: number;
}

export interface Checkpoint {
  index: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  halfWidth: number;
  label: string;
}

export interface WallSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  nx: number;
  ny: number;
  side: 1 | -1;
}

export interface NearestInfo {
  index: number;
  u: number;
  s: number;
  side: number;
  pointX: number;
  pointY: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
}

export interface GridSlot {
  x: number;
  y: number;
  angle: number;
}

export interface Track {
  def: TrackDef;
  world: WorldSize;
  n: number;
  length: number;
  halfWidth: number;
  samples: TrackSample[];
  inner: { x: number; y: number }[];
  outer: { x: number; y: number }[];
  walls: WallSegment[];
  surfaces: SurfaceType[];
  checkpoints: Checkpoint[];
  gridSlots: GridSlot[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  nearest(x: number, y: number): NearestInfo;
  sampleAtU(u: number): TrackSample;
  sampleAtS(s: number): TrackSample & { angle: number };
  surfaceAtU(u: number): SurfaceType;
  surfaceAtInteger(index: number): SurfaceType;
}

type Vec = { x: number; y: number };

function signedArea(points: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function centripetalClosed(points: [number, number][], perSegment = 26): Vec[] {
  const n = points.length;
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    const d01 = Math.max(1e-4, Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])));
    const d12 = Math.max(1e-4, Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])));
    const d23 = Math.max(1e-4, Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])));
    const t0 = 0;
    const t1 = t0 + d01;
    const t2 = t1 + d12;
    const t3 = t2 + d23;
    for (let j = 0; j < perSegment; j++) {
      const t = t1 + ((t2 - t1) * j) / perSegment;
      const mix = (a: [number, number], b: [number, number], ta: number, tb: number) => {
        const wa = (tb - t) / (tb - ta);
        const wb = (t - ta) / (tb - ta);
        return [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb] as [number, number];
      };
      const A1 = mix(p0, p1, t0, t1);
      const A2 = mix(p1, p2, t1, t2);
      const A3 = mix(p2, p3, t2, t3);
      const B1 = mix(A1, A2, t0, t2);
      const B2 = mix(A2, A3, t1, t3);
      const C = mix(B1, B2, t1, t2);
      out.push({ x: C[0], y: C[1] });
    }
  }
  return out;
}

/** Build a closed dense path made of straight edges and circular fillets. */
function filletClosedPath(corners: Corner[]): Vec[] {
  const n = corners.length;
  const out: Vec[] = [];
  const fillets: {
    tx1: number; ty1: number; tx2: number; ty2: number;
    cx: number; cy: number; r: number; a1: number; sweep: number;
    d1: number; d2: number;
  }[] = [];

  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const cur = corners[i];
    const next = corners[(i + 1) % n];
    let v1x = prev.x - cur.x;
    let v1y = prev.y - cur.y;
    let v2x = next.x - cur.x;
    let v2y = next.y - cur.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    v1x /= l1; v1y /= l1; v2x /= l2; v2y /= l2;
    const cosInt = clamp(v1x * v2x + v1y * v2y, -1, 1);
    const half = Math.acos(cosInt) / 2;
    const r = cur.r;
    const d = r / Math.tan(half);
    const bx = v1x + v2x;
    const by = v1y + v2y;
    const bl = Math.hypot(bx, by) || 1;
    const centerDist = r / Math.sin(half);
    const cx = cur.x + (bx / bl) * centerDist;
    const cy = cur.y + (by / bl) * centerDist;
    const tx1 = cur.x + v1x * d;
    const ty1 = cur.y + v1y * d;
    const tx2 = cur.x + v2x * d;
    const ty2 = cur.y + v2y * d;
    // Turn direction from incoming travel (-v1) to outgoing (v2). In y-down coords a
    // positive cross product is a clockwise/right turn.
    const turnAngle = Math.PI - 2 * half;
    const cross = -v1x * v2y + v1y * v2x;
    const sign = Math.sign(cross) || 1;
    const a1 = Math.atan2(ty1 - cy, tx1 - cx);
    fillets.push({ tx1, ty1, tx2, ty2, cx, cy, r, a1, sweep: sign * turnAngle, d1: d, d2: d });
  }

  for (let i = 0; i < n; i++) {
    const f = fillets[i];
    const nf = fillets[(i + 1) % n];
    const edgeLen = dist(corners[i].x, corners[i].y, corners[(i + 1) % n].x, corners[(i + 1) % n].y);
    if (f.d2 + nf.d1 > edgeLen + 0.75) {
      throw new Error(
        `Track corner radii overlap on edge ${i}: needs ${(f.d2 + nf.d1).toFixed(1)}px, edge is ${edgeLen.toFixed(1)}px`,
      );
    }
    const steps = Math.max(3, Math.ceil(Math.abs(f.sweep) / 0.055));
    for (let k = 0; k <= steps; k++) {
      const a = f.a1 + (f.sweep * k) / steps;
      out.push({ x: f.cx + Math.cos(a) * f.r, y: f.cy + Math.sin(a) * f.r });
    }
  }
  return out;
}

/** Resample a closed dense polyline to N points evenly spaced by arc length. */
function resampleClosed(dense: Vec[], spacing = 5): Vec[] {
  const n = dense.length;
  const segLen: number[] = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = dense[i];
    const b = dense[(i + 1) % n];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    segLen.push(l);
    total += l;
  }
  const N = Math.max(120, Math.round(total / spacing));
  const step = total / N;
  const out: Vec[] = [];
  let seg = 0;
  let segStart = 0;
  for (let i = 0; i < N; i++) {
    const target = i * step;
    while (seg < n - 1 && segStart + segLen[seg] < target) {
      segStart += segLen[seg];
      seg++;
    }
    const a = dense[seg];
    const b = dense[(seg + 1) % n];
    const t = segLen[seg] > 1e-9 ? clamp((target - segStart) / segLen[seg], 0, 1) : 0;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return out;
}

export function buildTrack(def: TrackDef): Track {
  // Work on a clockwise path so the right-hand normal is always the infield side.
  let dense: Vec[];
  if (def.corners && def.corners.length >= 3) {
    let cs = def.corners.map((c) => ({ ...c }));
    if (signedArea(cs.map((c) => [c.x, c.y] as [number, number])) < 0) cs = cs.reverse();
    dense = filletClosedPath(cs);
  } else {
    let pts: [number, number][] = (def.points ?? []).map((p) => [p[0], p[1]]);
    if (signedArea(pts) < 0) pts = pts.slice().reverse();
    dense = centripetalClosed(pts, 28);
  }
  let resampled = resampleClosed(dense, 5);

  // Rotate so sample 0 sits at the chosen start/finish point.
  let bestIdx = 0;
  let bestD = Infinity;
  for (let i = 0; i < resampled.length; i++) {
    const d = dist(resampled[i].x, resampled[i].y, def.startAt[0], def.startAt[1]);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  resampled = resampled.slice(bestIdx).concat(resampled.slice(0, bestIdx));

  const n = resampled.length;
  let length = 0;
  for (let i = 0; i < n; i++) {
    const a = resampled[i];
    const b = resampled[(i + 1) % n];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const step = length / n;
  const halfWidth = def.width / 2;

  const samples: TrackSample[] = [];
  for (let i = 0; i < n; i++) {
    const prev = resampled[(i - 1 + n) % n];
    const cur = resampled[i];
    const next = resampled[(i + 1) % n];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    samples.push({
      x: cur.x,
      y: cur.y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
      u: i / n,
      s: i * step,
    });
  }

  const inner: { x: number; y: number }[] = [];
  const outer: { x: number; y: number }[] = [];
  const minX = { v: Infinity };
  const maxX = { v: -Infinity };
  const minY = { v: Infinity };
  const maxY = { v: -Infinity };
  for (const s of samples) {
    const pi = { x: s.x + s.nx * halfWidth, y: s.y + s.ny * halfWidth };
    const po = { x: s.x - s.nx * halfWidth, y: s.y - s.ny * halfWidth };
    inner.push(pi);
    outer.push(po);
    minX.v = Math.min(minX.v, pi.x, po.x);
    maxX.v = Math.max(maxX.v, pi.x, po.x);
    minY.v = Math.min(minY.v, pi.y, po.y);
    maxY.v = Math.max(maxY.v, pi.y, po.y);
  }

  const walls: WallSegment[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (const [arr, side] of [
      [inner, 1],
      [outer, -1],
    ] as const) {
      const a = arr[i];
      const b = arr[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      // Wall normal points from the wall into the drivable road.
      // The infield (inner) wall faces opposite to the loop's right-hand normal.
      const outside = side === 1 ? -1 : 1;
      walls.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, nx: (-dy / l) * outside, ny: (dx / l) * outside, side });
    }
  }

  const surfaces: SurfaceType[] = new Array(n).fill('asphalt');
  if (def.surfaces) {
    for (const r of def.surfaces) {
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const inRange = r.from <= r.to ? u >= r.from && u < r.to : u >= r.from || u < r.to;
        if (inRange) surfaces[i] = r.type;
      }
    }
  }

  const track: Track = {
    def,
    world: { width: def.world.width, height: def.world.height },
    n,
    length,
    halfWidth,
    samples,
    inner,
    outer,
    walls,
    surfaces,
    checkpoints: [],
    gridSlots: [],
    bounds: { minX: minX.v, maxX: maxX.v, minY: minY.v, maxY: maxY.v },
    nearest(x: number, y: number): NearestInfo {
      let bi = 0;
      let bd = Infinity;
      for (let i = 0; i < n; i++) {
        const s = samples[i];
        const dx = x - s.x;
        const dy = y - s.y;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      // Refine against the two segments touching the nearest sample.
      let bestT = 0;
      let bestSeg = bi;
      let bestD2 = Infinity;
      for (const segIdx of [(bi - 1 + n) % n, bi]) {
        const a = samples[segIdx];
        const b = samples[(segIdx + 1) % n];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const l2 = dx * dx + dy * dy || 1;
        const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / l2, 0, 1);
        const px = a.x + dx * t;
        const py = a.y + dy * t;
        const d2 = (x - px) * (x - px) + (y - py) * (y - py);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestT = t;
          bestSeg = segIdx;
        }
      }
      const a = samples[bestSeg];
      const b = samples[(bestSeg + 1) % n];
      const index = (bestSeg + bestT) % n;
      const u = index / n;
      const px = a.x + (b.x - a.x) * bestT;
      const py = a.y + (b.y - a.y) * bestT;
      const tx = a.tx + (b.tx - a.tx) * bestT;
      const ty = a.ty + (b.ty - a.ty) * bestT;
      const tl = Math.hypot(tx, ty) || 1;
      const ntx = tx / tl;
      const nty = ty / tl;
      const nx = -nty;
      const ny = ntx;
      return {
        index,
        u,
        s: (bestSeg + bestT) * step,
        side: (x - px) * nx + (y - py) * ny,
        pointX: px,
        pointY: py,
        tx: ntx,
        ty: nty,
        nx,
        ny,
      };
    },
    sampleAtU(u: number): TrackSample {
      const uu = ((u % 1) + 1) % 1;
      const i = Math.floor(uu * n) % n;
      return samples[i];
    },
    sampleAtS(s: number): TrackSample & { angle: number } {
      const ss = ((s % length) + length) % length;
      const i = Math.floor(ss / step) % n;
      const sm = samples[i];
      return { ...sm, angle: Math.atan2(sm.ty, sm.tx) };
    },
    surfaceAtU(u: number): SurfaceType {
      const uu = ((u % 1) + 1) % 1;
      return surfaces[Math.floor(uu * n) % n];
    },
    surfaceAtInteger(index: number): SurfaceType {
      return surfaces[((Math.floor(index) % n) + n) % n];
    },
  };

  // Ordered gates every eighth of the lap, then the finish line at u=0.
  // Eight gates stop a big infield detour from skipping a meaningful chunk of the lap.
  const cpCount = 8;
  track.checkpoints = Array.from({ length: cpCount }, (_, k) => {
    const s = track.sampleAtU(k / cpCount);
    return {
      index: k,
      x: s.x,
      y: s.y,
      tx: s.tx,
      ty: s.ty,
      nx: s.nx,
      ny: s.ny,
      halfWidth,
      label: k === 0 ? 'Finish' : `Checkpoint ${k}`,
    };
  });

  // Staggered 2-wide, 3-row grid just past the start/finish line (6 slots):
  // front row = human seats, rows 2-3 = AI opponents. Same-lane spacing is 48 px
  // so cars start cleanly separated; all slots stay ahead of the line (u > 0).
  const rowS = [110, 104, 62, 56, 14, 8];
  const lat = [-19, 19, -19, 19, -19, 19];
  for (let i = 0; i < rowS.length; i++) {
    const s = track.sampleAtS(rowS[i]);
    track.gridSlots.push({
      x: s.x + s.nx * lat[i],
      y: s.y + s.ny * lat[i],
      angle: Math.atan2(s.ty, s.tx),
    });
  }

  return track;
}

const trackDefs: TrackDef[] = [
  {
    id: 'rookie-ring',
    name: 'Rookie Ring',
    subtitle: 'Sunny tabletop · flowing & friendly',
    theme: 'table',
    world: { width: 2300, height: 1400 },
    width: 116,
    points: [
      [430, 300],
      [720, 195],
      [1120, 170],
      [1520, 195],
      [1830, 310],
      [1970, 520],
      [1930, 760],
      [1750, 945],
      [1470, 1030],
      [1120, 980],
      [850, 1070],
      [560, 1110],
      [320, 980],
      [230, 740],
      [260, 500],
    ],
    startAt: [650, 1098],
    props: [
      { type: 'notebook', x: 360, y: 180, rot: -0.12, scale: 1.55 },
      { type: 'pencil', x: 2050, y: 175, rot: 0.62, scale: 1.55 },
      { type: 'mug', x: 2105, y: 1010, rot: 0.3, scale: 1.6 },
      { type: 'crayon', x: 145, y: 1180, rot: -0.35, scale: 1.5, variant: 0 },
      { type: 'crayon', x: 205, y: 1245, rot: 0.18, scale: 1.45, variant: 1 },
      { type: 'eraser', x: 2100, y: 560, rot: 0.5, scale: 1.55 },
      { type: 'tape', x: 1800, y: 1240, rot: 0, scale: 1.55, variant: 1 },
      { type: 'starSticker', x: 380, y: 100, rot: 0.2, scale: 1.5 },
      { type: 'starSticker', x: 1850, y: 100, rot: -0.3, scale: 1.25 },
      { type: 'starSticker', x: 125, y: 620, rot: 0.5, scale: 1.3 },
      { type: 'clip', x: 1130, y: 1320, rot: 0.4, scale: 1.6 },
      { type: 'card', x: 2115, y: 790, rot: 0.2, scale: 1.25, variant: 2 },
      { type: 'pencil', x: 2030, y: 1240, rot: -0.35, scale: 1.35, variant: 1 },
      { type: 'eraser', x: 850, y: 105, rot: -0.4, scale: 1.35 },
      { type: 'starSticker', x: 2120, y: 300, rot: 0.1, scale: 1.2 },
      { type: 'notebook', x: 1040, y: 1245, rot: 0.04, scale: 1.15, variant: 1 },
    ],
    difficulty: 1,
    blurb: 'A big sunny sweep with a long back straight and roomy corners. The perfect place to learn the handbrake.',
  },
  {
    id: 'study-hall',
    name: 'Study Hall',
    subtitle: 'Cutting-mat chicane · think fast',
    theme: 'study',
    world: { width: 2300, height: 1400 },
    width: 104,
    corners: [
      { x: 441, y: 220, r: 125 },
      { x: 1955, y: 300, r: 100 },
      { x: 1955, y: 560, r: 100 },
      { x: 1395, y: 560, r: 98 },
      { x: 1395, y: 835, r: 98 },
      { x: 1955, y: 835, r: 100 },
      { x: 1968, y: 1115, r: 125 },
      { x: 390, y: 1085, r: 165 },
      { x: 280, y: 630, r: 165 },
    ],
    startAt: [1000, 252],
    props: [
      { type: 'ruler', x: 2110, y: 1220, rot: -0.2, scale: 1.65 },
      { type: 'pencil', x: 205, y: 250, rot: 1.05, scale: 1.55, variant: 0 },
      { type: 'pencil', x: 1500, y: 1325, rot: -0.08, scale: 1.4, variant: 1 },
      { type: 'sticky', x: 165, y: 1280, rot: -0.12, scale: 1.55, variant: 0 },
      { type: 'sticky', x: 2100, y: 155, rot: 0.14, scale: 1.45, variant: 1 },
      { type: 'clip', x: 1000, y: 1335, rot: -0.4, scale: 1.7 },
      { type: 'clip', x: 2100, y: 430, rot: 1.0, scale: 1.5 },
      { type: 'eraser', x: 1500, y: 145, rot: 0.35, scale: 1.5 },
      { type: 'tape', x: 165, y: 700, rot: 0, scale: 1.5, variant: 3 },
      { type: 'notebook', x: 1400, y: 1310, rot: 0.04, scale: 1.25, variant: 1 },
      { type: 'notebook', x: 900, y: 115, rot: -0.08, scale: 1.2, variant: 0 },
      { type: 'sticky', x: 1500, y: 985, rot: 0.18, scale: 1.25, variant: 2 },
      { type: 'starSticker', x: 300, y: 150, rot: 0.3, scale: 1.3 },
    ],
    difficulty: 3,
    blurb: 'A much longer lap wraps around a deep infield hairpin bay. Lift, rotate, and get back on the power early.',
  },
  {
    id: 'dusty-drawers',
    name: 'Dusty Drawers',
    subtitle: 'Workbench rally · loose gravel drift',
    theme: 'workshop',
    world: { width: 2300, height: 1400 },
    width: 108,
    points: [
      [1104, 160],
      [1524, 206],
      [1860, 370],
      [1961, 605],
      [1821, 815],
      [1582, 878],
      [1410, 870],
      [1263, 946],
      [1162, 1042],
      [893, 1105],
      [520, 1071],
      [293, 932],
      [230, 714],
      [339, 513],
      [642, 340],
      [852, 206],
    ],
    startAt: [747, 1092],
    surfaces: [{ from: 0.56, to: 0.82, type: 'dirt' }],
    props: [
      { type: 'wrench', x: 2095, y: 235, rot: 0.75, scale: 1.7 },
      { type: 'wrench', x: 170, y: 1110, rot: -0.5, scale: 1.45 },
      { type: 'paintcan', x: 1335, y: 1295, rot: 0, scale: 1.65, variant: 0 },
      { type: 'paintcan', x: 2090, y: 1130, rot: 0.2, scale: 1.45, variant: 1 },
      { type: 'bolt', x: 520, y: 125, rot: 0.4, scale: 1.5 },
      { type: 'bolt', x: 1120, y: 105, rot: -0.2, scale: 1.25 },
      { type: 'tape', x: 150, y: 500, rot: 0, scale: 1.65, variant: 2 },
      { type: 'screwdriver', x: 850, y: 1320, rot: -0.28, scale: 1.55 },
      { type: 'cardboard', x: 2105, y: 700, rot: 0.12, scale: 1.5 },
      { type: 'tape', x: 720, y: 110, rot: 0, scale: 1.35, variant: 0 },
      { type: 'paintcan', x: 350, y: 155, rot: 0.4, scale: 1.35, variant: 2 },
      { type: 'wrench', x: 1680, y: 1315, rot: 0.35, scale: 1.35 },
      { type: 'bolt', x: 2120, y: 930, rot: 0.6, scale: 1.2 },
      { type: 'screwdriver', x: 330, y: 1220, rot: 0.5, scale: 1.25 },
      { type: 'cardboard', x: 1720, y: 110, rot: -0.18, scale: 1.25 },
    ],
    difficulty: 3,
    blurb: 'A long workbench rally with a loose dirt sweeper and a technical infield S-bend. Momentum is everything.',
  },
  {
    id: 'midnight-mat',
    name: 'Midnight Mat',
    subtitle: 'Neon living room · technical night run',
    theme: 'night',
    world: { width: 2300, height: 1400 },
    width: 96,
    corners: [
      { x: 444, y: 240, r: 150 },
      { x: 1612, y: 230, r: 190 },
      { x: 1895, y: 409, r: 105 },
      { x: 1735, y: 618, r: 90 },
      { x: 1387, y: 629, r: 94 },
      { x: 1387, y: 881, r: 94 },
      { x: 1674, y: 881, r: 90 },
      { x: 1899, y: 1102, r: 100 },
      { x: 1551, y: 1175, r: 170 },
      { x: 444, y: 1091, r: 150 },
      { x: 304, y: 902, r: 90 },
      { x: 577, y: 766, r: 96 },
      { x: 577, y: 556, r: 96 },
      { x: 290, y: 450, r: 94 },
    ],
    startAt: [854, 230],
    props: [
      { type: 'cassette', x: 175, y: 170, rot: -0.16, scale: 1.65 },
      { type: 'glowstick', x: 2105, y: 130, rot: 0.6, scale: 1.65, variant: 0 },
      { type: 'glowstick', x: 2160, y: 215, rot: 1.1, scale: 1.5, variant: 1 },
      { type: 'glowstick', x: 170, y: 1250, rot: -0.4, scale: 1.6, variant: 2 },
      { type: 'headphones', x: 2140, y: 650, rot: 0.25, scale: 1.55 },
      { type: 'starSticker', x: 1080, y: 110, rot: 0.2, scale: 1.45 },
      { type: 'starSticker', x: 1050, y: 1320, rot: -0.2, scale: 1.35 },
      { type: 'starSticker', x: 120, y: 520, rot: 0.5, scale: 1.25 },
      { type: 'cassette', x: 650, y: 1300, rot: 0.1, scale: 1.35, variant: 1 },
      { type: 'bolt', x: 2130, y: 1200, rot: 0.6, scale: 1.5 },
      { type: 'glowstick', x: 130, y: 850, rot: 0.1, scale: 1.4, variant: 3 },
      { type: 'starSticker', x: 2110, y: 940, rot: 0.4, scale: 1.45 },
      { type: 'cassette', x: 1920, y: 100, rot: 0.3, scale: 1.25, variant: 2 },
      { type: 'glowstick', x: 450, y: 1310, rot: -0.1, scale: 1.4, variant: 0 },
      { type: 'starSticker', x: 140, y: 200, rot: 0.1, scale: 1.2 },
      { type: 'bolt', x: 1980, y: 1310, rot: 0.2, scale: 1.3 },
    ],
    difficulty: 4,
    blurb: 'A sprawling neon lap with infield esses on both sides. Smooth hands and brave handbrake flicks win here.',
  },
];

export const TRACK_DEFS = trackDefs;
export const TRACKS: Track[] = trackDefs.map(buildTrack);

export function getTrack(index: number): Track {
  return TRACKS[((index % TRACKS.length) + TRACKS.length) % TRACKS.length];
}

/** Re-exported for tests and tooling that need a normalized angle. */
export const normAngle = (a: number) => ((a % TAU) + TAU) % TAU;

/**
 * Returns true if any non-adjacent segments of the closed polyline intersect.
 * Used by tests to guard against infield-offset folds when tuning track outlines.
 */
export function closedPolylineSelfIntersects(points: { x: number; y: number }[]): boolean {
  const n = points.length;
  const ccw = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
    (cy - ay) * (bx - ax) - (by - ay) * (cx - ax);
  const intersect = (
    a: { x: number; y: number },
    b: { x: number; y: number },
    c: { x: number; y: number },
    d: { x: number; y: number },
  ) => {
    const d1 = ccw(a.x, a.y, b.x, b.y, c.x, c.y);
    const d2 = ccw(a.x, a.y, b.x, b.y, d.x, d.y);
    const d3 = ccw(c.x, c.y, d.x, d.y, a.x, a.y);
    const d4 = ccw(c.x, c.y, d.x, d.y, b.x, b.y);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  };
  // Sample every 3rd segment to keep the check quick while still catching folds.
  const stride = Math.max(1, Math.floor(n / 140));
  const idxs: number[] = [];
  for (let i = 0; i < n; i += stride) idxs.push(i);
  for (let ai = 0; ai < idxs.length; ai++) {
    const i = idxs[ai];
    const a = points[i];
    const b = points[(i + 1) % n];
    for (let bi = ai + 1; bi < idxs.length; bi++) {
      const j = idxs[bi];
      // Skip adjacent segments (including wrap-around adjacency).
      const diff = Math.abs(i - j);
      if (diff <= stride * 2 || diff >= n - stride * 2) continue;
      const c = points[j];
      const d = points[(j + 1) % n];
      if (intersect(a, b, c, d)) return true;
    }
  }
  return false;
}

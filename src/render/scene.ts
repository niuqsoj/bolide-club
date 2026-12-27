import { clamp, mulberry32, randomRange } from '../core/math';
import { PLAYERS, type CarConfig } from '../content/cars';
import type { PropDef, ThemeId, Track } from '../sim/track';
import { drawCar } from './carArt';

export interface ThemeMeta {
  label: string;
  tag: string;
  accent: string;
  swatch: [string, string, string];
}

export const THEME_META: Record<ThemeId, ThemeMeta> = {
  table: { label: 'Tabletop', tag: 'Warm wood & stationery', accent: '#ff6b4a', swatch: ['#d9a262', '#3c404c', '#fff4e0'] },
  study: { label: 'Study', tag: 'Cutting mat & rulers', accent: '#ffd23f', swatch: ['#1f5c66', '#1c2732', '#f7eedc'] },
  workshop: { label: 'Workshop', tag: 'Plywood & tools', accent: '#f5b81f', swatch: ['#b98558', '#3b3836', '#efe2cb'] },
  night: { label: 'Midnight', tag: 'Carpet & neon', accent: '#ff4ecd', swatch: ['#171a3a', '#20253d', '#4fe9ff'] },
};

interface Palette {
  road: string;
  dirt: string;
  rim: string;
  rimStroke: string;
  curbA: string;
  curbB: string;
  edge: string;
  checkerA: string;
  checkerB: string;
  shadow: string;
  arrow: string;
  glow?: string;
}

const PALETTES: Record<ThemeId, Palette> = {
  table: {
    road: '#3c404c', dirt: '#aa7c54', rim: '#f6ead4', rimStroke: 'rgba(72,46,22,0.42)',
    curbA: '#ff6b4a', curbB: '#fff4e0', edge: '#fff4e0', checkerA: '#fff4e0', checkerB: '#242832',
    shadow: 'rgba(48,28,10,0.28)', arrow: '#fff4e0',
  },
  study: {
    road: '#1c2732', dirt: '#a97c54', rim: '#f1e5cf', rimStroke: 'rgba(6,18,24,0.5)',
    curbA: '#ffd23f', curbB: '#f1e5cf', edge: '#f7eedc', checkerA: '#f7eedc', checkerB: '#111820',
    shadow: 'rgba(3,10,16,0.38)', arrow: '#f7eedc',
  },
  workshop: {
    road: '#3b3836', dirt: '#b38155', rim: '#efe2cb', rimStroke: 'rgba(40,25,12,0.42)',
    curbA: '#f5b81f', curbB: '#252422', edge: '#f3e8d4', checkerA: '#f3e8d4', checkerB: '#1e1c1b',
    shadow: 'rgba(30,18,8,0.34)', arrow: '#f3e8d4',
  },
  night: {
    road: '#1e2440', dirt: '#635b78', rim: '#0d1026', rimStroke: 'rgba(104,120,255,0.45)',
    curbA: '#ff4ecd', curbB: '#2ee6ff', edge: '#b6f3ff', checkerA: '#f2f6ff', checkerB: '#10142a',
    shadow: 'rgba(0,0,0,0.5)', arrow: '#8fe9ff', glow: '#42d9ff',
  },
};

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

function closedPath(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]): Path2D {
  const p = new Path2D();
  p.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i].x, pts[i].y);
  p.closePath();
  return p;
}

function strokeClosed(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], width: number, color: string, cap: CanvasLineCap = 'round'): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = cap;
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke(closedPath(ctx, pts));
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
}

function withShadow(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  alpha: number,
  draw: () => void,
): void {
  ctx.save();
  ctx.translate(dx, dy);
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  draw();
  ctx.restore();
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, outer: number, inner: number, points = 5): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Backgrounds
// ---------------------------------------------------------------------------

function drawTableBackground(ctx: CanvasRenderingContext2D, rng: () => number, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#e3b174');
  g.addColorStop(0.5, '#d29b5d');
  g.addColorStop(1, '#c48a4c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const plankH = 90;
  for (let p = 0; p < Math.ceil(h / plankH) + 1; p++) {
    const y = p * plankH;
    const tone = randomRange(rng, -0.055, 0.055);
    ctx.fillStyle = tone > 0 ? `rgba(255,230,190,${tone})` : `rgba(70,35,10,${-tone})`;
    ctx.fillRect(0, y, w, plankH);
    // seams
    ctx.fillStyle = 'rgba(72,42,16,0.32)';
    ctx.fillRect(0, y, w, 1.8);
    ctx.fillStyle = 'rgba(255,235,200,0.16)';
    ctx.fillRect(0, y + 1.8, w, 1.2);
    // staggered vertical joints
    const jointSpan = Math.max(1, w - 80);
    for (let j = 0; j < Math.ceil(w / 900); j++) {
      const joint = ((p * 397 + 130 + j * 887) % jointSpan) + 20;
      ctx.fillStyle = 'rgba(72,42,16,0.28)';
      ctx.fillRect(joint, y + 1, 1.6, plankH - 1);
    }
    // grain lines
    for (let i = 0; i < 12; i++) {
      const gy = y + 10 + rng() * (plankH - 20);
      const gx = rng() * w;
      const len = 140 + rng() * 380;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(88,48,18,0.13)' : 'rgba(255,230,190,0.12)';
      ctx.lineWidth = 0.8 + rng() * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + len * 0.3, gy + randomRange(rng, -5, 5), gx + len * 0.65, gy + randomRange(rng, -4, 4), gx + len, gy + randomRange(rng, -3, 3));
      ctx.stroke();
    }
  }
  // knots tucked into the corners and edges
  for (const [fx, fy] of [[0.07, 0.145], [0.928, 0.614], [0.342, 0.944], [0.82, 0.12], [0.12, 0.86]] as const) {
    const kx = fx * w;
    const ky = fy * h;
    for (let r = 14; r > 0; r -= 4) {
      ctx.strokeStyle = `rgba(84,46,18,${0.08 + (14 - r) * 0.012})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 1.7, r * 0.7, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // warm sunlight pool
  const sun = ctx.createRadialGradient(w * 0.2, h * 0.125, 20, w * 0.2, h * 0.125, Math.max(w, h) * 0.5);
  sun.addColorStop(0, 'rgba(255,244,210,0.34)');
  sun.addColorStop(0.5, 'rgba(255,230,180,0.1)');
  sun.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
}

function drawStudyBackground(ctx: CanvasRenderingContext2D, rng: () => number, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#23656d');
  g.addColorStop(0.5, '#1d565f');
  g.addColorStop(1, '#16454f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // fine grid
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 24) {
    ctx.strokeStyle = x % 120 === 0 ? 'rgba(190,240,240,0.14)' : 'rgba(190,240,240,0.065)';
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 24) {
    ctx.strokeStyle = y % 120 === 0 ? 'rgba(190,240,240,0.14)' : 'rgba(190,240,240,0.065)';
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
  // angle guide markings in corners
  ctx.strokeStyle = 'rgba(255,244,214,0.22)';
  ctx.lineWidth = 1.5;
  for (const [cx, cy, start] of [[0, 0, 0], [w, 0, Math.PI / 2], [w, h, Math.PI], [0, h, Math.PI * 1.5]] as const) {
    for (const r of [70, 120, 170]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }
  // cutting mat border + tick marks
  ctx.strokeStyle = 'rgba(245,236,214,0.55)';
  ctx.lineWidth = 2.5;
  rr(ctx, 16, 16, w - 32, h - 32, 10);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245,236,214,0.35)';
  ctx.lineWidth = 1.2;
  for (let x = 24; x < w - 16; x += 12) {
    const long = (x - 24) % 120 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 16 + (long ? 12 : 6));
    ctx.moveTo(x, h - 16);
    ctx.lineTo(x, h - 16 - (long ? 12 : 6));
    ctx.stroke();
  }
  for (let y = 24; y < h - 16; y += 12) {
    const long = (y - 24) % 120 === 0;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(16 + (long ? 12 : 6), y);
    ctx.moveTo(w - 16, y);
    ctx.lineTo(w - 16 - (long ? 12 : 6), y);
    ctx.stroke();
  }
  // faint mat sheen
  const sheen = ctx.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  // tiny stray eraser crumbs
  const crumbs = Math.round(36 * ((w * h) / (1280 * 720)));
  for (let i = 0; i < crumbs; i++) {
    ctx.fillStyle = `rgba(255,244,220,${0.08 + rng() * 0.12})`;
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * h, 0.8 + rng() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWorkshopBackground(ctx: CanvasRenderingContext2D, rng: () => number, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#bd8b5c');
  g.addColorStop(0.55, '#af7c50');
  g.addColorStop(1, '#996a43');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const area = (w * h) / (1280 * 720);

  // plywood / OSB flakes
  for (let i = 0; i < Math.round(420 * area); i++) {
    const x = rng() * w;
    const y = rng() * h;
    const fw = 8 + rng() * 26;
    const fh = 3 + rng() * 6;
    const col = rng() > 0.5 ? `rgba(236,196,140,${0.06 + rng() * 0.11})` : `rgba(82,48,22,${0.05 + rng() * 0.1})`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.fillStyle = col;
    rr(ctx, -fw / 2, -fh / 2, fw, fh, fh / 2);
    ctx.fill();
    ctx.restore();
  }
  // sawdust / scratches
  for (let i = 0; i < Math.round(130 * area); i++) {
    ctx.fillStyle = `rgba(255,236,204,${0.1 + rng() * 0.18})`;
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * h, 0.6 + rng() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(74,42,18,0.18)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < Math.round(18 * area); i++) {
    const x = rng() * w;
    const y = rng() * h;
    const a = rng() * Math.PI;
    const l = 30 + rng() * 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  // old paint splats
  const splats: [number, number, number, string][] = [
    [0.072, 0.889, 44, 'rgba(240,235,220,0.34)'],
    [0.925, 0.133, 36, 'rgba(46,150,150,0.34)'],
    [0.934, 0.833, 30, 'rgba(248,190,58,0.32)'],
    [0.286, 0.061, 24, 'rgba(255,244,225,0.25)'],
    [0.18, 0.22, 28, 'rgba(255,106,85,0.22)'],
    [0.78, 0.91, 30, 'rgba(46,150,150,0.26)'],
  ];
  for (const [fx, fy, sr, col] of splats) {
    const sx = fx * w;
    const sy = fy * h;
    ctx.fillStyle = col;
    for (let k = 0; k < 7; k++) {
      const a = rng() * Math.PI * 2;
      const d = rng() * sr * 0.75;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * d, sy + Math.sin(a) * d, sr * (0.2 + rng() * 0.38), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const shade = ctx.createRadialGradient(w * 0.36, h * 0.31, 80, w / 2, h / 2, Math.max(w, h) * 0.62);
  shade.addColorStop(0, 'rgba(255,232,190,0.16)');
  shade.addColorStop(1, 'rgba(50,25,8,0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
}

function drawNightBackground(ctx: CanvasRenderingContext2D, rng: () => number, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#131632');
  g.addColorStop(0.5, '#1b1840');
  g.addColorStop(1, '#10132c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // big soft neon pools
  const pools: [number, number, number, string][] = [
    [0.117, 0.167, 0.258, 'rgba(255,72,196,0.22)'],
    [0.906, 0.222, 0.25, 'rgba(52,210,255,0.2)'],
    [0.844, 0.889, 0.273, 'rgba(255,72,196,0.16)'],
    [0.125, 0.861, 0.25, 'rgba(70,110,255,0.2)'],
    [0.5, 0.5, 0.42, 'rgba(88,70,200,0.12)'],
    [0.32, 0.55, 0.32, 'rgba(255,72,196,0.12)'],
    [0.63, 0.18, 0.28, 'rgba(52,210,255,0.12)'],
  ];
  const maxDim = Math.max(w, h);
  for (const [fx, fy, fr, c] of pools) {
    const x = fx * w;
    const y = fy * h;
    const r = fr * maxDim;
    const pg = ctx.createRadialGradient(x, y, 10, x, y, r);
    pg.addColorStop(0, c);
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // woven carpet texture
  ctx.lineWidth = 1;
  for (let i = -h; i < w; i += 16) {
    ctx.strokeStyle = 'rgba(255,255,255,0.032)';
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h, h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.10)';
    ctx.beginPath();
    ctx.moveTo(i + h, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }
  for (let y = 8; y < h; y += 16) {
    for (let x = 8 + ((Math.floor(y / 16) % 2) * 8); x < w; x += 16) {
      ctx.fillStyle = `rgba(180,190,255,${0.035 + rng() * 0.03})`;
      ctx.fillRect(x, y, 1.6, 1.6);
    }
  }
  // stitched rug border
  ctx.strokeStyle = 'rgba(120,130,255,0.25)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  rr(ctx, 18, 18, w - 36, h - 36, 14);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

function propNotebook(ctx: CanvasRenderingContext2D, variant = 0): void {
  const covers = ['#3f6fb5', '#e0604a', '#f3c63d'];
  const cover = covers[variant % covers.length];
  withShadow(ctx, 4, 5, 0.22, () => {
    rr(ctx, -66, -44, 132, 88, 8);
    ctx.fill();
  });
  // pages under cover
  ctx.fillStyle = '#f8efdc';
  rr(ctx, -63, -41, 130, 86, 6);
  ctx.fill();
  ctx.fillStyle = cover;
  rr(ctx, -66, -44, 128, 84, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // spine strip
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  rr(ctx, -66, -44, 15, 84, 7);
  ctx.fill();
  // spiral rings
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 10; i++) {
    const y = -36 + i * 8;
    ctx.beginPath();
    ctx.arc(-53, y, 4.2, Math.PI * 0.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // cover label
  ctx.fillStyle = '#fbf2df';
  rr(ctx, -34, -26, 72, 38, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,35,50,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,45,60,0.6)';
  ctx.font = "700 12px 'Outfit Variable', sans-serif";
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(variant === 1 ? 'RACE NOTES' : 'TINY IDEAS', -26, -15);
  ctx.fillStyle = 'rgba(40,45,60,0.28)';
  for (let i = 0; i < 3; i++) {
    rr(ctx, -26, -5 + i * 7, 52 - i * 12, 2.2, 1.1);
    ctx.fill();
  }
  // elastic band
  ctx.strokeStyle = 'rgba(20,24,36,0.52)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(34, -44);
  ctx.lineTo(34, 40);
  ctx.stroke();
}

function propPencil(ctx: CanvasRenderingContext2D, variant = 0): void {
  const bodyCols = ['#ffc928', '#ee5b4a', '#33b7c9', '#8fd14f', '#f08c3a'];
  const col = bodyCols[variant % bodyCols.length];
  withShadow(ctx, 3, 4, 0.22, () => {
    rr(ctx, -58, -5, 110, 10, 2);
    ctx.fill();
  });
  // body
  ctx.fillStyle = col;
  ctx.fillRect(-56, -5, 104, 10);
  // facets
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(-56, -5, 104, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(-56, 2, 104, 3);
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-56, -5, 104, 10);
  // ferrule + eraser
  ctx.fillStyle = '#cfd3da';
  rr(ctx, -64, -5.2, 9, 10.4, 1.5);
  ctx.fill();
  ctx.fillStyle = '#f28b8b';
  rr(ctx, -73, -5, 10, 10, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // wooden cone
  ctx.fillStyle = '#f1d2a1';
  ctx.beginPath();
  ctx.moveTo(48, -5);
  ctx.lineTo(68, 0);
  ctx.lineTo(48, 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  ctx.fillStyle = '#3b3c44';
  ctx.beginPath();
  ctx.moveTo(61, -1.9);
  ctx.lineTo(68, 0);
  ctx.lineTo(61, 1.9);
  ctx.closePath();
  ctx.fill();
}

function propMug(ctx: CanvasRenderingContext2D): void {
  withShadow(ctx, 5, 6, 0.24, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fill();
  });
  // handle
  ctx.strokeStyle = '#f3e7d2';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(28, 4, 17, -1.15, 1.15);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(28, 4, 21.5, -1.1, 1.1);
  ctx.stroke();
  // cup
  ctx.fillStyle = '#fbf1de';
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,44,20,0.4)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // coffee
  const cg = ctx.createRadialGradient(-6, -7, 3, 0, 0, 28);
  cg.addColorStop(0, '#8a5633');
  cg.addColorStop(0.6, '#5a3520');
  cg.addColorStop(1, '#3d2416');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(0, 0, 27, 0, Math.PI * 2);
  ctx.fill();
  // crema swirl
  ctx.strokeStyle = 'rgba(232,196,152,0.5)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-4, 1, 11, 0.4, 3.2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(-9, -12, 9, 4, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function propEraser(ctx: CanvasRenderingContext2D, colA = '#3f8ec9', colB = '#f4efe2'): void {
  withShadow(ctx, 3, 4, 0.22, () => {
    rr(ctx, -23, -12, 46, 24, 5);
    ctx.fill();
  });
  ctx.fillStyle = colA;
  rr(ctx, -23, -12, 30, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#f7f1e4';
  rr(ctx, -4, -12, 27, 24, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.2;
  rr(ctx, -23, -12, 46, 24, 5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  rr(ctx, -16, 5, 18, 4, 2);
  ctx.fill();
  void colB;
}

function propCrayon(ctx: CanvasRenderingContext2D, variant = 0): void {
  const cols = ['#e74d3c', '#2c9bd6', '#7fc74a', '#f4c22b'];
  const col = cols[variant % cols.length];
  withShadow(ctx, 3, 4, 0.22, () => {
    rr(ctx, -36, -7, 64, 14, 3);
    ctx.fill();
  });
  ctx.fillStyle = col;
  rr(ctx, -35, -7, 60, 14, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(25, -7);
  ctx.lineTo(38, -1.5);
  ctx.lineTo(38, 1.5);
  ctx.lineTo(25, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 1;
  rr(ctx, -35, -7, 60, 14, 3);
  ctx.stroke();
  // wrapper band
  ctx.fillStyle = 'rgba(255,248,232,0.62)';
  ctx.fillRect(-17, -7, 28, 14);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(-3, 0, 8, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(-17, -7, 2, 14);
  ctx.fillRect(9, -7, 2, 14);
}

function propTape(ctx: CanvasRenderingContext2D, variant = 0): void {
  const cols = ['#f5e6c8', '#f08d86', '#4d5a66', '#e8b93d', '#8ecfc9'];
  const col = cols[variant % cols.length];
  withShadow(ctx, 4, 5, 0.24, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 29, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // tape layers
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  for (const r of [25, 21]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // cardboard core
  ctx.fillStyle = '#cba670';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#8e6b42';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  // loose end
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(27, -10);
  ctx.lineTo(46, -16);
  ctx.lineTo(48, -7);
  ctx.lineTo(28, 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function propStar(ctx: CanvasRenderingContext2D, color = '#ffd23f', glow = false): void {
  withShadow(ctx, 2, 3, 0.22, () => {
    starPath(ctx, 0, 0, 17, 7.5);
    ctx.fill();
  });
  ctx.save();
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = color;
  starPath(ctx, 0, 0, 17, 7.5);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,45,0,0.35)';
  ctx.lineWidth = 1.4;
  starPath(ctx, 0, 0, 17, 7.5);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  starPath(ctx, -3, -3.5, 6.5, 3);
  ctx.fill();
}

function propClip(ctx: CanvasRenderingContext2D, color = '#c9ced8', alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  withShadow(ctx, 2, 3, 0.2, () => {
    rr(ctx, -22, -7, 44, 14, 7);
    ctx.fill();
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -3);
  ctx.lineTo(14, -3);
  ctx.arc(14, 1, 4, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(-13, 5);
  ctx.arc(-13, 1.2, 3.8, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.lineTo(10, -2.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, -4.2);
  ctx.lineTo(12, -4.2);
  ctx.stroke();
  ctx.restore();
}

function propCard(ctx: CanvasRenderingContext2D, variant = 0): void {
  const cols = ['#fbf1dd', '#f8e2c8', '#e9f1f5'];
  const col = cols[variant % cols.length];
  withShadow(ctx, 3, 4, 0.2, () => {
    rr(ctx, -34, -22, 68, 44, 4);
    ctx.fill();
  });
  ctx.fillStyle = col;
  rr(ctx, -34, -22, 68, 44, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,32,24,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(224,86,66,0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-34, -10);
  ctx.lineTo(34, -10);
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,45,60,0.4)';
  for (let i = 0; i < 3; i++) {
    rr(ctx, -24, 2 + i * 6, 44 - i * 9, 2, 1);
    ctx.fill();
  }
  ctx.fillStyle = '#e05642';
  ctx.beginPath();
  ctx.arc(23, 13, 4.2, 0, Math.PI * 2);
  ctx.fill();
}

function propRuler(ctx: CanvasRenderingContext2D): void {
  withShadow(ctx, 4, 5, 0.22, () => {
    rr(ctx, -86, -13, 172, 26, 4);
    ctx.fill();
  });
  ctx.fillStyle = 'rgba(250,196,58,0.92)';
  rr(ctx, -86, -13, 172, 26, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(84,54,8,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // subtle sheen
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  rr(ctx, -82, -11, 164, 5, 2.5);
  ctx.fill();
  // ticks
  ctx.strokeStyle = 'rgba(44,32,12,0.72)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i <= 32; i++) {
    const x = -78 + i * 4.8;
    const long = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 13);
    ctx.lineTo(x, 13 - (long ? 10 : 6));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(44,32,12,0.75)';
  ctx.font = "700 8px 'Outfit Variable', sans-serif";
  ctx.textAlign = 'center';
  for (let i = 0; i < 7; i++) ctx.fillText(String(i + 1), -73 + i * 24, -3);
  // hanging hole
  ctx.fillStyle = 'rgba(31,86,95,0.9)';
  ctx.beginPath();
  ctx.arc(-78, 2, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function propSticky(ctx: CanvasRenderingContext2D, variant = 0): void {
  const cols = ['#ffe066', '#ff9db5', '#7fe0e6', '#b6e36f'];
  const col = cols[variant % cols.length];
  withShadow(ctx, 3, 4, 0.2, () => {
    rr(ctx, -25, -25, 50, 50, 2);
    ctx.fill();
  });
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(-25, -25);
  ctx.lineTo(25, -25);
  ctx.lineTo(25, 17);
  ctx.lineTo(15, 25);
  ctx.lineTo(-25, 25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.beginPath();
  ctx.moveTo(25, 17);
  ctx.lineTo(15, 25);
  ctx.lineTo(25, 25);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,36,12,0.45)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -10);
  ctx.lineTo(13, -10);
  ctx.moveTo(-16, -2);
  ctx.lineTo(16, -2);
  ctx.moveTo(-16, 6);
  ctx.lineTo(5, 6);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11, 9, 6, 0.2, 2.6);
  ctx.stroke();
}

function propWrench(ctx: CanvasRenderingContext2D): void {
  const steel = '#c7cdd7';
  withShadow(ctx, 4, 5, 0.24, () => {
    rr(ctx, -44, -6.5, 92, 13, 6.5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(52, 0, 14, 0, Math.PI * 2);
    ctx.arc(-50, 0, 16, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.lineCap = 'round';
  // handle
  rr(ctx, -44, -6.5, 92, 13, 6.5);
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,28,36,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // ring end
  ctx.strokeStyle = steel;
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.arc(52, 0, 10.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24,28,36,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(52, 0, 15.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(52, 0, 6.4, 0, Math.PI * 2);
  ctx.stroke();
  // open jaw end (C-shape opening to the left)
  ctx.strokeStyle = steel;
  ctx.lineWidth = 9;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(-50, 0, 11.5, 0.62, Math.PI * 2 - 0.62);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24,28,36,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-50, 0, 16.2, 0.55, Math.PI * 2 - 0.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-50, 0, 6.8, 0.75, Math.PI * 2 - 0.75);
  ctx.stroke();
  // highlights
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, -4);
  ctx.lineTo(34, -4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20,24,32,0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.lineTo(36, 4);
  ctx.stroke();
}

function propPaintCan(ctx: CanvasRenderingContext2D, variant = 0): void {
  const cols = ['#2fa5a0', '#ffd23f', '#ff6a55'];
  const col = cols[variant % cols.length];
  withShadow(ctx, 4, 5, 0.25, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
  });
  // can rim
  const rim = ctx.createRadialGradient(-10, -12, 4, 0, 0, 33);
  rim.addColorStop(0, '#f1f3f6');
  rim.addColorStop(0.55, '#c3c8d0');
  rim.addColorStop(1, '#868d98');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,28,36,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // paint
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  const pg = ctx.createRadialGradient(-8, -8, 2, 0, 0, 24);
  pg.addColorStop(0, 'rgba(255,255,255,0.4)');
  pg.addColorStop(0.55, 'rgba(255,255,255,0)');
  pg.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  // drip over the rim
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(11, 28, 4.6, 8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  // wire handle hint
  ctx.strokeStyle = 'rgba(30,34,42,0.65)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0.35, 1.15);
  ctx.stroke();
}

function propBolt(ctx: CanvasRenderingContext2D): void {
  withShadow(ctx, 3, 4, 0.24, () => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const x = Math.cos(a) * 20;
      const y = Math.sin(a) * 20;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  });
  const g = ctx.createLinearGradient(-18, -18, 18, 18);
  g.addColorStop(0, '#eef0f4');
  g.addColorStop(0.5, '#b5bcc7');
  g.addColorStop(1, '#7e8794');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 20;
    const y = Math.sin(a) * 20;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,28,36,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(42,46,56,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, Math.PI * 0.9, Math.PI * 1.7);
  ctx.stroke();
}

function propScrewdriver(ctx: CanvasRenderingContext2D): void {
  withShadow(ctx, 3, 4, 0.24, () => {
    rr(ctx, -60, -9, 62, 18, 8);
    ctx.fill();
    rr(ctx, 0, -3, 64, 6, 3);
    ctx.fill();
  });
  // shaft
  const sg = ctx.createLinearGradient(0, -4, 0, 4);
  sg.addColorStop(0, '#eef1f5');
  sg.addColorStop(0.5, '#b8bfc9');
  sg.addColorStop(1, '#7c8491');
  ctx.fillStyle = sg;
  rr(ctx, 0, -3.4, 60, 6.8, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,32,0.5)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  // flat tip
  ctx.fillStyle = '#9aa2ad';
  ctx.beginPath();
  ctx.moveTo(58, -3.4);
  ctx.lineTo(68, -4.5);
  ctx.lineTo(68, 4.5);
  ctx.lineTo(58, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // handle
  const hg = ctx.createLinearGradient(-60, -10, -60, 10);
  hg.addColorStop(0, '#ffd34f');
  hg.addColorStop(0.5, '#f0a92e');
  hg.addColorStop(1, '#c77a14');
  ctx.fillStyle = hg;
  rr(ctx, -62, -10, 60, 20, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54,32,6,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // grip bands
  ctx.fillStyle = 'rgba(34,36,44,0.8)';
  for (const x of [-48, -36, -24]) {
    rr(ctx, x, -8.5, 7, 17, 2.5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  rr(ctx, -52, -7, 42, 3.5, 1.7);
  ctx.fill();
}

function propCardboard(ctx: CanvasRenderingContext2D): void {
  withShadow(ctx, 4, 5, 0.24, () => {
    rr(ctx, -46, -34, 92, 68, 4);
    ctx.fill();
  });
  ctx.fillStyle = '#c99864';
  rr(ctx, -46, -34, 92, 68, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(64,38,16,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(-46, 20, 92, 14);
  // flap seam & tape
  ctx.strokeStyle = 'rgba(64,38,16,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, 34);
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,205,160,0.85)';
  ctx.save();
  ctx.translate(0, -6);
  ctx.rotate(-0.12);
  ctx.fillRect(-38, -6, 76, 12);
  ctx.restore();
  // shipping label
  ctx.fillStyle = '#f7f0e2';
  rr(ctx, -35, 6, 42, 20, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(40,36,34,0.55)';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(-30, 11 + i * 4.6, 30 - i * 5, 1.8);
  }
  ctx.fillStyle = '#e05642';
  ctx.beginPath();
  ctx.moveTo(18, 10);
  ctx.lineTo(30, 22);
  ctx.lineTo(18, 22);
  ctx.lineTo(30, 10);
  ctx.closePath();
  ctx.fill();
}

function propCassette(ctx: CanvasRenderingContext2D, variant = 0): void {
  const bodyCols = ['#2c2f4a', '#46306b', '#1d3d55'];
  const labelCols = ['#ffd23f', '#ff6fb5', '#4fe1e8'];
  const body = bodyCols[variant % bodyCols.length];
  const label = labelCols[variant % labelCols.length];
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = body;
  rr(ctx, -48, -30, 96, 60, 6);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  rr(ctx, -48, -30, 96, 60, 6);
  ctx.stroke();
  // label
  ctx.fillStyle = '#f6eedc';
  rr(ctx, -42, -24, 84, 33, 3);
  ctx.fill();
  ctx.fillStyle = label;
  ctx.fillRect(-42, -24, 84, 6);
  ctx.fillStyle = 'rgba(30,30,44,0.6)';
  ctx.font = "700 7px 'Outfit Variable', sans-serif";
  ctx.textAlign = 'left';
  ctx.fillText(variant === 1 ? 'TINY MIX B' : 'TINY MIX A', -38, 3);
  // window
  ctx.fillStyle = '#1a1c2b';
  rr(ctx, -21, -14, 42, 13, 5);
  ctx.fill();
  // reels
  for (const rx of [-12, 12]) {
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(rx, -7.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2d3b';
    ctx.beginPath();
    ctx.arc(rx, -7.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = label;
    ctx.lineWidth = 1.1;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(rx + Math.cos(a) * 2.3, -7.5 + Math.sin(a) * 2.3);
      ctx.lineTo(rx + Math.cos(a) * 4, -7.5 + Math.sin(a) * 4);
      ctx.stroke();
    }
  }
  // trapezoid bottom detail
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-24, 24);
  ctx.lineTo(-17, 14);
  ctx.lineTo(17, 14);
  ctx.lineTo(24, 24);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (const [sx, sy] of [[-42, -24], [42, -24], [-42, 24], [42, 24]] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function propGlowstick(ctx: CanvasRenderingContext2D, variant = 0): void {
  const cols = ['#ff4ecd', '#2ee6ff', '#b6ff5c', '#ffd23f'];
  const col = cols[variant % cols.length];
  ctx.save();
  ctx.shadowColor = col;
  ctx.shadowBlur = 22;
  ctx.fillStyle = col;
  rr(ctx, -44, -6, 88, 12, 6);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  rr(ctx, -35, -2.6, 68, 3.6, 1.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1.4;
  rr(ctx, -44, -6, 88, 12, 6);
  ctx.stroke();
  // connector cap
  ctx.fillStyle = '#1a1d34';
  rr(ctx, 38, -6.6, 9, 13.2, 3);
  ctx.fill();
}

function propHeadphones(ctx: CanvasRenderingContext2D): void {
  withShadow(ctx, 4, 5, 0.35, () => {
    ctx.beginPath();
    ctx.arc(0, 0, 46, Math.PI * 0.1, Math.PI * 0.9, true);
    ctx.fill();
  });
  // headband
  ctx.strokeStyle = '#23263a';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -4, 42, Math.PI * 0.12, Math.PI * 0.88, true);
  ctx.stroke();
  ctx.strokeStyle = '#4b5078';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -4, 42, Math.PI * 0.2, Math.PI * 0.8, true);
  ctx.stroke();
  // ear cups
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 42, 4);
    ctx.rotate(sx * 0.1);
    ctx.fillStyle = '#1c1f30';
    rr(ctx, -14, -22, 28, 48, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ff4ecd';
    rr(ctx, -8, -15, 16, 34, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, -5, -11, 4, 24, 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawProp(ctx: CanvasRenderingContext2D, prop: PropDef): void {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  ctx.rotate(prop.rot ?? 0);
  const sc = prop.scale ?? 1;
  ctx.scale(sc, sc);
  const variant = prop.variant ?? 0;
  switch (prop.type) {
    case 'notebook': propNotebook(ctx, variant); break;
    case 'pencil': propPencil(ctx, variant); break;
    case 'mug': propMug(ctx); break;
    case 'eraser': propEraser(ctx); break;
    case 'crayon': propCrayon(ctx, variant); break;
    case 'tape': propTape(ctx, variant); break;
    case 'starSticker': propStar(ctx, '#ffd23f'); break;
    case 'clip': propClip(ctx); break;
    case 'card': propCard(ctx, variant); break;
    case 'ruler': propRuler(ctx); break;
    case 'sticky': propSticky(ctx, variant); break;
    case 'wrench': propWrench(ctx); break;
    case 'paintcan': propPaintCan(ctx, variant); break;
    case 'bolt': propBolt(ctx); break;
    case 'screwdriver': propScrewdriver(ctx); break;
    case 'cardboard': propCardboard(ctx); break;
    case 'cassette': propCassette(ctx, variant); break;
    case 'glowstick': propGlowstick(ctx, variant); break;
    case 'headphones': propHeadphones(ctx); break;
    default: break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Road
// ---------------------------------------------------------------------------

function strokeSampleRange(
  ctx: CanvasRenderingContext2D,
  samples: { x: number; y: number }[],
  from: number,
  to: number,
  width: number,
  color: string,
  cap: CanvasLineCap = 'round',
): void {
  const n = samples.length;
  if (to < from) to += n;
  ctx.beginPath();
  ctx.lineCap = cap;
  ctx.lineJoin = 'round';
  for (let k = from; k <= to; k++) {
    const s = samples[((k % n) + n) % n];
    if (k === from) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawRoad(ctx: CanvasRenderingContext2D, track: Track, theme: ThemeId): void {
  const pal = PALETTES[theme];
  const h = track.halfWidth;
  const n = track.n;
  const center = track.samples;
  const inner = track.inner; // infield boundary
  const outer = track.outer; // outside boundary
  const isNight = theme === 'night';

  // Drop shadow under the whole toy track
  ctx.save();
  ctx.translate(7, 11);
  strokeClosed(ctx, center, 2 * h + 28, pal.shadow);
  ctx.restore();

  // Toy rim: outer dark stroke, inset light rim
  strokeClosed(ctx, center, 2 * h + 27, pal.rimStroke);
  strokeClosed(ctx, center, 2 * h + 23, pal.rim);

  // Rim highlight (upper-left)
  ctx.save();
  ctx.translate(-1.2, -1.2);
  strokeClosed(ctx, center, 2 * h + 24, 'rgba(255,255,255,0.2)');
  ctx.restore();

  // Alternating curb strips around both edges
  const block = 4;
  if (isNight) ctx.save();
  if (isNight && pal.glow) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 18;
  }
  for (let start = 0; start < n; start += block) {
    const end = start + block;
    const useA = Math.floor(start / block) % 2 === 0;
    const col = useA ? pal.curbA : pal.curbB;
    strokeSampleRange(ctx, inner, start, end, 7.6, col, 'butt');
    strokeSampleRange(ctx, outer, start, end, 7.6, col, 'butt');
  }
  if (isNight) ctx.restore();

  // Road base
  strokeClosed(ctx, center, 2 * h, pal.road);

  // Dirt section overlays
  const dirtRuns: [number, number][] = [];
  let runStart = -1;
  for (let i = 0; i < n; i++) {
    const dirt = track.surfaces[i] === 'dirt';
    if (dirt && runStart < 0) runStart = i;
    if ((!dirt || i === n - 1) && runStart >= 0) {
      const end = dirt && i === n - 1 ? n : i - 1;
      dirtRuns.push([runStart, end]);
      runStart = -1;
    }
  }
  for (const [a, b] of dirtRuns) {
    strokeSampleRange(ctx, center, a, b + 1, 2 * h - 2, pal.dirt, 'round');
    // scuffed darker lines inside the dirt
    ctx.save();
    ctx.globalAlpha *= 0.28;
    for (const off of [-h * 0.3, 0, h * 0.3]) {
      const pts: { x: number; y: number }[] = [];
      for (let k = a; k <= b; k++) {
        const s = center[k % n];
        pts.push({ x: s.x + s.nx * off, y: s.y + s.ny * off });
      }
      if (pts.length > 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = '#6f4c30';
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Road surface texture clipped to the ring between outer and inner
  ctx.save();
  const ring = new Path2D();
  ring.moveTo(outer[0].x, outer[0].y);
  for (let i = 1; i < n; i++) ring.lineTo(outer[i].x, outer[i].y);
  ring.closePath();
  ring.moveTo(inner[0].x, inner[0].y);
  for (let i = n - 1; i >= 0; i--) ring.lineTo(inner[i].x, inner[i].y);
  ring.closePath();
  ctx.clip(ring, 'evenodd');
  const rng = mulberry32(track.def.id.length * 7919 + 17);
  const world = track.world;
  const textureCount = Math.round(950 * ((world.width * world.height) / (1280 * 720)));
  for (let i = 0; i < textureCount; i++) {
    const x = rng() * world.width;
    const y = rng() * world.height;
    const light = rng() > 0.52;
    ctx.fillStyle = light ? `rgba(255,255,255,${0.022 + rng() * 0.04})` : `rgba(0,0,0,${0.05 + rng() * 0.07})`;
    const w = 1 + rng() * 5;
    ctx.fillRect(x, y, w, 0.8 + rng() * 1.2);
  }
  // subtle worn racing line: lighter broad stroke slightly off-centre
  ctx.globalAlpha = 0.16;
  strokeClosed(ctx, center, 2 * h * 0.36, 'rgba(255,255,255,0.13)');
  ctx.restore();

  // Edge lines
  ctx.save();
  if (isNight && pal.glow) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 12;
  }
  const edgeOffset = h - 6.2;
  const edgeA = center.map((s) => ({ x: s.x + s.nx * edgeOffset, y: s.y + s.ny * edgeOffset }));
  const edgeB = center.map((s) => ({ x: s.x - s.nx * edgeOffset, y: s.y - s.ny * edgeOffset }));
  strokeClosed(ctx, edgeA, 2.4, pal.edge);
  strokeClosed(ctx, edgeB, 2.4, pal.edge);
  ctx.restore();

  // Direction chevrons painted on the road (one per checkpoint interval)
  for (let k = 0; k < 8; k++) {
    const frac = (k + 0.5) / 8;
    const s = track.sampleAtU(frac);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.strokeStyle = pal.arrow;
    ctx.globalAlpha = isNight ? 0.32 : 0.2;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-8 + k * 10 - 5, -8);
      ctx.lineTo(-8 + k * 10 + 3, 0);
      ctx.lineTo(-8 + k * 10 - 5, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawStartLine(ctx, track, pal);
  drawGridMarks(ctx, track, pal);
  void block;
}

function drawStartLine(ctx: CanvasRenderingContext2D, track: Track, pal: Palette): void {
  const s = track.samples[0];
  const h = track.halfWidth;
  const cols = 12;
  const cellH = 7.4;
  const rows = 3;
  const width = (2 * h - 13) / cols;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const totalLen = rows * cellH;
  // backing plate
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-totalLen / 2 + 1.5, -(2 * h - 13) / 2 + 2, totalLen, 2 * h - 13);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? pal.checkerA : pal.checkerB;
      ctx.fillRect(-totalLen / 2 + r * cellH, -(2 * h - 13) / 2 + c * width, cellH + 0.2, width + 0.2);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-totalLen / 2, -(2 * h - 13) / 2, totalLen, 2 * h - 13);
  ctx.restore();
}

function drawGridMarks(ctx: CanvasRenderingContext2D, track: Track, pal: Palette): void {
  for (const slot of track.gridSlots) {
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate(slot.angle);
    ctx.strokeStyle = pal.edge;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    const x1 = -16;
    const x2 = 18;
    const y1 = -11;
    const y2 = 11;
    const L = 6;
    // four corner brackets
    ctx.beginPath();
    ctx.moveTo(x1 + L, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 + L);
    ctx.moveTo(x2 - L, y1); ctx.lineTo(x2, y1); ctx.lineTo(x2, y1 + L);
    ctx.moveTo(x1 + L, y2); ctx.lineTo(x1, y2); ctx.lineTo(x1, y2 - L);
    ctx.moveTo(x2 - L, y2); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - L);
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Tiled scene builders
// ---------------------------------------------------------------------------

export const SCENE_SCALE = 2;
/** World-space edge of one cached scene tile. 768 world px → 1536 px canvas at 2×. */
export const SCENE_TILE = 768;

interface SceneTile {
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

const sceneCache = new Map<string, SceneTile>();
let sceneTrackId = '';

function paintScene(ctx: CanvasRenderingContext2D, track: Track): void {
  const theme = track.def.theme;
  const { width: w, height: h } = track.world;
  const rng = mulberry32(track.def.id.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7));
  switch (theme) {
    case 'table': drawTableBackground(ctx, rng, w, h); break;
    case 'study': drawStudyBackground(ctx, rng, w, h); break;
    case 'workshop': drawWorkshopBackground(ctx, rng, w, h); break;
    case 'night': drawNightBackground(ctx, rng, w, h); break;
  }
  // Decor props sit on the table, underneath the toy track rim.
  for (const prop of track.def.props) drawProp(ctx, prop);
  drawRoad(ctx, track, theme);
}

function getSceneTile(track: Track, tx: number, ty: number): SceneTile {
  const key = `${track.def.id}:${tx}:${ty}`;
  const cached = sceneCache.get(key);
  if (cached) return cached;
  const world = track.world;
  const x = tx * SCENE_TILE;
  const y = ty * SCENE_TILE;
  const w = Math.min(SCENE_TILE, world.width - x);
  const h = Math.min(SCENE_TILE, world.height - y);
  // Overlap neighbouring tiles by one world pixel so anti-aliased edges never show seams.
  const left = x > 0 ? 1 : 0;
  const top = y > 0 ? 1 : 0;
  const right = x + w < world.width ? 1 : 0;
  const bottom = y + h < world.height ? 1 : 0;
  const rw = w + left + right;
  const rh = h + top + bottom;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(rw * SCENE_SCALE);
  canvas.height = Math.ceil(rh * SCENE_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(SCENE_SCALE, SCENE_SCALE);
  ctx.translate(-(x - left), -(y - top));
  ctx.beginPath();
  ctx.rect(x - left, y - top, rw, rh);
  ctx.clip();
  paintScene(ctx, track);
  const tile: SceneTile = { canvas, x: x - left, y: y - top, w: rw, h: rh };
  sceneCache.set(key, tile);
  return tile;
}

/** Draw every cached/pre-rendered scene tile overlapping the camera's world rectangle. */
export function drawTrackScene(
  ctx: CanvasRenderingContext2D,
  track: Track,
  view: { x: number; y: number; width: number; height: number },
): void {
  if (sceneTrackId !== track.def.id) {
    // Only keep one track's tile atlas in memory at a time.
    sceneCache.clear();
    sceneTrackId = track.def.id;
  }
  const world = track.world;
  const x0 = clamp(Math.floor(view.x / SCENE_TILE), 0, Math.ceil(world.width / SCENE_TILE) - 1);
  const y0 = clamp(Math.floor(view.y / SCENE_TILE), 0, Math.ceil(world.height / SCENE_TILE) - 1);
  const x1 = clamp(Math.floor((view.x + view.width) / SCENE_TILE), 0, Math.ceil(world.width / SCENE_TILE) - 1);
  const y1 = clamp(Math.floor((view.y + view.height) / SCENE_TILE), 0, Math.ceil(world.height / SCENE_TILE) - 1);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const tile = getSceneTile(track, tx, ty);
      ctx.drawImage(tile.canvas, tile.x, tile.y, tile.w, tile.h);
    }
  }
}

export function clearSceneCache(): void {
  sceneCache.clear();
  sceneTrackId = '';
}

export interface MiniMapRacer {
  x: number;
  y: number;
  slot: number;
  finished?: boolean;
}

export interface MiniMapOptions {
  racers?: MiniMapRacer[];
  camera?: { x: number; y: number; viewH: number; aspect: number };
}

/** Draw an overhead minimap of the circuit into a small DOM canvas. */
export function drawTrackMiniMap(canvas: HTMLCanvasElement, track: Track, opts: MiniMapOptions = {}): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || 240;
  const cssH = canvas.clientHeight || 120;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const b = track.bounds;
  const pad = 10;
  const scale = Math.min((cssW - pad * 2) / (b.maxX - b.minX), (cssH - pad * 2) / (b.maxY - b.minY));
  const ox = (cssW - (b.maxX - b.minX) * scale) / 2 - b.minX * scale;
  const oy = (cssH - (b.maxY - b.minY) * scale) / 2 - b.minY * scale;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  const path = closedPath(ctx, track.samples);
  // rim
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = track.def.width + 24;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke(path);
  ctx.lineWidth = track.def.width + 16;
  ctx.strokeStyle = THEME_META[track.def.theme].swatch[2] + 'dd';
  ctx.stroke(path);
  // road
  ctx.lineWidth = track.def.width;
  ctx.strokeStyle = PALETTES[track.def.theme].road;
  ctx.stroke(path);
  // dirt
  const surf = track.surfaces;
  if (surf.includes('dirt')) {
    let start = -1;
    const runs: [number, number][] = [];
    for (let i = 0; i < track.n; i++) {
      const d = surf[i] === 'dirt';
      if (d && start < 0) start = i;
      if ((!d || i === track.n - 1) && start >= 0) {
        runs.push([start, d ? i : i - 1]);
        start = -1;
      }
    }
    ctx.strokeStyle = PALETTES[track.def.theme].dirt;
    ctx.lineWidth = track.def.width - 4;
    ctx.lineCap = 'round';
    for (const [a, b2] of runs) {
      ctx.beginPath();
      for (let k = a; k <= b2; k++) {
        const s = track.samples[k % track.n];
        if (k === a) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      }
      ctx.stroke();
    }
  }
  // dashed centre line
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 22]);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.stroke(path);
  ctx.setLineDash([]);
  // start line
  const s0 = track.samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  ctx.fillStyle = '#fff6e4';
  ctx.fillRect(-8, -track.def.width / 2 + 4, 16, track.def.width - 8);
  ctx.fillStyle = '#1b1e28';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(-8, -track.def.width / 2 + 4 + i * ((track.def.width - 8) / 4), 8, (track.def.width - 8) / 8);
    ctx.fillRect(0, -track.def.width / 2 + 4 + i * ((track.def.width - 8) / 4) + (track.def.width - 8) / 8, 8, (track.def.width - 8) / 8);
  }
  ctx.restore();

  // Live camera viewport, clipped to the minimap canvas and the track's framing.
  if (opts.camera) {
    const cam = opts.camera;
    const vw = cam.viewH * cam.aspect;
    const vh = cam.viewH;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-ox / scale, -oy / scale, cssW / scale, cssH / scale);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.5 / scale;
    ctx.beginPath();
    ctx.roundRect(cam.x - vw / 2, cam.y - vh / 2, vw, vh, 7 / scale);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Racer dots (drawn last so they stay readable on top of the camera rectangle).
  for (const racer of opts.racers ?? []) {
    const color = PLAYERS[racer.slot % PLAYERS.length]?.color ?? '#fff4dc';
    ctx.save();
    ctx.globalAlpha = racer.finished ? 0.55 : 1;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(8,10,18,0.9)';
    ctx.lineWidth = 2 / scale;
    ctx.beginPath();
    ctx.arc(racer.x, racer.y, 4.6 / scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Draw a large, glossy car preview into a DOM canvas. */
export function drawCarShowcase(
  canvas: HTMLCanvasElement,
  config: CarConfig,
  slot: number,
  opts: { angle?: number; wheelAngle?: number; scale?: number; glow?: string; pedestal?: boolean } = {},
): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssW = canvas.clientWidth || 300;
  const cssH = canvas.clientHeight || 200;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const color = opts.glow ?? '#ff6a4d';

  // backdrop glow
  const g = ctx.createRadialGradient(cssW * 0.5, cssH * 0.52, 4, cssW * 0.5, cssH * 0.52, cssW * 0.55);
  g.addColorStop(0, hexA(color, 0.34));
  g.addColorStop(0.55, hexA(color, 0.1));
  g.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cssW, cssH);

  // dashed turntable ring
  ctx.save();
  ctx.translate(cssW * 0.5, cssH * 0.54);
  ctx.strokeStyle = 'rgba(255,248,234,0.22)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 8]);
  ctx.beginPath();
  ctx.ellipse(0, 0, cssW * 0.34, cssH * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,248,234,0.1)';
  ctx.beginPath();
  ctx.ellipse(0, 0, cssW * 0.42, cssH * 0.41, 0, 0, Math.PI * 2);
  ctx.stroke();
  // floor shadow
  const fs = ctx.createRadialGradient(8, 18, 6, 8, 18, cssW * 0.3);
  fs.addColorStop(0, 'rgba(0,0,0,0.38)');
  fs.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fs;
  ctx.beginPath();
  ctx.ellipse(8, 14, cssW * 0.3, cssH * 0.19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // car
  const baseScale = Math.min(cssW / 40, cssH / 28) * (opts.scale ?? 1);
  const scale = Math.max(1.6, baseScale * 0.52);
  ctx.save();
  ctx.translate(cssW * 0.5, cssH * 0.5);
  ctx.scale(scale, scale);
  ctx.rotate(opts.angle ?? -0.22);
  // highlight sweep behind car is handled by canvas layers
  drawCar(ctx, config, { wheelAngle: opts.wheelAngle ?? 0.18, slot, alpha: 1 });
  ctx.restore();
}

function hexA(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

import { ACCENTS, BODIES, DECALS, PAINTS, RIMS, SPOILERS, WHEELS, type CarConfig } from '../content/cars';
import { clamp, shade } from '../core/math';

export interface DrawCarOptions {
  wheelAngle?: number;
  slot?: number;
  shadow?: boolean;
  alpha?: number;
}

interface CarGeom {
  body: number;
  L: number;
  W: number;
  hl: number;
  hw: number;
  wheelX: number;
  wheelY: number;
  wheelLen: number;
  wheelWid: number;
  roofX1: number;
  roofX2: number;
  roofHalf: number;
  windshield: [number, number][] | null; // quad TL, TR, BR, BL in local car coords (x forward, y right)
  rearGlass: [number, number][] | null;
  sideWin: { x1: number; x2: number; y: number; h: number } | null;
  frontLamp: { x: number; y: number; rx: number; ry: number };
  rearLamp: { x: number; y: number; rx: number; ry: number };
}

const GEOM: CarGeom[] = [
  {
    body: 0, L: 39, W: 22, hl: 19.5, hw: 11,
    wheelX: 12.2, wheelY: 9.8, wheelLen: 8.2, wheelWid: 4.4,
    roofX1: -11, roofX2: 7, roofHalf: 7.2,
    windshield: [[7.0, -7.2], [12.2, -5.6], [12.2, 5.6], [7.0, 7.2]],
    rearGlass: [[-15.6, -6.0], [-11.4, -7.0], [-11.4, 7.0], [-15.6, 6.0]],
    sideWin: { x1: -8.8, x2: 5.6, y: 9.15, h: 1.65 },
    frontLamp: { x: 16.4, y: 5.6, rx: 1.5, ry: 2.1 },
    rearLamp: { x: -18.1, y: 6.4, rx: 0.95, ry: 1.8 },
  },
  {
    body: 1, L: 42, W: 21, hl: 21, hw: 10.5,
    wheelX: 13.1, wheelY: 9.3, wheelLen: 8.8, wheelWid: 4.4,
    roofX1: -8.4, roofX2: 3.4, roofHalf: 6.6,
    windshield: [[3.3, -6.6], [9.8, -5.0], [9.8, 5.0], [3.3, 6.6]],
    rearGlass: [[-13.6, -5.0], [-8.6, -6.3], [-8.6, 6.3], [-13.6, 5.0]],
    sideWin: { x1: -6.7, x2: 2.4, y: 8.35, h: 1.55 },
    frontLamp: { x: 18.7, y: 4.4, rx: 1.7, ry: 1.65 },
    rearLamp: { x: -19.6, y: 6.0, rx: 0.9, ry: 1.7 },
  },
  {
    body: 2, L: 38, W: 21, hl: 19, hw: 7.6,
    wheelX: 11.6, wheelY: 10.9, wheelLen: 9.2, wheelWid: 5.2,
    roofX1: -15.8, roofX2: -6.2, roofHalf: 4.7,
    windshield: [[3.0, -5.0], [6.8, -4.0], [6.8, 4.0], [3.0, 5.0]],
    rearGlass: null,
    sideWin: null,
    frontLamp: { x: 16.9, y: 2.7, rx: 1.4, ry: 1.4 },
    rearLamp: { x: -18.2, y: 3.6, rx: 0.9, ry: 1.4 },
  },
  {
    body: 3, L: 42, W: 22, hl: 21, hw: 11,
    wheelX: 13.2, wheelY: 9.8, wheelLen: 8.8, wheelWid: 4.6,
    roofX1: 1.8, roofX2: 10.0, roofHalf: 7.1,
    windshield: [[10.0, -7.1], [14.8, -5.7], [14.8, 5.7], [10.0, 7.1]],
    rearGlass: [[1.1, -5.9], [2.4, -6.3], [2.4, 6.3], [1.1, 5.9]],
    sideWin: { x1: 2.8, x2: 9.6, y: 9.45, h: 1.6 },
    frontLamp: { x: 18.5, y: 5.5, rx: 1.45, ry: 2.0 },
    rearLamp: { x: -20.1, y: 7.0, rx: 0.85, ry: 1.5 },
  },
  {
    body: 4, L: 41, W: 24, hl: 20.5, hw: 12,
    wheelX: 13.0, wheelY: 10.7, wheelLen: 8.0, wheelWid: 4.6,
    roofX1: -14.6, roofX2: 10.3, roofHalf: 8.4,
    windshield: [[10.3, -8.4], [16.2, -7.3], [16.2, 7.3], [10.3, 8.4]],
    rearGlass: [[-18.8, -7.0], [-15.3, -7.6], [-15.3, 7.6], [-18.8, 7.0]],
    sideWin: { x1: -12.0, x2: 9.6, y: 10.3, h: 1.7 },
    frontLamp: { x: 18.8, y: 7.1, rx: 1.35, ry: 2.0 },
    rearLamp: { x: -19.6, y: 8.0, rx: 0.8, ry: 1.6 },
  },
];

export function carGeometry(bodyIndex: number): CarGeom {
  return GEOM[clamp(bodyIndex, 0, GEOM.length - 1)];
}

function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return (((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255;
}

/** Symmetric rounded body silhouettes in local car coordinates (+X forward). */
function traceBody(ctx: CanvasRenderingContext2D, body: number, hl: number, hw: number): void {
  ctx.beginPath();
  switch (body) {
    case 0: {
      // Hatchback
      ctx.moveTo(hl - 4.6, -hw * 0.82);
      ctx.quadraticCurveTo(hl, -hw * 0.72, hl, -hw * 0.38);
      ctx.lineTo(hl, hw * 0.38);
      ctx.quadraticCurveTo(hl, hw * 0.72, hl - 4.6, hw * 0.82);
      ctx.quadraticCurveTo(hl - 9.5, hw * 0.98, 0, hw);
      ctx.quadraticCurveTo(-hl + 5, hw * 0.98, -hl + 2.2, hw * 0.84);
      ctx.quadraticCurveTo(-hl, hw * 0.72, -hl, hw * 0.36);
      ctx.lineTo(-hl, -hw * 0.36);
      ctx.quadraticCurveTo(-hl, -hw * 0.72, -hl + 2.2, -hw * 0.84);
      ctx.quadraticCurveTo(-hl + 5, -hw * 0.98, 0, -hw);
      ctx.quadraticCurveTo(hl - 9.5, -hw * 0.98, hl - 4.6, -hw * 0.82);
      break;
    }
    case 1: {
      // Coupe: tapered nose and a slightly tucked tail.
      ctx.moveTo(hl - 8.4, -hw * 0.84);
      ctx.quadraticCurveTo(hl - 2, -hw * 0.76, hl, -hw * 0.52);
      ctx.quadraticCurveTo(hl + 0.7, 0, hl, hw * 0.52);
      ctx.quadraticCurveTo(hl - 2, hw * 0.76, hl - 8.4, hw * 0.84);
      ctx.quadraticCurveTo(0, hw * 1.02, -hl + 4, hw * 0.94);
      ctx.quadraticCurveTo(-hl, hw * 0.86, -hl, hw * 0.48);
      ctx.lineTo(-hl, -hw * 0.48);
      ctx.quadraticCurveTo(-hl, -hw * 0.86, -hl + 4, -hw * 0.94);
      ctx.quadraticCurveTo(0, -hw * 1.02, hl - 8.4, -hw * 0.84);
      break;
    }
    case 2: {
      // Dune buggy: narrow teardrop tub.
      ctx.moveTo(hl - 4.2, -hw * 0.5);
      ctx.quadraticCurveTo(hl + 0.2, -hw * 0.38, hl - 0.6, -hw * 0.12);
      ctx.quadraticCurveTo(hl - 1.2, 0, hl - 0.6, hw * 0.12);
      ctx.quadraticCurveTo(hl + 0.2, hw * 0.38, hl - 4.2, hw * 0.5);
      ctx.quadraticCurveTo(8, hw * 0.9, 1, hw * 0.96);
      ctx.quadraticCurveTo(-9, hw, -14, hw * 0.82);
      ctx.quadraticCurveTo(-hl + 1.2, hw * 0.72, -hl, hw * 0.38);
      ctx.quadraticCurveTo(-hl - 0.7, 0, -hl, -hw * 0.38);
      ctx.quadraticCurveTo(-hl + 1.2, -hw * 0.72, -14, -hw * 0.82);
      ctx.quadraticCurveTo(-9, -hw, 1, -hw * 0.96);
      ctx.quadraticCurveTo(8, -hw * 0.9, hl - 4.2, -hw * 0.5);
      break;
    }
    case 3: {
      // Pickup: cab up front, squared-off bed.
      ctx.moveTo(hl - 4.2, -hw * 0.84);
      ctx.quadraticCurveTo(hl, -hw * 0.76, hl, -hw * 0.38);
      ctx.lineTo(hl, hw * 0.38);
      ctx.quadraticCurveTo(hl, hw * 0.76, hl - 4.2, hw * 0.84);
      ctx.lineTo(1.2, hw * 0.98);
      ctx.quadraticCurveTo(-1.4, hw * 0.96, -3.2, hw * 0.84);
      ctx.lineTo(-hl + 2, hw * 0.84);
      ctx.quadraticCurveTo(-hl, hw * 0.82, -hl, hw * 0.62);
      ctx.lineTo(-hl, -hw * 0.62);
      ctx.quadraticCurveTo(-hl, -hw * 0.82, -hl + 2, -hw * 0.84);
      ctx.lineTo(-3.2, -hw * 0.84);
      ctx.quadraticCurveTo(-1.4, -hw * 0.96, 1.2, -hw * 0.98);
      ctx.closePath();
      break;
    }
    default: {
      // Tiny van: friendly box.
      ctx.moveTo(hl - 3.6, -hw * 0.86);
      ctx.quadraticCurveTo(hl, -hw * 0.76, hl, -hw * 0.42);
      ctx.lineTo(hl, hw * 0.42);
      ctx.quadraticCurveTo(hl, hw * 0.76, hl - 3.6, hw * 0.86);
      ctx.quadraticCurveTo(hl - 8, hw * 0.98, -hl + 4, hw * 0.98);
      ctx.quadraticCurveTo(-hl, hw * 0.92, -hl, hw * 0.5);
      ctx.lineTo(-hl, -hw * 0.5);
      ctx.quadraticCurveTo(-hl, -hw * 0.92, -hl + 4, -hw * 0.98);
      ctx.quadraticCurveTo(hl - 8, -hw * 0.98, hl - 3.6, -hw * 0.86);
      break;
    }
  }
  ctx.closePath();
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

function polygon(ctx: CanvasRenderingContext2D, pts: [number, number][]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  wid: number,
  style: number,
  rim: string,
  buggy: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Tire
  rr(ctx, -len / 2, -wid / 2, len, wid, wid * 0.32);
  ctx.fillStyle = '#15171d';
  ctx.fill();
  ctx.strokeStyle = '#08090c';
  ctx.lineWidth = 0.6;
  ctx.stroke();
  // Sidewall highlight
  rr(ctx, -len / 2 + 0.9, -wid / 2 + 0.7, len - 1.8, wid * 0.24, wid * 0.12);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();

  switch (style) {
    case 0: {
      // Street: a small colored center bar.
      rr(ctx, -len * 0.25, -0.65, len * 0.5, 1.3, 0.6);
      ctx.fillStyle = rim;
      ctx.fill();
      break;
    }
    case 1: {
      // Five-spoke: bright V-shaped spokes on the tread.
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-len * 0.3, -wid * 0.26);
      ctx.lineTo(-len * 0.05, 0);
      ctx.lineTo(-len * 0.3, wid * 0.26);
      ctx.moveTo(len * 0.3, -wid * 0.26);
      ctx.lineTo(len * 0.05, 0);
      ctx.lineTo(len * 0.3, wid * 0.26);
      ctx.moveTo(-len * 0.26, 0);
      ctx.lineTo(len * 0.26, 0);
      ctx.stroke();
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(0, 0, 1.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 2: {
      // Turbofan disc
      rr(ctx, -len * 0.31, -wid * 0.31, len * 0.62, wid * 0.62, wid * 0.24);
      ctx.fillStyle = rim;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, 0.85, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 3: {
      // Rally knobby tread
      ctx.strokeStyle = '#4a4e59';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (const ox of [-len * 0.27, 0, len * 0.27]) {
        ctx.moveTo(ox - 1.1, -wid * 0.42);
        ctx.lineTo(ox + 1.1, wid * 0.42);
      }
      ctx.stroke();
      rr(ctx, -len * 0.24, -0.6, len * 0.48, 1.2, 0.5);
      ctx.fillStyle = rim;
      ctx.fill();
      break;
    }
    default: {
      // Classic whitewall
      rr(ctx, -len * 0.34, -wid * 0.3, len * 0.68, wid * 0.6, wid * 0.25);
      ctx.strokeStyle = rim;
      ctx.lineWidth = buggy ? 1.0 : 0.95;
      ctx.stroke();
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(0, 0, 1.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawGlass(ctx: CanvasRenderingContext2D, pts: [number, number][], sheen = true): void {
  polygon(ctx, pts);
  const minX = Math.min(...pts.map((p) => p[0]));
  const maxX = Math.max(...pts.map((p) => p[0]));
  const g = ctx.createLinearGradient(minX, 0, maxX, 0);
  g.addColorStop(0, '#182b40');
  g.addColorStop(0.45, '#2f536f');
  g.addColorStop(1, '#3f6a88');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,14,24,0.72)';
  ctx.lineWidth = 0.65;
  ctx.lineJoin = 'round';
  ctx.stroke();
  if (sheen) {
    const p0 = pts[0];
    const p3 = pts[3];
    const p1 = pts[1];
    const p2 = pts[2];
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0[0] * 0.72 + p3[0] * 0.28, p0[1] * 0.72 + p3[1] * 0.28);
    ctx.lineTo(p1[0] * 0.72 + p2[0] * 0.28, p1[1] * 0.72 + p2[1] * 0.28);
    ctx.stroke();
  }
}

function drawDecals(
  ctx: CanvasRenderingContext2D,
  config: CarConfig,
  g: CarGeom,
  accent: string,
  slot: number,
): void {
  ctx.save();
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.clip();
  const { hl, hw } = g;
  switch (config.decal) {
    case 1: {
      // Twin stripes
      ctx.fillStyle = accent;
      ctx.fillRect(-hl - 2, -hw * 0.34 - 1.2, hl * 2 + 4, 2.4);
      ctx.fillRect(-hl - 2, hw * 0.34 - 1.2, hl * 2 + 4, 2.4);
      break;
    }
    case 2: {
      // Offset stripe
      ctx.fillStyle = accent;
      ctx.fillRect(-hl - 2, -hw * 0.58, hl * 2 + 4, hw * 0.34);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(-hl - 2, -hw * 0.58 + hw * 0.34 - 0.5, hl * 2 + 4, 0.6);
      break;
    }
    case 3: {
      // Checkered roof
      const cell = 3.6;
      const x1 = g.roofX1 + 0.6;
      const x2 = g.roofX2 - 0.6;
      const y1 = -g.roofHalf;
      const y2 = g.roofHalf;
      ctx.fillStyle = accent;
      let col = 0;
      for (let x = x1; x < x2; x += cell, col++) {
        let row = 0;
        for (let y = y1; y < y2; y += cell, row++) {
          if ((col + row) % 2 === 0) {
            ctx.fillRect(x, y, Math.min(cell, x2 - x), Math.min(cell, y2 - y));
          }
        }
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(x1 - 0.3, y1 - 0.3, x2 - x1 + 0.6, y2 - y1 + 0.6);
      break;
    }
    case 4: {
      // Number roundel
      const cx = (g.roofX1 + g.roofX2) / 2;
      const cy = 0;
      const r = Math.min(g.roofHalf - 0.5, 5.3);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(14,16,24,0.5)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1.4, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.fillStyle = luminance(accent) > 0.58 ? '#1c1f2a' : '#fff8ea';
      ctx.font = `700 ${r * 1.45}px Bungee, 'Outfit Variable', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(slot + 1), cx, cy + 0.5);
      break;
    }
    case 5: {
      // Side flashes
      ctx.fillStyle = accent;
      for (const sy of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = -2 + i * 5.4;
          const y = sy * hw * 0.66;
          ctx.beginPath();
          ctx.moveTo(x + 1.8, y - 1.15);
          ctx.lineTo(x + 4.4, y - 1.15);
          ctx.lineTo(x + 2.4, y + 1.15);
          ctx.lineTo(x - 0.2, y + 1.15);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }
    case 6: {
      // Bumble bands across the whole body
      ctx.fillStyle = accent;
      for (const bx of [hl - 5.5, 0.5, -hl + 5.2]) {
        ctx.fillRect(bx - 1.5, -hw - 2, 3.0, hw * 2 + 4);
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

function drawBodyDetails(
  ctx: CanvasRenderingContext2D,
  config: CarConfig,
  g: CarGeom,
  paint: string,
  accent: string,
  wheelAngle: number,
): void {
  const { body, hl, hw } = g;
  const dark = shade(paint, -0.24);

  if (g.sideWin) {
    // Dark side glass strips, clipped to the body.
    ctx.save();
    traceBody(ctx, body, hl, hw);
    ctx.clip();
    for (const sy of [-1, 1]) {
      rr(ctx, g.sideWin.x1, sy * g.sideWin.y - g.sideWin.h / 2, g.sideWin.x2 - g.sideWin.x1, g.sideWin.h, 1.2);
      ctx.fillStyle = '#21384f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,14,24,0.6)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
      // glass glint
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      rr(ctx, g.sideWin.x1 + 1.2, sy * g.sideWin.y - g.sideWin.h * 0.28, (g.sideWin.x2 - g.sideWin.x1) * 0.42, 0.7, 0.35);
      ctx.fill();
    }
    ctx.restore();
  }

  if (body === 2) {
    // --- Dune buggy: open cockpit, roll cage, engine deck -------------------
    // Cockpit opening
    rr(ctx, -5.2, -5.5, 8.2, 11, 2.8);
    ctx.fillStyle = '#141923';
    ctx.fill();
    ctx.strokeStyle = '#080a0e';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // seat hints
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, -4.2, -4.0, 2.4, 8.0, 1.2);
    ctx.fill();
    rr(ctx, -0.4, -4.0, 2.2, 8.0, 1.1);
    ctx.fill();
    // Roll cage: two rails + cross brace
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1c1f28';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-6.2, -5.5);
    ctx.lineTo(3.0, -5.0);
    ctx.lineTo(6.6, -4.0);
    ctx.moveTo(-6.2, 5.5);
    ctx.lineTo(3.0, 5.0);
    ctx.lineTo(6.6, 4.0);
    ctx.moveTo(-5.4, -5.4);
    ctx.lineTo(-1.2, 5.4);
    ctx.moveTo(-5.4, 5.4);
    ctx.lineTo(2.9, -5.0);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-5.6, -5.5);
    ctx.lineTo(-1.4, 5.5);
    ctx.moveTo(2.8, -5.1);
    ctx.lineTo(6.5, -4.0);
    ctx.stroke();
    // Engine vents on the rear deck (kept slim so livery roundels stay visible)
    ctx.strokeStyle = 'rgba(12,14,22,0.42)';
    ctx.lineWidth = 0.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(-17.6 + i * 1.4, -3.2 + i * 0.2);
      ctx.lineTo(-17.6 + i * 1.4, 3.2 - i * 0.2);
    }
    ctx.stroke();
    // Exhaust pipes
    ctx.strokeStyle = '#8f96a3';
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15.4, -4.3);
    ctx.lineTo(-19.2, -5.0);
    ctx.moveTo(-15.4, 4.3);
    ctx.lineTo(-19.2, 5.0);
    ctx.stroke();
  } else {
    // Roof panel sheen
    const rx1 = g.roofX1;
    const rx2 = g.roofX2;
    const ry = g.roofHalf;
    const grad = ctx.createLinearGradient(0, -ry, 0, ry);
    grad.addColorStop(0, 'rgba(255,255,255,0.20)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.05)');
    grad.addColorStop(1, 'rgba(0,0,0,0.10)');
    rr(ctx, rx1, -ry, rx2 - rx1, ry * 2, body === 4 ? 3.2 : 3.8);
    ctx.fillStyle = grad;
    ctx.fill();
    // Roof edge lines
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    // Hood crease lines
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 0.55;
    ctx.lineCap = 'round';
    if (body === 1) {
      ctx.beginPath();
      ctx.moveTo(10.6, -2.5);
      ctx.quadraticCurveTo(16.2, -2.1, 19.4, -1.4);
      ctx.moveTo(10.6, 2.5);
      ctx.quadraticCurveTo(16.2, 2.1, 19.4, 1.4);
      ctx.stroke();
    } else if (body === 4) {
      // Van roof ribs
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      for (const dx of [-9.5, -5.6, -1.7, 2.2, 6.1]) {
        ctx.beginPath();
        ctx.moveTo(dx, -ry + 1.4);
        ctx.lineTo(dx, ry - 1.4);
        ctx.stroke();
      }
    } else if (body === 0 || body === 3) {
      ctx.beginPath();
      ctx.moveTo(body === 3 ? 15.4 : 12.9, -2.8);
      ctx.quadraticCurveTo(body === 3 ? 18.5 : 16.2, -2.6, body === 3 ? 19.4 : 18.1, -2.1);
      ctx.moveTo(body === 3 ? 15.4 : 12.9, 2.8);
      ctx.quadraticCurveTo(body === 3 ? 18.5 : 16.2, 2.6, body === 3 ? 19.4 : 18.1, 2.1);
      ctx.stroke();
    }
  }

  // Pickup bed
  if (body === 3) {
    rr(ctx, -18.9, -8.4, 16.6, 16.8, 2.2);
    ctx.fillStyle = shade(paint, -0.25);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = 0.65;
    for (const x of [-16.2, -13.0, -9.8, -6.6, -3.9]) {
      ctx.beginPath();
      ctx.moveTo(x, -7.2);
      ctx.lineTo(x, 7.2);
      ctx.stroke();
    }
    rr(ctx, -19.1, -8.6, 1.5, 17.2, 0.7);
    ctx.fillStyle = dark;
    ctx.fill();
  }

  // Headlights
  for (const sy of [-1, 1]) {
    ctx.save();
    ctx.translate(g.frontLamp.x, sy * g.frontLamp.y);
    ctx.beginPath();
    ctx.ellipse(0, 0, g.frontLamp.rx, g.frontLamp.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = body === 2 ? '#fff3bf' : '#fff6cf';
    ctx.fill();
    ctx.strokeStyle = 'rgba(22,24,34,0.72)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-g.frontLamp.rx * 0.15, -g.frontLamp.ry * 0.25, g.frontLamp.rx * 0.4, g.frontLamp.ry * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Taillights
    ctx.save();
    ctx.translate(g.rearLamp.x, sy * g.rearLamp.y);
    ctx.beginPath();
    ctx.ellipse(0, 0, g.rearLamp.rx, g.rearLamp.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4a3f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,8,8,0.6)';
    ctx.lineWidth = 0.55;
    ctx.stroke();
    ctx.restore();
  }

  // Mirrors
  if (body !== 2) {
    const mx = g.windshield ? (g.windshield[0][0] + g.windshield[1][0]) / 2 - 0.4 : hl - 8;
    for (const sy of [-1, 1]) {
      rr(ctx, mx - 1.4, sy * (hw - 0.2) - 0.85, 2.8, 1.7, 0.75);
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }
  }

  // Tiny front splitter / lip for a bit of toy-car aggression
  if (body === 0 || body === 1 || body === 3) {
    ctx.fillStyle = 'rgba(15,17,24,0.55)';
    rr(ctx, hl - 1.2, -hw * 0.42, 2.0, hw * 0.84, 0.9);
    ctx.fill();
  }
  void accent;
  void wheelAngle;
}

function drawSpoiler(ctx: CanvasRenderingContext2D, config: CarConfig, g: CarGeom, accent: string, paint: string): void {
  const { hl, hw } = g;
  const wingColor = accent;
  const dark = '#1c1f28';
  switch (config.spoiler) {
    case 1: {
      // Ducktail lip
      ctx.save();
      ctx.fillStyle = shade(paint, -0.32);
      ctx.beginPath();
      ctx.moveTo(-hl + 1.2, -hw * 0.72);
      ctx.quadraticCurveTo(-hl - 2.0, -hw * 0.6, -hl - 2.0, -hw * 0.3);
      ctx.lineTo(-hl - 2.0, hw * 0.3);
      ctx.quadraticCurveTo(-hl - 2.0, hw * 0.6, -hl + 1.2, hw * 0.72);
      ctx.lineTo(-hl + 2.4, hw * 0.6);
      ctx.lineTo(-hl + 2.4, -hw * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-hl - 1.6, -hw * 0.5);
      ctx.lineTo(-hl - 1.6, hw * 0.5);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 2:
    case 3: {
      const big = config.spoiler === 3;
      const half = hw * (big ? 1.16 : 1.02);
      const bx = -hl - (big ? 2.8 : 2.0);
      const thick = big ? 4.0 : 3.0;
      // Struts under wing
      ctx.fillStyle = dark;
      for (const sy of [-1, 1]) {
        rr(ctx, bx - 1.2, sy * hw * 0.45 - 1.0, 4.4 + (big ? 1.2 : 0.5), 2.0, 0.8);
        ctx.fill();
      }
      // Wing plane
      rr(ctx, bx - thick / 2, -half, thick, half * 2, thick * 0.45);
      ctx.fillStyle = wingColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,14,22,0.62)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // Highlight strip
      rr(ctx, bx - thick * 0.28, -half + 1.5, thick * 0.34, half * 2 - 3, thick * 0.15);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
      // Endplates
      ctx.fillStyle = dark;
      for (const sy of [-1, 1]) {
        rr(ctx, bx - (big ? 3.4 : 2.6), sy * half - (sy > 0 ? 0 : 2.2), big ? 6.4 : 5.4, 2.2, 0.9);
        ctx.fill();
      }
      if (big) {
        // second wing element
        rr(ctx, bx + 3.4, -half * 0.9, 1.7, half * 1.8, 0.7);
        ctx.fillStyle = shade(wingColor, -0.1);
        ctx.fill();
        ctx.strokeStyle = 'rgba(12,14,22,0.5)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
}

function drawRoofExtras(ctx: CanvasRenderingContext2D, config: CarConfig, g: CarGeom, accent: string, rim: string): void {
  const cx = (g.roofX1 + g.roofX2) / 2;
  const cy = 0;
  switch (config.roof) {
    case 1: {
      // Antenna
      const ax = g.roofX1 + 1.2;
      const ay = -g.roofHalf * 0.45;
      ctx.strokeStyle = '#22252f';
      ctx.lineWidth = 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ax - 4, ay - 1.1, ax - 6.2, ay - 3.0);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(ax - 6.3, ay - 3.0, 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
      // base
      ctx.fillStyle = '#1f222c';
      ctx.beginPath();
      ctx.arc(ax, ay, 1.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 2: {
      // Rally light bar
      const lx = g.windshield ? g.windshield[1][0] + 0.7 : 8;
      const half = g.roofHalf * 0.82;
      ctx.fillStyle = '#1b1e27';
      rr(ctx, lx - 1.3, -half - 1.0, 2.6, half * 2 + 2.0, 1.1);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 0.5;
      ctx.stroke();
      const n = 4;
      for (let i = 0; i < n; i++) {
        const ly = -half + ((i + 0.5) / n) * half * 2;
        ctx.fillStyle = '#fff7d1';
        ctx.beginPath();
        ctx.arc(lx, ly, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(26,28,38,0.85)';
        ctx.lineWidth = 0.55;
        ctx.stroke();
        ctx.fillStyle = 'rgba(120,205,255,0.65)';
        ctx.beginPath();
        ctx.arc(lx - 0.25, ly - 0.3, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 3: {
      // Spare tire (towards the rear of the roof)
      const sx = g.body === 2 ? cx : g.roofX1 + (g.roofX2 - g.roofX1) * 0.26;
      const sy = 0;
      const r = Math.min(g.roofHalf * 0.72, 5.4);
      ctx.save();
      ctx.translate(sx + 1.0, sy + 1.3);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = '#171920';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#07080b';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // tread notches
      ctx.strokeStyle = '#3a3e49';
      ctx.lineWidth = 1.0;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76);
        ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
        ctx.stroke();
      }
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 4: {
      // Roof box
      const len = Math.min(18, g.roofX2 - g.roofX1 - 1.5);
      const wid = g.roofHalf * 1.45;
      const bx = cx - len / 2;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      rr(ctx, bx + 0.8, -wid / 2 + 1.1, len, wid, wid * 0.34);
      ctx.fill();
      rr(ctx, bx, -wid / 2, len, wid, wid * 0.34);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,14,22,0.62)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
      // lid seam
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(bx + len * 0.22, -wid / 2 + 1.2);
      ctx.lineTo(bx + len * 0.22, wid / 2 - 1.2);
      ctx.moveTo(bx + len * 0.78, -wid / 2 + 1.2);
      ctx.lineTo(bx + len * 0.78, wid / 2 - 1.2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      rr(ctx, bx + len * 0.3, -wid * 0.34, len * 0.4, wid * 0.18, 1.2);
      ctx.fill();
      break;
    }
    case 5: {
      // Surfboard strapped to the roof
      const len = 46;
      const wid = 8.2;
      const bx = cx - len * 0.54;
      ctx.save();
      ctx.rotate(0);
      // shadow
      rr(ctx, bx + 0.9, -wid / 2 + 1.2, len, wid, wid / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fill();
      // board
      rr(ctx, bx, -wid / 2, len, wid, wid / 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = 'rgba(12,14,22,0.6)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
      // centre stringer stripe (contrasting)
      const stripe = luminance(accent) > 0.6 ? '#1f2330' : '#fff5df';
      rr(ctx, bx + 4, -0.8, len - 8, 1.6, 0.8);
      ctx.fillStyle = stripe;
      ctx.fill();
      // rigging straps
      ctx.fillStyle = '#20232d';
      for (const sx of [cx - 7, cx + 5]) {
        ctx.fillRect(sx - 0.9, -wid / 2 - 0.5, 1.8, wid + 1.0);
      }
      // tail fin hint
      ctx.fillStyle = stripe;
      ctx.beginPath();
      ctx.moveTo(bx + 3.6, 0);
      ctx.lineTo(bx + 7.6, -1.6);
      ctx.lineTo(bx + 7.6, 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    default:
      break;
  }
  void cy;
}

/**
 * Draw a complete tiny car. The context is assumed to already be translated to
 * the car's centre and rotated to its heading (local +X = forward).
 */
export function drawCar(ctx: CanvasRenderingContext2D, config: CarConfig, opts: DrawCarOptions = {}): void {
  const g = GEOM[clamp(config.body, 0, GEOM.length - 1)];
  const paint = PAINTS[config.paint]?.color ?? '#ff6a2b';
  const accent = ACCENTS[config.accent]?.color ?? '#fff6e4';
  const rim = RIMS[config.rim]?.color ?? '#fff2d8';
  const slot = opts.slot ?? 0;
  const wheelAngle = opts.wheelAngle ?? 0;

  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= clamp(opts.alpha, 0, 1);

  // Ground shadow
  if (opts.shadow !== false) {
    ctx.save();
    ctx.translate(1.4, 2.6);
    traceBody(ctx, g.body, g.hl * 1.03, g.hw * 1.05);
    ctx.fillStyle = 'rgba(8,10,18,0.28)';
    ctx.fill();
    ctx.restore();
  }

  // Wheels (front pair steers)
  const wstyle = clamp(config.wheels, 0, WHEELS.length - 1);
  const buggy = g.body === 2;
  drawWheel(ctx, g.wheelX, -g.wheelY, wheelAngle, g.wheelLen, g.wheelWid, wstyle, rim, buggy);
  drawWheel(ctx, g.wheelX, g.wheelY, wheelAngle, g.wheelLen, g.wheelWid, wstyle, rim, buggy);
  drawWheel(ctx, -g.wheelX, -g.wheelY, 0, g.wheelLen, g.wheelWid, wstyle, rim, buggy);
  drawWheel(ctx, -g.wheelX, g.wheelY, 0, g.wheelLen, g.wheelWid, wstyle, rim, buggy);

  // Suspension arms & chassis rail for the exposed-wheel buggy
  if (buggy) {
    ctx.strokeStyle = '#20232c';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const sy of [-1, 1]) {
      // front arms
      ctx.moveTo(9.0, sy * 5.2);
      ctx.lineTo(g.wheelX, sy * (g.wheelY - 1.6));
      ctx.moveTo(12.8, sy * 4.0);
      ctx.lineTo(g.wheelX, sy * (g.wheelY - 1.6));
      // rear arms
      ctx.moveTo(-10.0, sy * 5.4);
      ctx.lineTo(-g.wheelX, sy * (g.wheelY - 1.6));
      ctx.moveTo(-14.0, sy * 4.2);
      ctx.lineTo(-g.wheelX, sy * (g.wheelY - 1.6));
    }
    ctx.stroke();
  }

  // Body shell
  traceBody(ctx, g.body, g.hl, g.hw);
  const bodyGrad = ctx.createLinearGradient(0, -g.hw, 0, g.hw);
  bodyGrad.addColorStop(0, shade(paint, 0.18));
  bodyGrad.addColorStop(0.28, shade(paint, 0.06));
  bodyGrad.addColorStop(0.62, paint);
  bodyGrad.addColorStop(1, shade(paint, -0.16));
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Subtle nose-to-tail gradient for depth
  const lengthGrad = ctx.createLinearGradient(-g.hl, 0, g.hl, 0);
  lengthGrad.addColorStop(0, 'rgba(0,0,0,0.10)');
  lengthGrad.addColorStop(0.35, 'rgba(255,255,255,0.03)');
  lengthGrad.addColorStop(0.85, 'rgba(255,255,255,0.06)');
  lengthGrad.addColorStop(1, 'rgba(0,0,0,0.06)');
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.fillStyle = lengthGrad;
  ctx.fill();

  // Decals, clipped to the shell
  drawDecals(ctx, config, g, accent, slot);

  // Glass + secondary details
  if (g.rearGlass) drawGlass(ctx, g.rearGlass, true);
  if (g.body === 4) {
    // sliding-door track line for the van
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(-2.0, -g.hw + 0.9);
    ctx.lineTo(-2.0, -g.roofHalf - 0.6);
    ctx.moveTo(-2.0, g.hw - 0.9);
    ctx.lineTo(-2.0, g.roofHalf + 0.6);
    ctx.stroke();
  }
  drawBodyDetails(ctx, config, g, paint, accent, wheelAngle);
  if (g.windshield) drawGlass(ctx, g.windshield, true);

  // Inner bevel highlight around the shell
  ctx.save();
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.30)';
  ctx.lineWidth = 1.3;
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.stroke();
  ctx.restore();

  // Outer outline
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.strokeStyle = 'rgba(12,14,22,0.66)';
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // A soft specular streak along the upper shoulder
  ctx.save();
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-g.hl * 0.55, -g.hw * 0.8);
  ctx.quadraticCurveTo(-g.hl * 0.1, -g.hw * 0.9, g.hl * 0.36, -g.hw * 0.8);
  ctx.stroke();
  ctx.restore();

  // Spoiler and roof accessories sit above the body
  drawSpoiler(ctx, config, g, accent, paint);
  drawRoofExtras(ctx, config, g, accent, rim);

  // Tiny soft fill light from above for a glossy toy feel
  ctx.save();
  traceBody(ctx, g.body, g.hl, g.hw);
  ctx.clip();
  const gloss = ctx.createLinearGradient(-g.hl, -g.hw, g.hl * 0.4, g.hw);
  gloss.addColorStop(0, 'rgba(255,255,255,0.13)');
  gloss.addColorStop(0.35, 'rgba(255,255,255,0.02)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(-g.hl - 8, -g.hw - 8, g.hl * 2 + 16, g.hw * 2 + 16);
  ctx.restore();

  ctx.restore();
}

/** Color-coded racer name (P1..P2) used on the HUD and lobby cards. */
export function configSubtitle(config: CarConfig): string {
  const body = BODIES[config.body]?.name ?? '';
  const decal = DECALS[config.decal]?.name ?? '';
  const sp = SPOILERS[config.spoiler]?.name ?? '';
  return `${PAINTS[config.paint]?.name ?? ''} ${body} · ${decal}${config.spoiler ? ' · ' + sp : ''}`;
}

export { drawWheel, luminance };

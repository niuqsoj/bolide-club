import { clamp } from '../core/math';

export interface PlayerTheme {
  slot: number;
  name: string;
  color: string;
  soft: string;
  deviceHint: string;
}

export const MAX_PLAYERS = 2;
export const MAX_AI = 4;
export const MAX_RACERS = MAX_PLAYERS + MAX_AI;
export const MAX_NAME_LENGTH = 12;
export const DEFAULT_NAMES = ['P1', 'P2'];

export const PLAYERS: PlayerTheme[] = [
  { slot: 0, name: 'P1', color: '#ff5c45', soft: '#ffe1da', deviceHint: 'WASD + SPACE' },
  { slot: 1, name: 'P2', color: '#1fbdea', soft: '#d9f5fd', deviceHint: 'ARROWS + R SHIFT' },
];

export interface CatalogItem {
  id: string;
  name: string;
  blurb?: string;
  color?: string;
}

export interface PaintOption extends CatalogItem {
  color: string;
}

export const PAINTS: PaintOption[] = [
  { id: 'tangerine', name: 'Tangerine', color: '#ff6a2b' },
  { id: 'cherry', name: 'Cherry', color: '#e5383b' },
  { id: 'sunburst', name: 'Sunburst', color: '#ffd23f' },
  { id: 'lime', name: 'Lime', color: '#9bd63b' },
  { id: 'mint', name: 'Mint', color: '#2ed6a6' },
  { id: 'cyan', name: 'Cyan', color: '#22b8e6' },
  { id: 'cobalt', name: 'Cobalt', color: '#2f6fed' },
  { id: 'violet', name: 'Violet', color: '#8659f5' },
  { id: 'bubblegum', name: 'Bubblegum', color: '#ff7eb6' },
  { id: 'cream', name: 'Cream', color: '#fff0cf' },
  { id: 'graphite', name: 'Graphite', color: '#363b49' },
  { id: 'pearl', name: 'Pearl', color: '#eef2f8' },
];

export const ACCENTS: PaintOption[] = [
  { id: 'cream', name: 'Cream', color: '#fff6e4' },
  { id: 'ink', name: 'Ink', color: '#20232e' },
  { id: 'gold', name: 'Gold', color: '#ffd23f' },
  { id: 'racing-red', name: 'Racing Red', color: '#ff4d4d' },
  { id: 'sky', name: 'Sky', color: '#33d6ff' },
  { id: 'acid', name: 'Acid', color: '#b6ff5c' },
  { id: 'hot-pink', name: 'Hot Pink', color: '#ff6fb5' },
  { id: 'navy', name: 'Navy', color: '#24366b' },
  { id: 'copper', name: 'Copper', color: '#d98b4a' },
];

export const RIMS: PaintOption[] = [
  { id: 'cream', name: 'Cream', color: '#fff2d8' },
  { id: 'gold', name: 'Gold', color: '#ffc83d' },
  { id: 'red', name: 'Red', color: '#ff5045' },
  { id: 'cyan', name: 'Cyan', color: '#35d7ff' },
  { id: 'white', name: 'White', color: '#f8fbff' },
  { id: 'black', name: 'Black', color: '#1b1d24' },
  { id: 'lilac', name: 'Lilac', color: '#b58cff' },
];

export interface BodyOption extends CatalogItem {
  blurb: string;
  length: number;
  width: number;
}

export const BODIES: BodyOption[] = [
  { id: 'hatchback', name: 'Hatchback', blurb: 'Plucky, compact, loves a handbrake flick.', length: 39, width: 22 },
  { id: 'coupe', name: 'Coupe', blurb: 'Low, sleek and quick to change direction.', length: 42, width: 21 },
  { id: 'dune-buggy', name: 'Dune Buggy', blurb: 'Exposed wheels, roll cage, zero manners.', length: 38, width: 21 },
  { id: 'pickup', name: 'Pickup', blurb: 'Half workhorse, half hooligan.', length: 42, width: 22 },
  { id: 'tiny-van', name: 'Tiny Van', blurb: 'Boxy, tall and deceptively fast.', length: 41, width: 24 },
];

export const DECALS: CatalogItem[] = [
  { id: 'clean', name: 'Clean', blurb: 'Let the paint do the talking.' },
  { id: 'twin-stripes', name: 'Twin Stripes', blurb: 'Classic street-racer twin bands.' },
  { id: 'offset-stripe', name: 'Offset Stripe', blurb: 'One bold stripe down the driver side.' },
  { id: 'checker-roof', name: 'Checker Roof', blurb: 'A little checkered roof motif.' },
  { id: 'number-roundel', name: 'Number Roundel', blurb: 'Your player number on a roof roundel.' },
  { id: 'side-flashes', name: 'Side Flashes', blurb: 'Racy accent slashes along the flanks.' },
  { id: 'bumble-bands', name: 'Bumble Bands', blurb: 'Bold twin bands over the hood and tail.' },
];

export const SPOILERS: CatalogItem[] = [
  { id: 'none', name: 'None', blurb: 'Smooth and slippery.' },
  { id: 'ducktail', name: 'Ducktail', blurb: 'A subtle lip on the rear deck.' },
  { id: 'rally-wing', name: 'Rally Wing', blurb: 'A proper wing on sturdy struts.' },
  { id: 'big-wing', name: 'Big Wing', blurb: 'Maximum downforce energy.' },
];

export const ROOFS: CatalogItem[] = [
  { id: 'none', name: 'None', blurb: 'Keep it light.' },
  { id: 'antenna', name: 'Antenna', blurb: 'A bendy aerial with a bright tip.' },
  { id: 'rally-lights', name: 'Rally Lights', blurb: 'Four extra lamps for midnight runs.' },
  { id: 'spare-tire', name: 'Spare Tire', blurb: 'A chunky spare strapped on top.' },
  { id: 'roof-box', name: 'Roof Box', blurb: 'For snacks, spares and questionable decisions.' },
  { id: 'surfboard', name: 'Surfboard', blurb: 'A tiny board for tiny waves.' },
];

export const WHEELS: CatalogItem[] = [
  { id: 'street', name: 'Street', blurb: 'Chunky street tires.' },
  { id: 'five-spoke', name: 'Five Spoke', blurb: 'Bright five-spoke rims.' },
  { id: 'turbofan', name: 'Turbofan', blurb: 'Solid aero discs.' },
  { id: 'rally', name: 'Rally', blurb: 'Knobby gravel tires.' },
  { id: 'classic', name: 'Classic', blurb: 'Whitewall throwbacks.' },
];

export interface CarConfig {
  body: number;
  paint: number;
  accent: number;
  decal: number;
  spoiler: number;
  roof: number;
  wheels: number;
  rim: number;
}

export type GarageTab = 'body' | 'paint' | 'accent' | 'decal' | 'spoiler' | 'roof' | 'wheels' | 'rim';

export interface GarageTabDef {
  id: GarageTab;
  label: string;
  field: keyof CarConfig;
  kind: 'body' | 'color' | 'rim' | 'text';
  items: CatalogItem[];
}

export const GARAGE_TABS: GarageTabDef[] = [
  { id: 'body', label: 'Body', field: 'body', kind: 'body', items: BODIES },
  { id: 'paint', label: 'Paint', field: 'paint', kind: 'color', items: PAINTS },
  { id: 'accent', label: 'Accent', field: 'accent', kind: 'color', items: ACCENTS },
  { id: 'decal', label: 'Decals', field: 'decal', kind: 'text', items: DECALS },
  { id: 'spoiler', label: 'Spoiler', field: 'spoiler', kind: 'text', items: SPOILERS },
  { id: 'roof', label: 'Roof', field: 'roof', kind: 'text', items: ROOFS },
  { id: 'wheels', label: 'Wheels', field: 'wheels', kind: 'text', items: WHEELS },
  { id: 'rim', label: 'Rim Color', field: 'rim', kind: 'rim', items: RIMS },
];

export const DEFAULT_CONFIGS: CarConfig[] = [
  { body: 0, paint: 0, accent: 0, decal: 1, spoiler: 1, roof: 0, wheels: 2, rim: 0 },
  { body: 1, paint: 5, accent: 0, decal: 5, spoiler: 2, roof: 0, wheels: 1, rim: 1 },
];

export interface AiDriverDef {
  id: string;
  name: string;
  color: string;
  soft: string;
  config: CarConfig;
}

/** Fixed AI roster: slots 2..5 match the extra racer themes below. */
export const AI_DRIVERS: AiDriverDef[] = [
  {
    id: 'sunny',
    name: 'SUNNY',
    color: '#ffd23f',
    soft: '#fff4c2',
    config: { body: 2, paint: 2, accent: 1, decal: 4, spoiler: 0, roof: 2, wheels: 3, rim: 5 },
  },
  {
    id: 'plum',
    name: 'PLUM',
    color: '#b58cff',
    soft: '#ece2ff',
    config: { body: 3, paint: 7, accent: 2, decal: 2, spoiler: 1, roof: 4, wheels: 0, rim: 1 },
  },
  {
    id: 'mint',
    name: 'MINT',
    color: '#2ed6a6',
    soft: '#d4fff2',
    config: { body: 4, paint: 4, accent: 7, decal: 6, spoiler: 0, roof: 5, wheels: 4, rim: 0 },
  },
  {
    id: 'berry',
    name: 'BERRY',
    color: '#ff7eb6',
    soft: '#ffe1ef',
    config: { body: 0, paint: 8, accent: 1, decal: 3, spoiler: 3, roof: 1, wheels: 1, rim: 4 },
  },
];

/** Human seats first, then AI themes: index = racer slot (0..5). */
export const RACER_THEMES: PlayerTheme[] = [
  ...PLAYERS,
  ...AI_DRIVERS.map((d, i) => ({
    slot: MAX_PLAYERS + i,
    name: d.name,
    color: d.color,
    soft: d.soft,
    deviceHint: '',
  })),
];

export function racerTheme(slot: number): PlayerTheme {
  if (RACER_THEMES[slot]) return RACER_THEMES[slot];
  return RACER_THEMES[((slot % RACER_THEMES.length) + RACER_THEMES.length) % RACER_THEMES.length];
}

/** Trim, collapse whitespace, strip control chars and cap to MAX_NAME_LENGTH code points. */
export function sanitizePlayerName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
  const clipped = Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('').trim();
  return clipped || fallback;
}

export function cloneConfig(c: CarConfig): CarConfig {
  return { ...c };
}

export function sanitizeConfig(raw: unknown, fallback: CarConfig): CarConfig {
  const r = (raw ?? {}) as Partial<CarConfig>;
  const pick = (v: unknown, len: number, fb: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), 0, len - 1) : fb;
  return {
    body: pick(r.body, BODIES.length, fallback.body),
    paint: pick(r.paint, PAINTS.length, fallback.paint),
    accent: pick(r.accent, ACCENTS.length, fallback.accent),
    decal: pick(r.decal, DECALS.length, fallback.decal),
    spoiler: pick(r.spoiler, SPOILERS.length, fallback.spoiler),
    roof: pick(r.roof, ROOFS.length, fallback.roof),
    wheels: pick(r.wheels, WHEELS.length, fallback.wheels),
    rim: pick(r.rim, RIMS.length, fallback.rim),
  };
}

export function randomConfig(rng: () => number, current?: CarConfig): CarConfig {
  const ri = (len: number) => Math.floor(rng() * len);
  return {
    body: ri(BODIES.length),
    paint: ri(PAINTS.length),
    accent: ri(ACCENTS.length),
    decal: ri(DECALS.length),
    spoiler: ri(SPOILERS.length),
    roof: ri(ROOFS.length),
    wheels: ri(WHEELS.length),
    rim: current && rng() < 0.2 ? current.rim : ri(RIMS.length),
  };
}

export function carName(config: CarConfig): string {
  return `${PAINTS[config.paint]?.name ?? 'Mystery'} ${BODIES[config.body]?.name ?? 'Special'}`;
}

export function configValueLabel(config: CarConfig, tab: GarageTabDef): string {
  const item = tab.items[config[tab.field] as number];
  return item?.name ?? '—';
}

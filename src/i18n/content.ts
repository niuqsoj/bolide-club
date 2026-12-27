import { ACCENTS, BODIES, DECALS, PAINTS, RIMS, ROOFS, SPOILERS, WHEELS } from '../content/cars';
import type { CarConfig, CatalogItem, GarageTabDef } from '../content/cars';
import { ordinal } from '../core/math';
import type { ThemeId, TrackDef } from '../sim/track';
import { getLocale, t, type TranslationKey } from './index';

export type CarItemKind = 'body' | 'paint' | 'accent' | 'decal' | 'spoiler' | 'roof' | 'wheels' | 'rim';

export function itemDisplayName(kind: CarItemKind, item: CatalogItem): string {
  return t(`car.${kind}.${item.id}.name` as TranslationKey, undefined, item.name);
}

export function itemDisplayBlurb(kind: CarItemKind, item: CatalogItem): string {
  if (!item.blurb) return '';
  return t(`car.${kind}.${item.id}.blurb` as TranslationKey, undefined, item.blurb);
}

export function tabDisplayLabel(tab: GarageTabDef): string {
  return t(`garage.tab.${tab.id}.label` as TranslationKey, undefined, tab.label);
}

export function tabDisplayIntro(tab: GarageTabDef): string {
  return t(`garage.tab.${tab.id}.intro` as TranslationKey);
}

export function carDisplayName(config: CarConfig): string {
  const paint = PAINTS[config.paint];
  const body = BODIES[config.body];
  const paintName = paint ? itemDisplayName('paint', paint) : t('car.fallbackPaint');
  const bodyName = body ? itemDisplayName('body', body) : t('car.fallbackBody');
  return `${paintName} ${bodyName}`;
}

export function trackDisplayName(track: TrackDef): string {
  return t(`track.${track.id}.name` as TranslationKey, undefined, track.name);
}

export function trackDisplaySubtitle(track: TrackDef): string {
  return t(`track.${track.id}.subtitle` as TranslationKey, undefined, track.subtitle);
}

export function trackDisplayBlurb(track: TrackDef): string {
  return t(`track.${track.id}.blurb` as TranslationKey, undefined, track.blurb);
}

export function themeDisplayLabel(theme: ThemeId, fallback: string): string {
  return t(`theme.${theme}.label` as TranslationKey, undefined, fallback);
}

export function displayOrdinal(n: number): string {
  if (getLocale() === 'fr') return n === 1 ? '1er' : `${n}e`;
  return ordinal(n);
}

/** Every catalog item paired with its display kind; used by tests and lookups. */
export const CAR_CATALOGS: { kind: CarItemKind; items: CatalogItem[] }[] = [
  { kind: 'paint', items: PAINTS },
  { kind: 'accent', items: ACCENTS },
  { kind: 'rim', items: RIMS },
  { kind: 'body', items: BODIES },
  { kind: 'decal', items: DECALS },
  { kind: 'spoiler', items: SPOILERS },
  { kind: 'roof', items: ROOFS },
  { kind: 'wheels', items: WHEELS },
];

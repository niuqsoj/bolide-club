import { afterEach, describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import { BODIES, GARAGE_TABS, PAINTS } from '../src/content/cars';
import {
  CAR_CATALOGS,
  carDisplayName,
  displayOrdinal,
  itemDisplayBlurb,
  itemDisplayName,
  tabDisplayIntro,
  tabDisplayLabel,
  themeDisplayLabel,
  trackDisplayBlurb,
  trackDisplayName,
  trackDisplaySubtitle,
} from '../src/i18n/content';
import { applyStaticTranslations } from '../src/i18n/dom';
import { CATALOGS, detectLocale, LOCALES, normalizeLocale, setLocale, t, type TranslationKey } from '../src/i18n';
import { TRACKS } from '../src/sim/track';

afterEach(() => {
  setLocale('en');
});

describe('translation catalogs', () => {
  it('keeps English and French keys and non-empty values in sync', () => {
    const enKeys = Object.keys(CATALOGS.en).sort();
    const frKeys = Object.keys(CATALOGS.fr).sort();
    expect(frKeys).toEqual(enKeys);
    for (const locale of LOCALES) {
      for (const [key, value] of Object.entries(CATALOGS[locale])) {
        expect(typeof value, `${locale}:${key}`).toBe('string');
        expect(value.trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });

  it('covers every key used by static markup in index.html', () => {
    const keys = new Set<string>();
    for (const m of indexHtml.matchAll(/data-i18n(?:-html|-aria|-title|-content)?="([^"]+)"/g)) {
      keys.add(m[1]);
    }
    expect(keys.size).toBeGreaterThan(30);
    for (const key of keys) {
      expect(CATALOGS.en[key as TranslationKey], `en:${key}`).toBeTruthy();
      expect(CATALOGS.fr[key as TranslationKey], `fr:${key}`).toBeTruthy();
    }
  });

  it('interpolates placeholders and falls back to English for unknown keys', () => {
    setLocale('fr');
    expect(t('lobby.trackLength', { m: 123 })).toBe('123 m par tour');
    expect(t('hud.toastFinished', { player: 'P1', ordinal: '2E' })).toBe('P1 TERMINE 2E !');
    expect(t('lobby.trackLength', { m: 123 })).not.toContain('{m}');
    expect(t('missing.key' as TranslationKey, undefined, 'Fallback')).toBe('Fallback');
    setLocale('en');
    expect(t('lobby.trackLength', { m: 123 })).toBe('123 m lap');
  });

  it('detects and normalises locales', () => {
    expect(normalizeLocale('fr')).toBe('fr');
    expect(normalizeLocale('fr-CA')).toBe('fr');
    expect(normalizeLocale('FR_be')).toBe('fr');
    expect(normalizeLocale('en-GB')).toBe('en');
    expect(normalizeLocale('de-DE')).toBeNull();
    expect(normalizeLocale(undefined)).toBeNull();
    expect(normalizeLocale(42)).toBeNull();

    expect(detectLocale(['fr-FR', 'en-US'])).toBe('fr');
    expect(detectLocale(['en-GB', 'fr-FR'])).toBe('en');
    expect(detectLocale(['de-DE', 'fr-FR'])).toBe('fr');
    expect(detectLocale(['de-DE', 'es-ES'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });
});

describe('localized content', () => {
  it('has names and blurbs for every car catalog item in both locales', () => {
    for (const locale of LOCALES) {
      setLocale(locale);
      for (const { kind, items } of CAR_CATALOGS) {
        expect(items.length).toBeGreaterThan(0);
        for (const item of items) {
          const name = itemDisplayName(kind, item);
          expect(name, `${locale}:${kind}.${item.id}.name`).not.toBe(`car.${kind}.${item.id}.name`);
          expect(name.length).toBeGreaterThan(0);
          if (item.blurb) {
            const blurb = itemDisplayBlurb(kind, item);
            expect(blurb, `${locale}:${kind}.${item.id}.blurb`).not.toBe(`car.${kind}.${item.id}.blurb`);
            expect(blurb.length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('translates garage tabs, car names and a sample of parts', () => {
    setLocale('fr');
    expect(GARAGE_TABS.map(tabDisplayLabel)).toEqual([
      'Carrosserie',
      'Peinture',
      'Accent',
      'Autocollants',
      'Aileron',
      'Toit',
      'Roues',
      'Jantes',
    ]);
    for (const tab of GARAGE_TABS) {
      const intro = tabDisplayIntro(tab);
      expect(intro).not.toBe(`garage.tab.${tab.id}.intro`);
    }
    expect(itemDisplayName('paint', PAINTS[0])).toBe('Mandarine');
    expect(itemDisplayName('body', BODIES[0])).toBe('Compacte');
    expect(carDisplayName({ body: 0, paint: 0, accent: 0, decal: 0, spoiler: 0, roof: 0, wheels: 0, rim: 0 })).toBe(
      'Mandarine Compacte',
    );
    setLocale('en');
    expect(carDisplayName({ body: 0, paint: 0, accent: 0, decal: 0, spoiler: 0, roof: 0, wheels: 0, rim: 0 })).toBe(
      'Tangerine Hatchback',
    );
  });

  it('translates every track, subtitle, blurb and theme label', () => {
    for (const locale of LOCALES) {
      setLocale(locale);
      for (const track of TRACKS) {
        for (const value of [
          trackDisplayName(track.def),
          trackDisplaySubtitle(track.def),
          trackDisplayBlurb(track.def),
          themeDisplayLabel(track.def.theme, 'Theme'),
        ]) {
          expect(value.length).toBeGreaterThan(0);
          expect(value.startsWith('track.')).toBe(false);
          expect(value.startsWith('theme.')).toBe(false);
        }
      }
    }
    setLocale('fr');
    expect(trackDisplayName(TRACKS[0].def)).toBe('Anneau Rookie');
    expect(trackDisplayName(TRACKS[3].def)).toBe('Tapis de minuit');
    expect(trackDisplaySubtitle(TRACKS[0].def)).not.toBe(TRACKS[0].def.subtitle);
    expect(themeDisplayLabel(TRACKS[3].def.theme, 'Midnight')).toBe('Minuit');
  });

  it('formats ordinals per locale', () => {
    expect([1, 2, 3, 4].map(displayOrdinal)).toEqual(['1st', '2nd', '3rd', '4th']);
    setLocale('fr');
    expect([1, 2, 3, 4].map(displayOrdinal)).toEqual(['1er', '2e', '3e', '4e']);
  });
});

describe('static DOM translation', () => {
  it('walks every data-i18n* attribute without throwing on a minimal fake tree', () => {
    type FakeEl = {
      dataset: Record<string, string>;
      textContent: string;
      innerHTML: string;
      title: string;
      attrs: Record<string, string>;
      setAttribute: (k: string, v: string) => void;
    };
    const make = (dataset: Record<string, string>): FakeEl => ({
      dataset,
      textContent: '',
      innerHTML: '',
      title: '',
      attrs: {},
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
    });
    const nodes: Record<string, FakeEl[]> = {
      '[data-i18n]': [make({ i18n: 'title.start' })],
      '[data-i18n-html]': [make({ i18nHtml: 'title.startHintHtml' })],
      '[data-i18n-aria]': [make({ i18nAria: 'tools.muteAria' })],
      '[data-i18n-title]': [make({ i18nTitle: 'tools.muteTitle' })],
      '[data-i18n-content]': [make({ i18nContent: 'meta.description' })],
    };
    const root = {
      querySelectorAll: (selector: string) => nodes[selector] ?? [],
    } as unknown as ParentNode;
    setLocale('fr');
    applyStaticTranslations(root);
    expect(nodes['[data-i18n]'][0].textContent).toBe('DÉMARRER');
    expect(nodes['[data-i18n-html]'][0].innerHTML).toContain('ESPACE');
    expect(nodes['[data-i18n-aria]'][0].attrs['aria-label']).toBe('Couper le son');
    expect(nodes['[data-i18n-title]'][0].title).toBe('Couper le son (M)');
    expect(nodes['[data-i18n-content]'][0].attrs.content).toContain('jeu de course drift');
  });
});

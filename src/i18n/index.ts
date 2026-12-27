import { en, type Catalog, type TranslationKey } from './en';
import { fr } from './fr';

export type { Catalog, TranslationKey };

export type Locale = 'en' | 'fr';
export const LOCALES: readonly Locale[] = ['en', 'fr'];
export const DEFAULT_LOCALE: Locale = 'en';

export const CATALOGS: Record<Locale, Catalog> = { en, fr };

let activeLocale: Locale = DEFAULT_LOCALE;

/** Accepts values like "fr", "fr-FR", "fr_CA" or "en-US"; returns null otherwise. */
export function normalizeLocale(raw: unknown): Locale | null {
  if (typeof raw !== 'string') return null;
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return base === 'en' || base === 'fr' ? base : null;
}

/**
 * Pick the first supported language from a browser-style preference list.
 * Falls back to English when none match.
 */
export function detectLocale(preferred?: readonly string[]): Locale {
  const list =
    preferred ??
    (typeof navigator !== 'undefined'
      ? navigator.languages && navigator.languages.length > 0
        ? navigator.languages
        : [navigator.language]
      : []);
  for (const lang of list) {
    const loc = normalizeLocale(lang);
    if (loc) return loc;
  }
  return DEFAULT_LOCALE;
}

export function getLocale(): Locale {
  return activeLocale;
}

export function setLocale(locale: Locale): void {
  activeLocale = locale;
}

/**
 * Translate a catalog key, interpolating `{name}` placeholders. Falls back to
 * English for a missing active-locale entry, then to the supplied fallback, then
 * to the key itself so tests catch accidental missing entries.
 */
export function t(key: TranslationKey, vars?: Record<string, string | number>, fallback?: string): string {
  const raw = CATALOGS[activeLocale][key] ?? en[key];
  if (raw == null) return fallback ?? String(key);
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

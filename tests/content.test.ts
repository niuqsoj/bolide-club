import { describe, expect, it } from 'vitest';
import {
  ACCENTS,
  AI_DRIVERS,
  BODIES,
  DECALS,
  DEFAULT_NAMES,
  MAX_AI,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_RACERS,
  PAINTS,
  PLAYERS,
  RACER_THEMES,
  RIMS,
  ROOFS,
  SPOILERS,
  WHEELS,
  racerTheme,
  sanitizeConfig,
  sanitizePlayerName,
  type CarConfig,
} from '../src/content/cars';
import { escapeHtml } from '../src/core/math';

describe('player names', () => {
  it('trims, collapses whitespace and falls back when empty', () => {
    expect(sanitizePlayerName('  Alex   Smith  ', 'P1')).toBe('Alex Smith');
    expect(sanitizePlayerName('   ', 'P2')).toBe('P2');
    expect(sanitizePlayerName('', 'P1')).toBe('P1');
    expect(sanitizePlayerName(42, 'P1')).toBe('P1');
    expect(sanitizePlayerName(null, 'P2')).toBe('P2');
  });

  it('strips control characters and caps names to 12 code points', () => {
    expect(sanitizePlayerName('A\u0000B\tC\nD', 'P1')).toBe('ABCD');
    expect(sanitizePlayerName('ABCDEFGHIJKLMNOP', 'P1')).toBe('ABCDEFGHIJKL');
    expect(sanitizePlayerName('Élodie Tremblay', 'P1')).toBe('Élodie Tremb');
    expect(Array.from(sanitizePlayerName('🏎️🏎️🏎️🏎️🏎️🏎️🏎️🏎️', 'P1')).length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
  });

  it('keeps default seat names stable', () => {
    expect(DEFAULT_NAMES).toEqual(['P1', 'P2']);
  });

  it('escapes HTML-sensitive characters', () => {
    expect(escapeHtml(`<b>Alex & "Co" 'x'</b>`)).toBe('&lt;b&gt;Alex &amp; &quot;Co&quot; &#39;x&#39;&lt;/b&gt;');
  });
});

describe('AI roster and themes', () => {
  it('provides four valid, distinct AI drivers with in-range liveries', () => {
    expect(AI_DRIVERS).toHaveLength(MAX_AI);
    expect(new Set(AI_DRIVERS.map((d) => d.id)).size).toBe(MAX_AI);
    expect(new Set(AI_DRIVERS.map((d) => d.name)).size).toBe(MAX_AI);
    const counts = {
      body: BODIES.length,
      paint: PAINTS.length,
      accent: ACCENTS.length,
      decal: DECALS.length,
      spoiler: SPOILERS.length,
      roof: ROOFS.length,
      wheels: WHEELS.length,
      rim: RIMS.length,
    };
    for (const driver of AI_DRIVERS) {
      expect(driver.name.length).toBeGreaterThan(0);
      expect(driver.name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
      expect(driver.color).toMatch(/^#[0-9a-f]{6}$/i);
      for (const [field, len] of Object.entries(counts)) {
        const value = driver.config[field as keyof CarConfig];
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(len);
      }
      expect(sanitizeConfig(driver.config, driver.config)).toEqual(driver.config);
    }
  });

  it('gives every racer slot a distinct theme across humans and AI', () => {
    expect(RACER_THEMES).toHaveLength(MAX_RACERS);
    expect(PLAYERS).toHaveLength(MAX_PLAYERS);
    const colors = RACER_THEMES.map((t) => t.color.toLowerCase());
    expect(new Set(colors).size).toBe(MAX_RACERS);
    expect(racerTheme(0).name).toBe('P1');
    expect(racerTheme(1).name).toBe('P2');
    expect(racerTheme(MAX_PLAYERS).name).toBe(AI_DRIVERS[0].name);
    expect(racerTheme(MAX_RACERS).color).toBe(RACER_THEMES[0].color);
  });
});

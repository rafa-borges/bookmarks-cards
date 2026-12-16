import { describe, expect, it } from 'vitest';
import { getSpaceThemeKey, sanitizeSpaceThemes } from './themes.ts';

describe('space theme helpers', () => {
  it('normalizes space names by trimming and lowercasing', () => {
    expect(getSpaceThemeKey('Work')).toBe('work');
    expect(getSpaceThemeKey('  Daily Work  ')).toBe('daily work');
    expect(getSpaceThemeKey('   ')).toBe('');
  });

  it('sanitizes valid space theme maps and drops invalid keys or theme ids', () => {
    const raw = JSON.parse(
      '{"Work":"nord","  Archive  ":"paper","":"orchid","   ":"sunset","bad":"unknown","__proto__":"orchid","constructor":"glovo","prototype":"paper","num":123}',
    );

    expect(sanitizeSpaceThemes(raw)).toEqual({
      work: 'nord',
      archive: 'paper',
    });
  });

  it('returns an empty object for non-object or array inputs', () => {
    expect(sanitizeSpaceThemes(null)).toBeTypeOf('object');
    expect(sanitizeSpaceThemes(null)).toEqual({});
    expect(sanitizeSpaceThemes(undefined)).toEqual({});
    expect(sanitizeSpaceThemes('nord')).toEqual({});
    expect(sanitizeSpaceThemes(42)).toEqual({});
    expect(sanitizeSpaceThemes(['nord'])).toEqual({});
  });
});

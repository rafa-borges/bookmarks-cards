// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EXTENSION_SETTINGS,
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
  sanitizeExtensionSettings,
} from './extension-settings.ts';

describe('sanitizeExtensionSettings', () => {
  it('returns default settings for null, undefined, primitives, and arrays', () => {
    for (const invalid of [null, undefined, 'invalid', 42, true, []]) {
      expect(sanitizeExtensionSettings(invalid)).toEqual(DEFAULT_EXTENSION_SETTINGS);
    }
  });

  it('fills in defaults for missing or partial payloads', () => {
    expect(sanitizeExtensionSettings({})).toEqual(DEFAULT_EXTENSION_SETTINGS);

    expect(
      sanitizeExtensionSettings({
        recentlyClosed: { enabled: false },
      }),
    ).toEqual({
      recentlyClosed: { enabled: false, limit: 5 },
      trendingContent: { enabled: false, limit: 10 },
      searchPosition: 'right',
    });

    expect(
      sanitizeExtensionSettings({
        trendingContent: { limit: 15 },
        searchPosition: 'left',
      }),
    ).toEqual({
      recentlyClosed: { enabled: true, limit: 5 },
      trendingContent: { enabled: false, limit: 15 },
      searchPosition: 'left',
    });
  });

  it('clamps integer limits to [MIN_DYNAMIC_CARD_ITEMS, MAX_DYNAMIC_CARD_ITEMS] and rounds floats', () => {
    expect(
      sanitizeExtensionSettings({
        recentlyClosed: { enabled: true, limit: 0 },
        trendingContent: { enabled: true, limit: 100 },
      }),
    ).toEqual({
      recentlyClosed: { enabled: true, limit: MIN_DYNAMIC_CARD_ITEMS },
      trendingContent: { enabled: true, limit: MAX_DYNAMIC_CARD_ITEMS },
      searchPosition: 'right',
    });

    expect(
      sanitizeExtensionSettings({
        recentlyClosed: { enabled: true, limit: -12 },
        trendingContent: { enabled: true, limit: 7.6 },
      }),
    ).toEqual({
      recentlyClosed: { enabled: true, limit: MIN_DYNAMIC_CARD_ITEMS },
      trendingContent: { enabled: true, limit: 8 },
      searchPosition: 'right',
    });
  });

  it('falls back to defaults for NaN, Infinity, and wrong field types', () => {
    expect(
      sanitizeExtensionSettings({
        recentlyClosed: { enabled: 'yes', limit: Number.NaN },
        trendingContent: { enabled: 1, limit: Number.POSITIVE_INFINITY },
        searchPosition: 'center',
      }),
    ).toEqual(DEFAULT_EXTENSION_SETTINGS);

    expect(
      sanitizeExtensionSettings({
        recentlyClosed: { enabled: null, limit: Number.NEGATIVE_INFINITY },
        trendingContent: 'corrupt',
        searchPosition: 123,
      }),
    ).toEqual(DEFAULT_EXTENSION_SETTINGS);

    expect(
      sanitizeExtensionSettings({
        recentlyClosed: [],
        trendingContent: { enabled: true, limit: '12' },
        searchPosition: 'left',
      }),
    ).toEqual({
      recentlyClosed: DEFAULT_EXTENSION_SETTINGS.recentlyClosed,
      trendingContent: { enabled: true, limit: 10 },
      searchPosition: 'left',
    });
  });

  it('returns fresh objects without mutating DEFAULT_EXTENSION_SETTINGS or input', () => {
    const input = {
      recentlyClosed: { enabled: false, limit: 8 },
      trendingContent: { enabled: true, limit: 12 },
      searchPosition: 'left' as const,
    };
    const result = sanitizeExtensionSettings(input);

    expect(result).toEqual(input);
    expect(result).not.toBe(input);
    expect(result.recentlyClosed).not.toBe(input.recentlyClosed);
    expect(result.trendingContent).not.toBe(input.trendingContent);

    const defaultsResult = sanitizeExtensionSettings(undefined);
    expect(defaultsResult).not.toBe(DEFAULT_EXTENSION_SETTINGS);
    expect(defaultsResult.recentlyClosed).not.toBe(DEFAULT_EXTENSION_SETTINGS.recentlyClosed);
    expect(defaultsResult.trendingContent).not.toBe(DEFAULT_EXTENSION_SETTINGS.trendingContent);
  });
});

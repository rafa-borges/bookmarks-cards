import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_EXTENSION_SETTINGS,
  EXTENSION_SETTINGS_STORAGE_KEY,
} from '../helpers/extension-settings.ts';
import type { StorageAreaName, StorageChangeMap } from '../platform/types.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { useExtensionSettings } from './useExtensionSettings.ts';

describe('useExtensionSettings', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults cleanly and persists updates to fast cache and sync storage', () => {
    const { platform } = createTestPlatform();
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result } = renderHook(() => useExtensionSettings(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.settings).toEqual(DEFAULT_EXTENSION_SETTINGS);

    act(() => {
      result.current.updateRecentlyClosed({ enabled: false, limit: 12 });
    });

    const expectedAfterFirst = {
      recentlyClosed: { enabled: false, limit: 12 },
      trendingContent: { enabled: false, limit: 10 },
      searchPosition: 'right',
    };
    expect(result.current.settings).toEqual(expectedAfterFirst);
    expect(
      JSON.parse(platform.storage.readFastCache(EXTENSION_SETTINGS_STORAGE_KEY) ?? '{}'),
    ).toEqual(expectedAfterFirst);
    expect(setSpy).toHaveBeenLastCalledWith('sync', {
      [EXTENSION_SETTINGS_STORAGE_KEY]: expectedAfterFirst,
    });

    act(() => {
      result.current.updateTrendingContent({ enabled: true, limit: 99 });
    });

    const expectedAfterSecond = {
      recentlyClosed: { enabled: false, limit: 12 },
      trendingContent: { enabled: true, limit: 25 },
      searchPosition: 'right',
    };
    expect(result.current.settings).toEqual(expectedAfterSecond);
    expect(setSpy).toHaveBeenLastCalledWith('sync', {
      [EXTENSION_SETTINGS_STORAGE_KEY]: expectedAfterSecond,
    });

    act(() => {
      result.current.updateSearchPosition('left');
    });

    const expectedAfterThird = {
      recentlyClosed: { enabled: false, limit: 12 },
      trendingContent: { enabled: true, limit: 25 },
      searchPosition: 'left',
    };
    expect(result.current.settings).toEqual(expectedAfterThird);
    expect(setSpy).toHaveBeenLastCalledWith('sync', {
      [EXTENSION_SETTINGS_STORAGE_KEY]: expectedAfterThird,
    });
  });

  it('merges sequential updates within the same render tick without losing state', () => {
    const { platform } = createTestPlatform();

    const { result } = renderHook(() => useExtensionSettings(), {
      wrapper: createPlatformWrapper(platform),
    });

    act(() => {
      result.current.updateRecentlyClosed({ limit: 8 });
      result.current.updateTrendingContent({ enabled: true });
      result.current.updateSearchPosition('left');
    });

    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: true, limit: 8 },
      trendingContent: { enabled: true, limit: 10 },
      searchPosition: 'left',
    });
  });

  it('synchronously hydrates initial state from fast cache and sanitizes invalid values', () => {
    const { platform } = createTestPlatform();
    platform.storage.writeFastCache(
      EXTENSION_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        recentlyClosed: { enabled: false, limit: 0 },
        trendingContent: { enabled: true, limit: 15 },
      }),
    );

    const { result } = renderHook(() => useExtensionSettings(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: false, limit: 1 },
      trendingContent: { enabled: true, limit: 15 },
      searchPosition: 'right',
    });
  });

  it('hydrates from sync storage and reacts to cross-tab sync and fast-cache changes', async () => {
    let storageListener: ((changes: StorageChangeMap, area: StorageAreaName) => void) | undefined;
    let fastCacheListener: ((key: string, newValue: string | null) => void) | undefined;

    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn().mockResolvedValue({
          [EXTENSION_SETTINGS_STORAGE_KEY]: {
            recentlyClosed: { enabled: false, limit: 7 },
            trendingContent: { enabled: true, limit: 14 },
          },
        }),
        subscribe: vi.fn((fn: (changes: StorageChangeMap, area: StorageAreaName) => void) => {
          storageListener = fn;
          return () => {};
        }),
        subscribeFastCache: vi.fn((fn: (key: string, newValue: string | null) => void) => {
          fastCacheListener = fn;
          return () => {};
        }),
      },
    };

    const { result } = renderHook(() => useExtensionSettings(), {
      wrapper: createPlatformWrapper(platform),
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: false, limit: 7 },
      trendingContent: { enabled: true, limit: 14 },
      searchPosition: 'right',
    });

    // Ignores changes from non-sync areas
    act(() => {
      storageListener?.(
        {
          [EXTENSION_SETTINGS_STORAGE_KEY]: {
            newValue: { recentlyClosed: { enabled: true, limit: 2 } },
          },
        },
        'local',
      );
    });
    expect(result.current.settings.recentlyClosed).toEqual({ enabled: false, limit: 7 });

    // Applies changes from sync area
    act(() => {
      storageListener?.(
        {
          [EXTENSION_SETTINGS_STORAGE_KEY]: {
            newValue: {
              recentlyClosed: { enabled: true, limit: 3 },
              trendingContent: { enabled: false, limit: 20 },
            },
          },
        },
        'sync',
      );
    });
    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: true, limit: 3 },
      trendingContent: { enabled: false, limit: 20 },
      searchPosition: 'right',
    });

    // Applies fast-cache cross-tab event updates
    act(() => {
      fastCacheListener?.(
        EXTENSION_SETTINGS_STORAGE_KEY,
        JSON.stringify({
          recentlyClosed: { enabled: false, limit: 9 },
          trendingContent: { enabled: true, limit: 6 },
          searchPosition: 'left',
        }),
      );
    });
    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: false, limit: 9 },
      trendingContent: { enabled: true, limit: 6 },
      searchPosition: 'left',
    });
  });

  it('recovers gracefully from corrupt fast cache values', () => {
    const { platform } = createTestPlatform();
    platform.storage.writeFastCache(EXTENSION_SETTINGS_STORAGE_KEY, '{not-json');

    const { result } = renderHook(() => useExtensionSettings(), {
      wrapper: createPlatformWrapper(platform),
    });
    expect(result.current.settings).toEqual(DEFAULT_EXTENSION_SETTINGS);
  });
});

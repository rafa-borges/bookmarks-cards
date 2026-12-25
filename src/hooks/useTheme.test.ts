import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageAreaName, StorageChangeMap } from '../platform/types.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { DEFAULT_THEME_ID, SPACE_THEMES_STORAGE_KEY, THEME_STORAGE_KEY } from '../themes/themes.ts';
import { type ActiveThemeSpace, useTheme } from './useTheme.ts';

const MAIN_SPACE: ActiveThemeSpace = { id: 'main', name: 'Main', isMain: true };
const WORK_SPACE: ActiveThemeSpace = { id: 's-work', name: 'Work', isMain: false };
const ARCHIVE_SPACE: ActiveThemeSpace = { id: 's-archive', name: 'Archive', isMain: false };

describe('useTheme', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to glovo and persists updates to fast cache and sync storage', () => {
    const { platform } = createTestPlatform();
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result } = renderHook(() => useTheme(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.theme).toBe(DEFAULT_THEME_ID);
    expect(result.current.defaultTheme).toBe(DEFAULT_THEME_ID);
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('glovo');

    act(() => {
      result.current.setTheme('red-light');
    });

    expect(result.current.theme).toBe('red-light');
    expect(result.current.defaultTheme).toBe('red-light');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('red-light');
    expect(platform.storage.readFastCache(THEME_STORAGE_KEY)).toBe('red-light');
    expect(setSpy).toHaveBeenCalledWith('sync', { [THEME_STORAGE_KEY]: 'red-light' });
  });

  it('hydrates from sync storage and reacts to cross-tab storage changes', async () => {
    let storageListener: ((changes: StorageChangeMap, area: StorageAreaName) => void) | undefined;

    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn().mockResolvedValue({ [THEME_STORAGE_KEY]: 'nord' }),
        subscribe: vi.fn((fn: (changes: StorageChangeMap, area: StorageAreaName) => void) => {
          storageListener = fn;
          return () => {};
        }),
      },
    };

    const { result } = renderHook(() => useTheme(), {
      wrapper: createPlatformWrapper(platform),
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.theme).toBe('nord');
    expect(document.documentElement.dataset.theme).toBe('nord');

    act(() => {
      storageListener?.({ [THEME_STORAGE_KEY]: { newValue: 'orchid' } }, 'sync');
    });

    expect(result.current.theme).toBe('orchid');
    expect(document.documentElement.dataset.theme).toBe('orchid');
  });

  it('falls back to glovo when fast cache has an unknown theme or corrupt space themes JSON', () => {
    const { platform } = createTestPlatform();
    platform.storage.writeFastCache(THEME_STORAGE_KEY, 'unknown-theme');
    platform.storage.writeFastCache(SPACE_THEMES_STORAGE_KEY, '{not-valid-json');

    const { result } = renderHook(() => useTheme(WORK_SPACE), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.theme).toBe('glovo');
    expect(result.current.defaultTheme).toBe('glovo');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('glovo');
  });

  it('supports per-space overrides, inheritance from Main, and live switching', () => {
    const { platform } = createTestPlatform();
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result, rerender } = renderHook(
      ({ activeSpace }: { activeSpace: ActiveThemeSpace }) => useTheme(activeSpace),
      {
        initialProps: { activeSpace: MAIN_SPACE },
        wrapper: createPlatformWrapper(platform),
      },
    );

    act(() => {
      result.current.setTheme('sunset');
    });
    expect(result.current.theme).toBe('sunset');
    expect(document.documentElement.dataset.theme).toBe('sunset');

    rerender({ activeSpace: WORK_SPACE });
    expect(result.current.theme).toBe('sunset');
    expect(result.current.defaultTheme).toBe('sunset');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('sunset');

    act(() => {
      result.current.setTheme('nord');
    });
    expect(result.current.theme).toBe('nord');
    expect(result.current.defaultTheme).toBe('sunset');
    expect(result.current.isSpaceOverride).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('nord');
    expect(platform.storage.readFastCache(THEME_STORAGE_KEY)).toBe('sunset');
    expect(JSON.parse(platform.storage.readFastCache(SPACE_THEMES_STORAGE_KEY) ?? '{}')).toEqual({
      work: 'nord',
    });
    expect(setSpy).toHaveBeenLastCalledWith('sync', {
      [SPACE_THEMES_STORAGE_KEY]: { work: 'nord' },
    });

    rerender({ activeSpace: ARCHIVE_SPACE });
    expect(result.current.theme).toBe('sunset');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('sunset');

    rerender({ activeSpace: MAIN_SPACE });
    act(() => {
      result.current.setTheme('orchid');
    });
    expect(result.current.theme).toBe('orchid');

    rerender({ activeSpace: ARCHIVE_SPACE });
    expect(result.current.theme).toBe('orchid');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('orchid');

    rerender({ activeSpace: WORK_SPACE });
    expect(result.current.theme).toBe('nord');
    expect(result.current.isSpaceOverride).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('nord');
  });

  it('hydrates space overrides from sync storage and syncs cross-tab changes', async () => {
    let storageListener: ((changes: StorageChangeMap, area: StorageAreaName) => void) | undefined;
    let fastCacheListener: ((key: string, newValue: string | null) => void) | undefined;

    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn().mockResolvedValue({
          [THEME_STORAGE_KEY]: 'graphite',
          [SPACE_THEMES_STORAGE_KEY]: { '  Work  ': 'paper', '': 'nord', bad: 'invalid' },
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

    const { result } = renderHook(() => useTheme(WORK_SPACE), {
      wrapper: createPlatformWrapper(platform),
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.defaultTheme).toBe('graphite');
    expect(result.current.theme).toBe('paper');
    expect(result.current.isSpaceOverride).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('paper');

    act(() => {
      storageListener?.(
        { [SPACE_THEMES_STORAGE_KEY]: { newValue: { work: 'blue-dark' } } },
        'sync',
      );
    });
    expect(result.current.theme).toBe('blue-dark');
    expect(document.documentElement.dataset.theme).toBe('blue-dark');

    act(() => {
      storageListener?.({ [SPACE_THEMES_STORAGE_KEY]: { newValue: { work: 'orchid' } } }, 'local');
      storageListener?.({ [SPACE_THEMES_STORAGE_KEY]: { newValue: 'corrupt' } }, 'sync');
    });
    expect(result.current.theme).toBe('blue-dark');

    act(() => {
      storageListener?.({ [SPACE_THEMES_STORAGE_KEY]: { newValue: undefined } }, 'sync');
    });
    expect(result.current.theme).toBe('graphite');
    expect(result.current.isSpaceOverride).toBe(false);

    act(() => {
      fastCacheListener?.(SPACE_THEMES_STORAGE_KEY, JSON.stringify({ work: 'nord' }));
    });
    expect(result.current.theme).toBe('nord');
    expect(result.current.isSpaceOverride).toBe(true);

    act(() => {
      fastCacheListener?.(SPACE_THEMES_STORAGE_KEY, '{corrupt');
    });
    expect(result.current.theme).toBe('nord');

    act(() => {
      fastCacheListener?.(SPACE_THEMES_STORAGE_KEY, null);
    });
    expect(result.current.theme).toBe('graphite');
    expect(result.current.isSpaceOverride).toBe(false);
  });

  it('ignores stale initial sync hydration after a local theme update', async () => {
    let resolveGet!: (result: Record<string, unknown>) => void;
    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn(
          () =>
            new Promise<Record<string, unknown>>((resolve) => {
              resolveGet = resolve;
            }),
        ),
      },
    };

    const { result } = renderHook(() => useTheme(WORK_SPACE), {
      wrapper: createPlatformWrapper(platform),
    });

    act(() => {
      result.current.setTheme('sunset');
    });
    expect(result.current.theme).toBe('sunset');

    await act(async () => {
      resolveGet({
        [THEME_STORAGE_KEY]: 'graphite',
        [SPACE_THEMES_STORAGE_KEY]: { work: 'paper' },
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    // Work space override stays 'sunset', while un-mutated defaultTheme still hydrates to 'graphite'
    expect(result.current.theme).toBe('sunset');
    expect(result.current.defaultTheme).toBe('graphite');
  });
});

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import { DEFAULT_THEME_ID, SPACE_THEMES_STORAGE_KEY, THEME_STORAGE_KEY } from '../themes/themes.ts';
import { type ActiveThemeSpace, useTheme } from './useTheme.ts';

const MAIN_SPACE: ActiveThemeSpace = { id: 'main', name: 'Main', isMain: true };
const WORK_SPACE: ActiveThemeSpace = { id: 's-work', name: 'Work', isMain: false };
const ARCHIVE_SPACE: ActiveThemeSpace = { id: 's-archive', name: 'Archive', isMain: false };

describe('useTheme', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to glovo and persists updates to localStorage and chrome.storage.sync', () => {
    const syncSet = vi.fn().mockResolvedValue(undefined);
    const syncGet = vi.fn().mockResolvedValue({});
    const addListener = vi.fn();
    const removeListener = vi.fn();

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: { get: syncGet, set: syncSet },
        onChanged: { addListener, removeListener },
      },
    } as unknown as typeof chrome);

    const { result, unmount } = renderHook(() => useTheme());

    expect(result.current.theme).toBe(DEFAULT_THEME_ID);
    expect(result.current.defaultTheme).toBe(DEFAULT_THEME_ID);
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('glovo');

    act(() => {
      result.current.setTheme('blue-light');
    });

    expect(result.current.theme).toBe('blue-light');
    expect(result.current.defaultTheme).toBe('blue-light');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('blue-light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('blue-light');
    expect(syncSet).toHaveBeenCalledWith({ [THEME_STORAGE_KEY]: 'blue-light' });

    unmount();
    expect(removeListener).toHaveBeenCalledOnce();
  });

  it('hydrates from chrome.storage.sync and reacts to cross-tab storage changes', async () => {
    let storageListener:
      | ((changes: Record<string, chrome.storage.StorageChange>, area: string) => void)
      | undefined;

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: {
          get: vi.fn().mockResolvedValue({ [THEME_STORAGE_KEY]: 'nord' }),
          set: vi.fn().mockResolvedValue(undefined),
        },
        onChanged: {
          addListener: vi.fn((fn) => {
            storageListener = fn;
          }),
          removeListener: vi.fn(),
        },
      },
    } as unknown as typeof chrome);

    const { result } = renderHook(() => useTheme());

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

  it('falls back to glovo when localStorage has an unknown theme or corrupt space themes JSON', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'unknown-theme');
    window.localStorage.setItem(SPACE_THEMES_STORAGE_KEY, '{not-valid-json');
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useTheme(WORK_SPACE));

    expect(result.current.theme).toBe('glovo');
    expect(result.current.defaultTheme).toBe('glovo');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('glovo');
  });

  it('supports per-space overrides, inheritance from Main, live switching, and resetting to default', () => {
    const syncSet = vi.fn().mockResolvedValue(undefined);
    const syncGet = vi.fn().mockResolvedValue({});

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: { get: syncGet, set: syncSet },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    } as unknown as typeof chrome);

    const { result, rerender } = renderHook(
      ({ activeSpace }: { activeSpace: ActiveThemeSpace }) => useTheme(activeSpace),
      { initialProps: { activeSpace: MAIN_SPACE } },
    );

    // Main sets global default theme to sunset
    act(() => {
      result.current.setTheme('sunset');
    });
    expect(result.current.theme).toBe('sunset');
    expect(document.documentElement.dataset.theme).toBe('sunset');

    // Switching to Work inherits Main's sunset theme
    rerender({ activeSpace: WORK_SPACE });
    expect(result.current.theme).toBe('sunset');
    expect(result.current.defaultTheme).toBe('sunset');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('sunset');

    // Setting Nord on Work saves an override only for Work (not Main)
    act(() => {
      result.current.setTheme('nord');
    });
    expect(result.current.theme).toBe('nord');
    expect(result.current.defaultTheme).toBe('sunset');
    expect(result.current.isSpaceOverride).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('nord');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('sunset');
    expect(JSON.parse(window.localStorage.getItem(SPACE_THEMES_STORAGE_KEY) ?? '{}')).toEqual({
      work: 'nord',
    });
    expect(syncSet).toHaveBeenLastCalledWith({
      [SPACE_THEMES_STORAGE_KEY]: { work: 'nord' },
    });

    // Archive still inherits Main's sunset theme
    rerender({ activeSpace: ARCHIVE_SPACE });
    expect(result.current.theme).toBe('sunset');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('sunset');

    // Updating Main to orchid updates Main and Archive, but leaves Work overridden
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

    // Resetting Work removes only Work's override and reverts to Main's orchid
    act(() => {
      result.current.resetSpaceTheme();
    });
    expect(result.current.theme).toBe('orchid');
    expect(result.current.isSpaceOverride).toBe(false);
    expect(document.documentElement.dataset.theme).toBe('orchid');
    expect(JSON.parse(window.localStorage.getItem(SPACE_THEMES_STORAGE_KEY) ?? '{}')).toEqual({});
    expect(syncSet).toHaveBeenLastCalledWith({
      [SPACE_THEMES_STORAGE_KEY]: {},
    });
  });

  it('hydrates space overrides from chrome.storage.sync and syncs cross-tab changes', async () => {
    let storageListener:
      | ((changes: Record<string, chrome.storage.StorageChange>, area: string) => void)
      | undefined;

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: {
          get: vi.fn().mockResolvedValue({
            [THEME_STORAGE_KEY]: 'graphite',
            [SPACE_THEMES_STORAGE_KEY]: { '  Work  ': 'paper', '': 'nord', bad: 'invalid' },
          }),
          set: vi.fn().mockResolvedValue(undefined),
        },
        onChanged: {
          addListener: vi.fn((fn) => {
            storageListener = fn;
          }),
          removeListener: vi.fn(),
        },
      },
    } as unknown as typeof chrome);

    const { result } = renderHook(() => useTheme(WORK_SPACE));

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.defaultTheme).toBe('graphite');
    expect(result.current.theme).toBe('paper');
    expect(result.current.isSpaceOverride).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('paper');

    // Cross-tab chrome.storage.onChanged updates space override
    act(() => {
      storageListener?.(
        { [SPACE_THEMES_STORAGE_KEY]: { newValue: { work: 'blue-dark' } } },
        'sync',
      );
    });
    expect(result.current.theme).toBe('blue-dark');
    expect(document.documentElement.dataset.theme).toBe('blue-dark');

    // Ignoring non-sync area and corrupt values
    act(() => {
      storageListener?.({ [SPACE_THEMES_STORAGE_KEY]: { newValue: { work: 'orchid' } } }, 'local');
      storageListener?.({ [SPACE_THEMES_STORAGE_KEY]: { newValue: 'corrupt' } }, 'sync');
    });
    expect(result.current.theme).toBe('blue-dark');

    // Removing the sync key clears overrides back to default
    act(() => {
      storageListener?.({ [SPACE_THEMES_STORAGE_KEY]: { newValue: undefined } }, 'sync');
    });
    expect(result.current.theme).toBe('graphite');
    expect(result.current.isSpaceOverride).toBe(false);

    // Cross-tab window storage event updates space override and ignores corrupt JSON
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: SPACE_THEMES_STORAGE_KEY,
          newValue: JSON.stringify({ work: 'nord' }),
        }),
      );
    });
    expect(result.current.theme).toBe('nord');
    expect(result.current.isSpaceOverride).toBe(true);

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: SPACE_THEMES_STORAGE_KEY,
          newValue: '{corrupt',
        }),
      );
    });
    expect(result.current.theme).toBe('nord');

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: SPACE_THEMES_STORAGE_KEY,
          newValue: null,
        }),
      );
    });
    expect(result.current.theme).toBe('graphite');
    expect(result.current.isSpaceOverride).toBe(false);
  });
});

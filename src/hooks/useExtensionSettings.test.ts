import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import {
  DEFAULT_EXTENSION_SETTINGS,
  EXTENSION_SETTINGS_STORAGE_KEY,
} from '../helpers/extension-settings.ts';
import { useExtensionSettings } from './useExtensionSettings.ts';

describe('useExtensionSettings', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults cleanly and persists updates to localStorage and chrome.storage.sync', () => {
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

    const { result, unmount } = renderHook(() => useExtensionSettings());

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
    expect(JSON.parse(window.localStorage.getItem(EXTENSION_SETTINGS_STORAGE_KEY) ?? '{}')).toEqual(
      expectedAfterFirst,
    );
    expect(syncSet).toHaveBeenLastCalledWith({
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
    expect(JSON.parse(window.localStorage.getItem(EXTENSION_SETTINGS_STORAGE_KEY) ?? '{}')).toEqual(
      expectedAfterSecond,
    );
    expect(syncSet).toHaveBeenLastCalledWith({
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
    expect(syncSet).toHaveBeenLastCalledWith({
      [EXTENSION_SETTINGS_STORAGE_KEY]: expectedAfterThird,
    });

    unmount();
    expect(removeListener).toHaveBeenCalledOnce();
  });

  it('merges sequential updates within the same render tick without losing state', () => {
    const syncSet = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: { get: vi.fn().mockResolvedValue({}), set: syncSet },
        onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
      },
    } as unknown as typeof chrome);

    const { result } = renderHook(() => useExtensionSettings());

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

  it('synchronously hydrates initial state from localStorage and sanitizes invalid values', () => {
    window.localStorage.setItem(
      EXTENSION_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        recentlyClosed: { enabled: false, limit: 0 },
        trendingContent: { enabled: true, limit: 15 },
      }),
    );
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useExtensionSettings());

    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: false, limit: 1 },
      trendingContent: { enabled: true, limit: 15 },
      searchPosition: 'right',
    });
  });

  it('hydrates from chrome.storage.sync and reacts to cross-tab sync and window storage changes', async () => {
    let storageListener:
      | ((changes: Record<string, chrome.storage.StorageChange>, area: string) => void)
      | undefined;

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: {
          get: vi.fn().mockResolvedValue({
            [EXTENSION_SETTINGS_STORAGE_KEY]: {
              recentlyClosed: { enabled: false, limit: 7 },
              trendingContent: { enabled: true, limit: 14 },
            },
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

    const { result } = renderHook(() => useExtensionSettings());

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

    // Applies window storage event updates
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EXTENSION_SETTINGS_STORAGE_KEY,
          newValue: JSON.stringify({
            recentlyClosed: { enabled: false, limit: 9 },
            trendingContent: { enabled: true, limit: 6 },
            searchPosition: 'left',
          }),
        }),
      );
    });
    expect(result.current.settings).toEqual({
      recentlyClosed: { enabled: false, limit: 9 },
      trendingContent: { enabled: true, limit: 6 },
      searchPosition: 'left',
    });
  });

  it('recovers gracefully from corrupt localStorage and restricted storage errors', () => {
    window.localStorage.setItem(EXTENSION_SETTINGS_STORAGE_KEY, '{not-json');
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result: corruptResult } = renderHook(() => useExtensionSettings());
    expect(corruptResult.current.settings).toEqual(DEFAULT_EXTENSION_SETTINGS);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage quota exceeded');
    });

    const { result: restrictedResult } = renderHook(() => useExtensionSettings());
    expect(restrictedResult.current.settings).toEqual(DEFAULT_EXTENSION_SETTINGS);

    act(() => {
      restrictedResult.current.updateRecentlyClosed({ enabled: false });
    });

    expect(restrictedResult.current.settings.recentlyClosed).toEqual({
      enabled: false,
      limit: 5,
    });
  });
});

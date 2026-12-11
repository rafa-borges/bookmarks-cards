import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import { DEFAULT_THEME_ID, THEME_STORAGE_KEY } from '../themes/themes.ts';
import { useTheme } from './useTheme.ts';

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
    expect(document.documentElement.dataset.theme).toBe('glovo');

    act(() => {
      result.current.setTheme('blue-light');
    });

    expect(result.current.theme).toBe('blue-light');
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

  it('falls back to glovo when localStorage has an unknown theme', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'unknown-theme');
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('glovo');
    expect(document.documentElement.dataset.theme).toBe('glovo');
  });
});

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import { DEFAULT_FONT_ID, FONT_STORAGE_KEY } from '../themes/fonts.ts';
import { useFont } from './useFont.ts';

describe('useFont', () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.font;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to montserrat and persists updates to localStorage and chrome.storage.sync', () => {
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

    const { result, unmount } = renderHook(() => useFont());

    expect(result.current.font).toBe(DEFAULT_FONT_ID);
    expect(document.documentElement.dataset.font).toBe('montserrat');

    act(() => {
      result.current.setFont('inter');
    });

    expect(result.current.font).toBe('inter');
    expect(document.documentElement.dataset.font).toBe('inter');
    expect(window.localStorage.getItem(FONT_STORAGE_KEY)).toBe('inter');
    expect(syncSet).toHaveBeenCalledWith({ [FONT_STORAGE_KEY]: 'inter' });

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
          get: vi.fn().mockResolvedValue({ [FONT_STORAGE_KEY]: 'inter' }),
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

    const { result } = renderHook(() => useFont());

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.font).toBe('inter');
    expect(document.documentElement.dataset.font).toBe('inter');

    act(() => {
      storageListener?.({ [FONT_STORAGE_KEY]: { newValue: 'mono' } }, 'sync');
    });

    expect(result.current.font).toBe('mono');
    expect(document.documentElement.dataset.font).toBe('mono');
  });

  it('falls back to montserrat when localStorage has an unknown font', () => {
    window.localStorage.setItem(FONT_STORAGE_KEY, 'unknown-font');
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useFont());

    expect(result.current.font).toBe('montserrat');
    expect(document.documentElement.dataset.font).toBe('montserrat');
  });
});

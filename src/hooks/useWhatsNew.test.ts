import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WHATS_NEW_STORAGE_KEY, type WhatsNewRelease } from '../data/whats-new.ts';
import * as browserInstance from '../helpers/browser-instance.ts';
import { useWhatsNew } from './useWhatsNew.ts';

const SAMPLE_RELEASE: WhatsNewRelease = {
  version: '3.3.0',
  summary: 'Themes & fonts added.',
  highlights: ['8 themes', '4 fonts'],
};

describe('useWhatsNew', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows banner when unseen and persists dismissal to localStorage and chrome.storage.sync', () => {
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

    const { result, unmount } = renderHook(() => useWhatsNew(SAMPLE_RELEASE));

    expect(result.current.isBannerVisible).toBe(true);
    expect(result.current.release).toEqual(SAMPLE_RELEASE);

    act(() => {
      result.current.dismiss();
    });

    expect(result.current.isBannerVisible).toBe(false);
    expect(window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)).toBe('3.3.0');
    expect(syncSet).toHaveBeenCalledWith({ [WHATS_NEW_STORAGE_KEY]: '3.3.0' });

    unmount();
    expect(removeListener).toHaveBeenCalledOnce();
  });

  it('hides banner immediately when localStorage already matches release version', () => {
    window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, '3.3.0');
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE));

    expect(result.current.isBannerVisible).toBe(false);
  });

  it('shows banner when a newer release arrives after an older seen version', () => {
    window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, '3.2.0');
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE));

    expect(result.current.isBannerVisible).toBe(true);
  });

  it('hydrates from chrome.storage.sync and reacts to cross-tab storage changes', async () => {
    let storageListener:
      | ((changes: Record<string, chrome.storage.StorageChange>, area: string) => void)
      | undefined;

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: {
          get: vi.fn().mockResolvedValue({ [WHATS_NEW_STORAGE_KEY]: '3.3.0' }),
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

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE));

    expect(result.current.isBannerVisible).toBe(true);

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.isBannerVisible).toBe(false);
    expect(window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)).toBe('3.3.0');

    act(() => {
      storageListener?.({ [WHATS_NEW_STORAGE_KEY]: { newValue: undefined } }, 'sync');
    });

    expect(result.current.isBannerVisible).toBe(true);
    expect(window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)).toBeNull();

    act(() => {
      storageListener?.({ [WHATS_NEW_STORAGE_KEY]: { newValue: '3.3.0' } }, 'sync');
    });

    expect(result.current.isBannerVisible).toBe(false);
  });

  it('ignores stale sync.get results after a local dismiss', async () => {
    let resolveSyncGet: ((value: Record<string, unknown>) => void) | undefined;
    const syncGet = vi.fn(
      () =>
        new Promise<Record<string, unknown>>((resolve) => {
          resolveSyncGet = resolve;
        }),
    );

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: {
        sync: {
          get: syncGet,
          set: vi.fn().mockResolvedValue(undefined),
        },
        onChanged: {
          addListener: vi.fn(),
          removeListener: vi.fn(),
        },
      },
    } as unknown as typeof chrome);

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE));

    act(() => {
      result.current.dismiss();
    });
    expect(result.current.isBannerVisible).toBe(false);

    await act(async () => {
      resolveSyncGet?.({ [WHATS_NEW_STORAGE_KEY]: '3.1.0' });
      await Promise.resolve();
    });

    expect(result.current.isBannerVisible).toBe(false);
  });

  it('hides banner when release is null', () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useWhatsNew(null));

    expect(result.current.isBannerVisible).toBe(false);
    expect(result.current.release).toBeNull();
  });
});

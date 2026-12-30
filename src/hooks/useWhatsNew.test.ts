import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WHATS_NEW_STORAGE_KEY, type WhatsNewRelease } from '../data/whats-new.ts';
import type { StorageAreaName, StorageChangeMap } from '../platform/types.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { useWhatsNew } from './useWhatsNew.ts';

const SAMPLE_RELEASE: WhatsNewRelease = {
  version: '3.3.0',
  summary: 'Themes & fonts added.',
  highlights: ['8 themes', '4 fonts'],
};

describe('useWhatsNew', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows banner when unseen and persists dismissal to fast cache and sync storage', () => {
    const { platform } = createTestPlatform({ scenario: 'fresh' });
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isBannerVisible).toBe(true);
    expect(result.current.release).toEqual(SAMPLE_RELEASE);

    act(() => {
      result.current.dismiss();
    });

    expect(result.current.isBannerVisible).toBe(false);
    expect(platform.storage.readFastCache(WHATS_NEW_STORAGE_KEY)).toBe('3.3.0');
    expect(setSpy).toHaveBeenCalledWith('sync', { [WHATS_NEW_STORAGE_KEY]: '3.3.0' });
  });

  it('hides banner immediately when fast cache already matches release version', () => {
    const { platform } = createTestPlatform({ scenario: 'fresh' });
    platform.storage.writeFastCache(WHATS_NEW_STORAGE_KEY, '3.3.0');

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isBannerVisible).toBe(false);
  });

  it('shows banner when a newer release arrives after an older seen version', () => {
    const { platform } = createTestPlatform({ scenario: 'fresh' });
    platform.storage.writeFastCache(WHATS_NEW_STORAGE_KEY, '3.2.0');

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isBannerVisible).toBe(true);
  });

  it('hydrates from sync storage and reacts to cross-tab storage changes', async () => {
    let storageListener: ((changes: StorageChangeMap, area: StorageAreaName) => void) | undefined;

    const base = createTestPlatform({ scenario: 'fresh' });
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn().mockResolvedValue({ [WHATS_NEW_STORAGE_KEY]: '3.3.0' }),
        subscribe: vi.fn((fn: (changes: StorageChangeMap, area: StorageAreaName) => void) => {
          storageListener = fn;
          return () => {};
        }),
      },
    };

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isBannerVisible).toBe(true);

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.isBannerVisible).toBe(false);
    expect(platform.storage.readFastCache(WHATS_NEW_STORAGE_KEY)).toBe('3.3.0');

    act(() => {
      storageListener?.({ [WHATS_NEW_STORAGE_KEY]: { newValue: undefined } }, 'sync');
    });

    expect(result.current.isBannerVisible).toBe(true);
    expect(platform.storage.readFastCache(WHATS_NEW_STORAGE_KEY)).toBeNull();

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

    const base = createTestPlatform({ scenario: 'fresh' });
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: syncGet,
      },
    };

    const { result } = renderHook(() => useWhatsNew(SAMPLE_RELEASE), {
      wrapper: createPlatformWrapper(platform),
    });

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
    const { platform } = createTestPlatform({ scenario: 'fresh' });

    const { result } = renderHook(() => useWhatsNew(null), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isBannerVisible).toBe(false);
    expect(result.current.release).toBeNull();
  });

  it('hides banner by default when no release currently enables showBanner', () => {
    const { platform } = createTestPlatform({ scenario: 'fresh' });

    const { result } = renderHook(() => useWhatsNew(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isBannerVisible).toBe(false);
    expect(result.current.release).toBeNull();
  });
});

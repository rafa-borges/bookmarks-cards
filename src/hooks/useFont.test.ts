import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageAreaName, StorageChangeMap } from '../platform/types.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { DEFAULT_FONT_ID, FONT_STORAGE_KEY } from '../themes/fonts.ts';
import { useFont } from './useFont.ts';

describe('useFont', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.font;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to montserrat and persists updates to fast cache and sync storage', () => {
    const { platform } = createTestPlatform();
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result } = renderHook(() => useFont(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.font).toBe(DEFAULT_FONT_ID);
    expect(document.documentElement.dataset.font).toBe('montserrat');

    act(() => {
      result.current.setFont('inter');
    });

    expect(result.current.font).toBe('inter');
    expect(document.documentElement.dataset.font).toBe('inter');
    expect(platform.storage.readFastCache(FONT_STORAGE_KEY)).toBe('inter');
    expect(setSpy).toHaveBeenCalledWith('sync', { [FONT_STORAGE_KEY]: 'inter' });
  });

  it('hydrates from sync storage and reacts to cross-tab storage changes', async () => {
    let storageListener: ((changes: StorageChangeMap, area: StorageAreaName) => void) | undefined;

    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn().mockResolvedValue({ [FONT_STORAGE_KEY]: 'inter' }),
        subscribe: vi.fn((fn: (changes: StorageChangeMap, area: StorageAreaName) => void) => {
          storageListener = fn;
          return () => {};
        }),
      },
    };

    const { result } = renderHook(() => useFont(), {
      wrapper: createPlatformWrapper(platform),
    });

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

  it('falls back to montserrat when fast cache has an unknown font', () => {
    const { platform } = createTestPlatform();
    platform.storage.writeFastCache(FONT_STORAGE_KEY, 'unknown-font');

    const { result } = renderHook(() => useFont(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.font).toBe('montserrat');
    expect(document.documentElement.dataset.font).toBe('montserrat');
  });
});

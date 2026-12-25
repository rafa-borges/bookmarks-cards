import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StorageAreaName, StorageChangeMap } from '../platform/types.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { useSyncedStorage } from './useSyncedStorage.ts';

function createStringStorageOptions(key = 'test-key') {
  return {
    key,
    area: 'sync' as const,
    parseFastCache: (raw: string | null) => raw ?? 'default',
    serializeFastCache: (val: string) => val,
    parseStorageValue: (raw: unknown) =>
      typeof raw === 'string'
        ? ({ valid: true, value: raw } as const)
        : ({ valid: false } as const),
  };
}

describe('useSyncedStorage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('initializes from fast cache, persists optimistically, and syncs cross-tab changes', async () => {
    let storageListener: ((changes: StorageChangeMap, area: StorageAreaName) => void) | undefined;
    let fastCacheListener: ((key: string, newValue: string | null) => void) | undefined;

    const base = createTestPlatform();
    base.platform.storage.writeFastCache('test-key', 'cached');
    const setSpy = vi.fn().mockResolvedValue(undefined);
    const platform = {
      ...base.platform,
      storage: {
        ...base.platform.storage,
        get: vi.fn().mockResolvedValue({ 'test-key': 'hydrated' }),
        set: setSpy,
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

    const { result } = renderHook(() => useSyncedStorage(createStringStorageOptions()), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.value).toBe('cached');

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.value).toBe('hydrated');

    act(() => {
      result.current.setValue('updated');
    });
    expect(result.current.value).toBe('updated');
    expect(platform.storage.readFastCache('test-key')).toBe('updated');

    await act(async () => {
      await Promise.resolve();
    });
    expect(setSpy).toHaveBeenCalledWith('sync', { 'test-key': 'updated' });

    act(() => {
      storageListener?.({ 'test-key': { newValue: 'remote-sync' } }, 'sync');
    });
    expect(result.current.value).toBe('remote-sync');

    act(() => {
      fastCacheListener?.('test-key', 'other-tab');
    });
    expect(result.current.value).toBe('other-tab');
  });

  it('ignores stale initial storage.get resolution after a local mutation', async () => {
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

    const { result } = renderHook(() => useSyncedStorage(createStringStorageOptions()), {
      wrapper: createPlatformWrapper(platform),
    });

    // User changes setting before initial async storage.get resolves
    act(() => {
      result.current.setValue('user-choice');
    });
    expect(result.current.value).toBe('user-choice');

    // Stale initial read resolves afterwards — must NOT overwrite 'user-choice'
    await act(async () => {
      resolveGet({ 'test-key': 'stale-value' });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.value).toBe('user-choice');
    expect(platform.storage.readFastCache('test-key')).toBe('user-choice');
  });
});

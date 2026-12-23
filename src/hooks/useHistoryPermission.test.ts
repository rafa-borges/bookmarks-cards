import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { useHistoryPermission } from './useHistoryPermission.ts';

describe('useHistoryPermission', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('checks initial history permission and synchronizes via permission listeners', async () => {
    let permissionListener: ((granted: boolean) => void) | null = null;
    const unsubscribe = vi.fn();
    const hasPermission = vi.fn().mockResolvedValue(false);

    const { platform } = createTestPlatform({
      overrides: {
        history: {
          isAvailable: true,
          hasPermission,
          requestPermission: vi.fn().mockResolvedValue(true),
          revokePermission: vi.fn().mockResolvedValue(true),
          subscribePermission: vi.fn((listener: (granted: boolean) => void) => {
            permissionListener = listener;
            return unsubscribe;
          }),
          search: vi.fn().mockResolvedValue([]),
          subscribeHistory: () => () => {},
        },
      },
    });

    const { result, unmount } = renderHook(() => useHistoryPermission(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isHistoryApiAvailable).toBe(true);
    expect(result.current.hasHistoryPermission).toBe(false);

    await waitFor(() => {
      expect(hasPermission).toHaveBeenCalledOnce();
    });

    act(() => {
      permissionListener?.(true);
    });
    expect(result.current.hasHistoryPermission).toBe(true);

    act(() => {
      permissionListener?.(false);
    });
    expect(result.current.hasHistoryPermission).toBe(false);

    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('invokes history.requestPermission synchronously before awaiting and updates state on grant/revoke', async () => {
    let resolveRequest: ((granted: boolean) => void) | null = null;
    const requestPermission = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const revokePermission = vi.fn().mockResolvedValue(true);

    const { platform } = createTestPlatform({
      overrides: {
        history: {
          isAvailable: true,
          hasPermission: vi.fn().mockResolvedValue(false),
          requestPermission,
          revokePermission,
          subscribePermission: () => () => {},
          search: vi.fn().mockResolvedValue([]),
          subscribeHistory: () => () => {},
        },
      },
    });

    const { result } = renderHook(() => useHistoryPermission(), {
      wrapper: createPlatformWrapper(platform),
    });

    // Must be called synchronously in the same turn (no await before it)
    let pendingPromise: Promise<boolean> | undefined;
    act(() => {
      pendingPromise = result.current.requestHistoryPermission();
    });
    expect(requestPermission).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveRequest?.(true);
      expect(await pendingPromise).toBe(true);
    });
    expect(result.current.hasHistoryPermission).toBe(true);

    await act(async () => {
      await result.current.revokeHistoryPermission();
    });
    expect(revokePermission).toHaveBeenCalledTimes(1);
    expect(result.current.hasHistoryPermission).toBe(false);
  });

  it('handles unavailable history API gracefully', async () => {
    const { platform } = createTestPlatform({
      overrides: {
        history: {
          isAvailable: false,
          hasPermission: vi.fn().mockResolvedValue(false),
          requestPermission: vi.fn().mockResolvedValue(false),
          revokePermission: vi.fn().mockResolvedValue(false),
          subscribePermission: () => () => {},
          search: vi.fn().mockResolvedValue([]),
          subscribeHistory: () => () => {},
        },
      },
    });

    const { result } = renderHook(() => useHistoryPermission(), {
      wrapper: createPlatformWrapper(platform),
    });

    expect(result.current.isHistoryApiAvailable).toBe(false);
    expect(result.current.hasHistoryPermission).toBe(false);
    await expect(result.current.requestHistoryPermission()).resolves.toBe(false);
    await expect(result.current.revokeHistoryPermission()).resolves.toBeUndefined();
  });
});

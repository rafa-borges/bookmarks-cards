import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import { useHistoryPermission } from './useHistoryPermission.ts';

type PermissionListener = (permissions: chrome.permissions.Permissions) => void;

describe('useHistoryPermission', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('checks initial history permission and synchronizes via onAdded and onRemoved listeners', async () => {
    let addedListener: PermissionListener | null = null;
    let removedListener: PermissionListener | null = null;

    const contains = vi.fn().mockResolvedValue(false);
    const request = vi.fn().mockResolvedValue(true);
    const remove = vi.fn().mockResolvedValue(true);
    const removeAddedListener = vi.fn();
    const removeRemovedListener = vi.fn();

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      permissions: {
        contains,
        request,
        remove,
        onAdded: {
          addListener: vi.fn((listener: PermissionListener) => {
            addedListener = listener;
          }),
          removeListener: removeAddedListener,
        },
        onRemoved: {
          addListener: vi.fn((listener: PermissionListener) => {
            removedListener = listener;
          }),
          removeListener: removeRemovedListener,
        },
      },
    } as unknown as typeof chrome);

    const { result, unmount } = renderHook(() => useHistoryPermission());

    expect(result.current.isHistoryApiAvailable).toBe(true);
    expect(result.current.hasHistoryPermission).toBe(false);

    await waitFor(() => {
      expect(contains).toHaveBeenCalledWith({ permissions: ['history'] });
    });

    // External permission grant (e.g. from another UI or tab)
    act(() => {
      addedListener?.({ permissions: ['history'] });
    });
    expect(result.current.hasHistoryPermission).toBe(true);

    // Unrelated permission removal does not clear history permission
    act(() => {
      removedListener?.({ permissions: ['downloads'] });
    });
    expect(result.current.hasHistoryPermission).toBe(true);

    // External history permission removal clears state immediately
    act(() => {
      removedListener?.({ permissions: ['history'] });
    });
    expect(result.current.hasHistoryPermission).toBe(false);

    unmount();
    expect(removeAddedListener).toHaveBeenCalledOnce();
    expect(removeRemovedListener).toHaveBeenCalledOnce();
  });

  it('invokes chrome.permissions.request synchronously before awaiting and updates state on grant/revoke', async () => {
    let resolveRequest: ((granted: boolean) => void) | null = null;
    const request = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const remove = vi.fn().mockResolvedValue(true);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      permissions: {
        contains: vi.fn().mockResolvedValue(false),
        request,
        remove,
      },
    } as unknown as typeof chrome);

    const { result } = renderHook(() => useHistoryPermission());

    // Invoke without awaiting — chrome.permissions.request MUST be called synchronously in the same turn
    let pendingPromise: Promise<boolean> | undefined;
    act(() => {
      pendingPromise = result.current.requestHistoryPermission();
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith({ permissions: ['history'] });

    await act(async () => {
      resolveRequest?.(true);
      expect(await pendingPromise).toBe(true);
    });
    expect(result.current.hasHistoryPermission).toBe(true);

    await act(async () => {
      await result.current.revokeHistoryPermission();
    });
    expect(remove).toHaveBeenCalledWith({ permissions: ['history'] });
    expect(result.current.hasHistoryPermission).toBe(false);
  });

  it('handles unavailable permissions API gracefully', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const { result } = renderHook(() => useHistoryPermission());

    expect(result.current.isHistoryApiAvailable).toBe(false);
    expect(result.current.hasHistoryPermission).toBe(false);
    await expect(result.current.requestHistoryPermission()).resolves.toBe(false);
    await expect(result.current.revokeHistoryPermission()).resolves.toBeUndefined();
  });
});

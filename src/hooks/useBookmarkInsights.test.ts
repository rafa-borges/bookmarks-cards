import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import {
  INSIGHTS_DIM_KEY,
  INSIGHTS_REFRESH_DEBOUNCE_MS,
  useBookmarkInsights,
} from './useBookmarkInsights.ts';
import type { UseHistoryPermissionResult } from './useHistoryPermission.ts';

const sampleCards: BookmarkCard[] = [
  {
    id: 'work',
    name: 'Work',
    isNested: false,
    items: [
      { id: 'b1', name: 'Old Spec', url: 'https://old-spec.example.com', icon: '' },
      { id: 'b2', name: 'Docs', url: 'https://docs.example.com', icon: '' },
    ],
  },
];

function createSharedPermission(hasHistoryPermission: boolean): UseHistoryPermissionResult {
  return {
    hasHistoryPermission,
    isHistoryApiAvailable: true,
    requestHistoryPermission: vi.fn().mockResolvedValue(true),
    revokeHistoryPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('useBookmarkInsights', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  it('defaults dimUnusedOnCards to false when nothing is stored, even after history permission is granted', async () => {
    const { platform } = createTestPlatform({
      seed: {
        hasHistoryPermission: true,
        history: [
          {
            id: 'h1',
            url: 'https://docs.example.com',
            title: 'Docs',
            visitCount: 5,
            lastVisitTime: Date.now(),
            visitTimes: [Date.now()],
          },
        ],
      },
    });

    const { result } = renderHook(
      () => useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(true)),
      { wrapper: createPlatformWrapper(platform) },
    );

    expect(result.current.dimUnusedOnCards).toBe(false);

    await waitFor(() => {
      expect(result.current.insights.unusedBookmarkIds.has('b1')).toBe(true);
    });

    // Granting history permission must not automatically turn on dimming
    expect(result.current.dimUnusedOnCards).toBe(false);
  });

  it('persists explicit dimUnusedOnCards=true to storage and restores it on reload', async () => {
    const { platform } = createTestPlatform({
      seed: { hasHistoryPermission: false },
    });
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result, unmount } = renderHook(
      () => useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(false)),
      { wrapper: createPlatformWrapper(platform) },
    );

    expect(result.current.dimUnusedOnCards).toBe(false);

    act(() => {
      result.current.setDimUnusedOnCards(true);
    });

    expect(result.current.dimUnusedOnCards).toBe(true);
    expect(JSON.parse(platform.storage.readFastCache(INSIGHTS_DIM_KEY) ?? 'null')).toBe(true);
    expect(setSpy).toHaveBeenCalledWith('local', { [INSIGHTS_DIM_KEY]: true });

    unmount();

    // Hydrates true from async local storage even if fast cache was cleared
    platform.storage.removeFastCache(INSIGHTS_DIM_KEY);

    const { result: rehydrated } = renderHook(
      () => useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(false)),
      { wrapper: createPlatformWrapper(platform) },
    );

    await waitFor(() => {
      expect(rehydrated.current.dimUnusedOnCards).toBe(true);
    });
  });

  it('skips eager history search and subscriptions when inactive and dimUnusedOnCards is false', () => {
    const { platform } = createTestPlatform({ seed: { hasHistoryPermission: true } });
    const searchSpy = vi.spyOn(platform.history, 'search');
    const subscribeSpy = vi.spyOn(platform.history, 'subscribeHistory');

    renderHook(
      () =>
        useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(true), {
          active: false,
        }),
      { wrapper: createPlatformWrapper(platform) },
    );

    expect(searchSpy).not.toHaveBeenCalled();
    expect(subscribeSpy).not.toHaveBeenCalled();
  });

  it('loads when activated, debounces history bursts, and defers refreshes while hidden', async () => {
    vi.useFakeTimers();

    let historyListener: (() => void) | null = null;
    const base = createTestPlatform({ seed: { hasHistoryPermission: true } });
    const searchSpy = vi.fn().mockResolvedValue([]);
    const platform = {
      ...base.platform,
      history: {
        ...base.platform.history,
        search: searchSpy,
        subscribeHistory: vi.fn((fn: () => void) => {
          historyListener = fn;
          return () => {};
        }),
      },
    };

    const sharedPermission = createSharedPermission(true);
    const { rerender } = renderHook(
      ({ active }) => useBookmarkInsights(sampleCards, sampleCards, sharedPermission, { active }),
      {
        initialProps: { active: false },
        wrapper: createPlatformWrapper(platform),
      },
    );

    expect(searchSpy).not.toHaveBeenCalled();

    rerender({ active: true });
    await act(async () => {
      await Promise.resolve();
    });
    expect(searchSpy).toHaveBeenCalledTimes(1);

    // Burst of history events debounces into a single search
    act(() => {
      historyListener?.();
      historyListener?.();
      vi.advanceTimersByTime(INSIGHTS_REFRESH_DEBOUNCE_MS - 1);
    });
    expect(searchSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(1);
      await Promise.resolve();
    });
    expect(searchSpy).toHaveBeenCalledTimes(2);

    // Events while hidden are deferred until tab becomes visible
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });

    await act(async () => {
      historyListener?.();
      vi.advanceTimersByTime(INSIGHTS_REFRESH_DEBOUNCE_MS);
      await Promise.resolve();
    });
    expect(searchSpy).toHaveBeenCalledTimes(2);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });
    expect(searchSpy).toHaveBeenCalledTimes(3);
  });
});

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkLookup } from '../helpers/bookmark-match.ts';
import * as trendingHelper from '../helpers/trending-content.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { TRENDING_REFRESH_DEBOUNCE_MS, useTrendingContent } from './useTrendingContent.ts';

function createEntries(names: string[]): trendingHelper.TrendingHistoryEntry[] {
  return names.map((name, index) => ({
    normalizedUrl: `https://example.com/${index}`,
    url: `https://example.com/${index}`,
    title: name,
    visitCount: 10 - index,
    lastVisitTime: 1000 - index,
  }));
}

describe('useTrendingContent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  it('does not load history or attach listeners when disabled or missing permission', () => {
    const fetchSpy = vi.spyOn(trendingHelper, 'fetchTrendingHistoryEntries');
    const subscribeHistory = vi.fn(() => () => {});
    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      history: { ...base.platform.history, subscribeHistory },
    };

    const { result, rerender } = renderHook(
      ({ enabled, hasHistoryPermission }) =>
        useTrendingContent({ enabled, limit: 10, hasHistoryPermission }),
      {
        initialProps: { enabled: false, hasHistoryPermission: true },
        wrapper: createPlatformWrapper(platform),
      },
    );

    expect(result.current.trendingCard).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(subscribeHistory).not.toHaveBeenCalled();

    rerender({ enabled: true, hasHistoryPermission: false });

    expect(result.current.trendingCard).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(subscribeHistory).not.toHaveBeenCalled();
  });

  it('updates limit, bookmarkLookup, and excludedNormalizedUrls synchronously without re-fetching history', async () => {
    const fetchSpy = vi
      .spyOn(trendingHelper, 'fetchTrendingHistoryEntries')
      .mockResolvedValue(createEntries(['Alpha', 'Beta', 'Gamma']));
    const { platform } = createTestPlatform();

    const initialLookup: BookmarkLookup = new Map();
    const updatedLookup: BookmarkLookup = new Map([
      [
        'https://example.com/1',
        { id: 'b2', name: 'Renamed Beta', url: 'https://example.com/1', icon: 'icon-beta' },
      ],
    ]);

    const { result, rerender } = renderHook(
      ({
        limit,
        bookmarkLookup,
        excludedNormalizedUrls,
      }: {
        limit: number;
        bookmarkLookup: BookmarkLookup;
        excludedNormalizedUrls: ReadonlySet<string>;
      }) =>
        useTrendingContent({
          enabled: true,
          limit,
          hasHistoryPermission: true,
          bookmarkLookup,
          excludedNormalizedUrls,
        }),
      {
        initialProps: {
          limit: 3,
          bookmarkLookup: initialLookup,
          excludedNormalizedUrls: new Set<string>(),
        },
        wrapper: createPlatformWrapper(platform),
      },
    );

    await waitFor(() => {
      expect(result.current.trendingCard?.items.map((item) => item.name)).toEqual([
        'Alpha',
        'Beta',
        'Gamma',
      ]);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Changing limit, bookmarkLookup, or excludedNormalizedUrls must NOT re-fetch history
    rerender({
      limit: 2,
      bookmarkLookup: updatedLookup,
      excludedNormalizedUrls: new Set(['https://example.com/0']),
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.current.trendingCard?.items.map((item) => item.name)).toEqual([
      'Renamed Beta',
      'Gamma',
    ]);
    expect(result.current.trendingCard?.items[0]?.icon).toBe('icon-beta');
  });

  it('ignores stale async results and clears immediately on disable/revoke', async () => {
    let resolveFirst: ((entries: trendingHelper.TrendingHistoryEntry[]) => void) | null = null;
    let resolveSecond: ((entries: trendingHelper.TrendingHistoryEntry[]) => void) | null = null;

    const fetchSpy = vi
      .spyOn(trendingHelper, 'fetchTrendingHistoryEntries')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { platform } = createTestPlatform();

    const { result, rerender } = renderHook(
      ({ enabled, hasHistoryPermission }) =>
        useTrendingContent({ enabled, limit: 10, hasHistoryPermission }),
      {
        initialProps: { enabled: true, hasHistoryPermission: true },
        wrapper: createPlatformWrapper(platform),
      },
    );

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Disable and re-enable to trigger a second request while the first is in flight
    rerender({ enabled: false, hasHistoryPermission: true });
    rerender({ enabled: true, hasHistoryPermission: true });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecond?.(createEntries(['Fresh Link']));
    });
    expect(result.current.trendingCard?.items[0]?.name).toBe('Fresh Link');

    await act(async () => {
      resolveFirst?.(createEntries(['Stale Link']));
    });
    expect(result.current.trendingCard?.items[0]?.name).toBe('Fresh Link');

    // Revoking permission clears card immediately
    rerender({ enabled: true, hasHistoryPermission: false });
    expect(result.current.trendingCard).toBeNull();
  });

  it('subscribes to history changes with debounce and defers refreshes while hidden', async () => {
    vi.useFakeTimers();

    let historyListener: (() => void) | null = null;
    const unsubscribe = vi.fn();
    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      history: {
        ...base.platform.history,
        subscribeHistory: vi.fn((fn: () => void) => {
          historyListener = fn;
          return unsubscribe;
        }),
      },
    };

    const fetchSpy = vi
      .spyOn(trendingHelper, 'fetchTrendingHistoryEntries')
      .mockResolvedValueOnce(createEntries(['Initial']))
      .mockResolvedValueOnce(createEntries(['After Visit']))
      .mockResolvedValueOnce(createEntries(['After Visible']));

    const { result, unmount } = renderHook(
      () => useTrendingContent({ enabled: true, limit: 10, hasHistoryPermission: true }),
      { wrapper: createPlatformWrapper(platform) },
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.trendingCard?.items[0]?.name).toBe('Initial');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Burst of history events should debounce to a single refresh after 500ms
    act(() => {
      historyListener?.();
      historyListener?.();
      vi.advanceTimersByTime(TRENDING_REFRESH_DEBOUNCE_MS - 1);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(1);
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.current.trendingCard?.items[0]?.name).toBe('After Visit');

    // Events while hidden are deferred until tab becomes visible
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });

    await act(async () => {
      historyListener?.();
      vi.advanceTimersByTime(TRENDING_REFRESH_DEBOUNCE_MS);
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(result.current.trendingCard?.items[0]?.name).toBe('After Visible');

    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('recovers gracefully if fetchTrendingHistoryEntries rejects', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(trendingHelper, 'fetchTrendingHistoryEntries').mockRejectedValue(
      new Error('history err'),
    );
    const { platform } = createTestPlatform();

    const { result } = renderHook(
      () => useTrendingContent({ enabled: true, limit: 10, hasHistoryPermission: true }),
      { wrapper: createPlatformWrapper(platform) },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.trendingCard).toBeNull();
    expect(errorSpy).toHaveBeenCalled();
  });
});

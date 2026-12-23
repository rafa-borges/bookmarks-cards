import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as trendingHelper from '../helpers/trending-content.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { TRENDING_REFRESH_DEBOUNCE_MS, useTrendingContent } from './useTrendingContent.ts';

function createCard(names: string[]): BookmarkCard {
  return {
    id: trendingHelper.TRENDING_CARD_ID,
    name: trendingHelper.TRENDING_CARD_NAME,
    isNested: false,
    isVirtual: true,
    items: names.map((name, index) => ({
      id: `trending-${index}`,
      name,
      url: `https://example.com/${index}`,
      icon: '',
      badge: String(10 - index),
    })),
  };
}

describe('useTrendingContent', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not load history or attach listeners when disabled or missing permission', () => {
    const loadSpy = vi.spyOn(trendingHelper, 'loadTrendingContentCard');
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
    expect(loadSpy).not.toHaveBeenCalled();
    expect(subscribeHistory).not.toHaveBeenCalled();

    rerender({ enabled: true, hasHistoryPermission: false });

    expect(result.current.trendingCard).toBeNull();
    expect(loadSpy).not.toHaveBeenCalled();
    expect(subscribeHistory).not.toHaveBeenCalled();
  });

  it('loads asynchronously when enabled with permission, clears immediately on disable/revoke, and ignores stale results', async () => {
    let resolveFirst: ((card: BookmarkCard | null) => void) | null = null;
    let resolveSecond: ((card: BookmarkCard | null) => void) | null = null;

    const loadSpy = vi
      .spyOn(trendingHelper, 'loadTrendingContentCard')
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
      ({ enabled, limit, hasHistoryPermission }) =>
        useTrendingContent({ enabled, limit, hasHistoryPermission }),
      {
        initialProps: { enabled: true, limit: 5, hasHistoryPermission: true },
        wrapper: createPlatformWrapper(platform),
      },
    );

    expect(loadSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 5 }));

    // Trigger a newer request with limit: 10 before the first resolves
    rerender({ enabled: true, limit: 10, hasHistoryPermission: true });
    expect(loadSpy).toHaveBeenCalledWith(expect.objectContaining({ limit: 10 }));

    // Resolve second request first, then stale first request
    await act(async () => {
      resolveSecond?.(createCard(['Fresh Link']));
    });
    expect(result.current.trendingCard?.items[0]?.name).toBe('Fresh Link');

    await act(async () => {
      resolveFirst?.(createCard(['Stale Link']));
    });
    expect(result.current.trendingCard?.items[0]?.name).toBe('Fresh Link');

    // Revoking permission clears card immediately
    rerender({ enabled: true, limit: 10, hasHistoryPermission: false });
    expect(result.current.trendingCard).toBeNull();
  });

  it('subscribes to history changes with debounce while active', async () => {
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

    const loadSpy = vi
      .spyOn(trendingHelper, 'loadTrendingContentCard')
      .mockResolvedValueOnce(createCard(['Initial']))
      .mockResolvedValueOnce(createCard(['After Visit']))
      .mockResolvedValueOnce(createCard(['After Removal']));

    const { result, unmount } = renderHook(
      () => useTrendingContent({ enabled: true, limit: 10, hasHistoryPermission: true }),
      { wrapper: createPlatformWrapper(platform) },
    );

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.trendingCard?.items[0]?.name).toBe('Initial');
    expect(loadSpy).toHaveBeenCalledTimes(1);

    // Burst of history events should debounce to a single refresh after 500ms
    act(() => {
      historyListener?.();
      historyListener?.();
      vi.advanceTimersByTime(TRENDING_REFRESH_DEBOUNCE_MS - 1);
    });
    expect(loadSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(1);
      await Promise.resolve();
    });
    expect(loadSpy).toHaveBeenCalledTimes(2);
    expect(result.current.trendingCard?.items[0]?.name).toBe('After Visit');

    // Subsequent event also triggers debounced refresh
    await act(async () => {
      historyListener?.();
      vi.advanceTimersByTime(TRENDING_REFRESH_DEBOUNCE_MS);
      await Promise.resolve();
    });
    expect(loadSpy).toHaveBeenCalledTimes(3);
    expect(result.current.trendingCard?.items[0]?.name).toBe('After Removal');

    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('recovers gracefully if loadTrendingContentCard rejects', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(trendingHelper, 'loadTrendingContentCard').mockRejectedValue(new Error('history err'));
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

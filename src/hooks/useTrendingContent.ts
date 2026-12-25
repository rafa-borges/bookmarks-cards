import { useEffect, useMemo, useState } from 'react';
import type { BookmarkLookup } from '../helpers/bookmark-match.ts';
import {
  buildTrendingCardFromEntries,
  fetchTrendingHistoryEntries,
  type TrendingHistoryEntry,
} from '../helpers/trending-content.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { BookmarkCard } from '../types/BookmarkCards.ts';

export const TRENDING_REFRESH_DEBOUNCE_MS = 500;

export interface UseTrendingContentOptions {
  readonly enabled: boolean;
  readonly limit: number;
  readonly hasHistoryPermission: boolean;
  readonly bookmarkLookup?: BookmarkLookup;
  readonly excludedNormalizedUrls?: ReadonlySet<string>;
}

export interface UseTrendingContentResult {
  readonly trendingCard: BookmarkCard | null;
  readonly isLoading: boolean;
}

export function useTrendingContent({
  enabled,
  limit,
  hasHistoryPermission,
  bookmarkLookup,
  excludedNormalizedUrls,
}: UseTrendingContentOptions): UseTrendingContentResult {
  const platform = usePlatform();
  const [entries, setEntries] = useState<readonly TrendingHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const isActiveMode = enabled && hasHistoryPermission;

  useEffect(() => {
    if (!isActiveMode) {
      setEntries([]);
      setIsLoading(false);
      return;
    }

    let isActive = true;
    let debounceTimer: number | null = null;
    let requestId = 0;
    let pendingRefresh = false;

    const refreshTrending = async () => {
      const currentRequestId = ++requestId;
      setIsLoading(true);
      try {
        const nextEntries = await fetchTrendingHistoryEntries({
          historyProvider: platform.history,
        });
        if (isActive && currentRequestId === requestId) {
          setEntries(nextEntries);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Failed to load trending content:', error);
        if (isActive && currentRequestId === requestId) {
          setEntries([]);
          setIsLoading(false);
        }
      }
    };

    const triggerRefresh = () => {
      if (!isActive) {
        return;
      }
      if (document.visibilityState === 'hidden') {
        pendingRefresh = true;
        return;
      }
      pendingRefresh = false;
      void refreshTrending();
    };

    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        triggerRefresh();
      }, TRENDING_REFRESH_DEBOUNCE_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingRefresh) {
        triggerRefresh();
      }
    };

    triggerRefresh();

    const unsubscribeHistory = platform.history.subscribeHistory(scheduleRefresh);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isActive = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      unsubscribeHistory();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isActiveMode, platform]);

  const trendingCard = useMemo(() => {
    if (!isActiveMode) {
      return null;
    }
    return buildTrendingCardFromEntries(entries, {
      limit,
      bookmarkLookup,
      excludedNormalizedUrls,
      getFaviconUrl: (pageUrl) => platform.favicons.getFaviconUrl(pageUrl),
    });
  }, [isActiveMode, entries, limit, bookmarkLookup, excludedNormalizedUrls, platform]);

  return useMemo(
    () => ({
      trendingCard,
      isLoading: isActiveMode ? isLoading : false,
    }),
    [isActiveMode, isLoading, trendingCard],
  );
}

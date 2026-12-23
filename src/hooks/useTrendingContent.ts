import { useEffect, useState } from 'react';
import type { BookmarkLookup } from '../helpers/bookmark-match.ts';
import {
  type LoadTrendingContentOptions,
  loadTrendingContentCard,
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
  const [trendingCard, setTrendingCard] = useState<BookmarkCard | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const isActiveMode = enabled && hasHistoryPermission;

  useEffect(() => {
    if (!isActiveMode) {
      setTrendingCard(null);
      setIsLoading(false);
      return;
    }

    let isActive = true;
    let debounceTimer: number | null = null;
    let requestId = 0;

    const refreshTrending = async () => {
      const currentRequestId = ++requestId;
      setIsLoading(true);
      try {
        const loadOptions: LoadTrendingContentOptions = {
          limit,
          historyProvider: platform.history,
          getFaviconUrl: (pageUrl) => platform.favicons.getFaviconUrl(pageUrl),
          ...(bookmarkLookup ? { bookmarkLookup } : {}),
          ...(excludedNormalizedUrls ? { excludedNormalizedUrls } : {}),
        };
        const nextCard = await loadTrendingContentCard(loadOptions);
        if (isActive && currentRequestId === requestId) {
          setTrendingCard(nextCard);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Failed to load trending content:', error);
        if (isActive && currentRequestId === requestId) {
          setTrendingCard(null);
          setIsLoading(false);
        }
      }
    };

    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void refreshTrending();
      }, TRENDING_REFRESH_DEBOUNCE_MS);
    };

    void refreshTrending();

    const unsubscribeHistory = platform.history.subscribeHistory(scheduleRefresh);

    return () => {
      isActive = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      unsubscribeHistory();
    };
  }, [isActiveMode, limit, bookmarkLookup, excludedNormalizedUrls, platform]);

  return {
    trendingCard: isActiveMode ? trendingCard : null,
    isLoading: isActiveMode ? isLoading : false,
  };
}

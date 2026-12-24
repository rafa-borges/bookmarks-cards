import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type AddCandidate,
  analyzeBookmarkInsights,
  type BookmarkInsights,
  type CleanupCandidate,
  DAY_MS,
  HISTORY_WINDOW_DAYS,
} from '../helpers/bookmark-insights.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { HistoryItemRecord, StorageProvider } from '../platform/types.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { type UseHistoryPermissionResult, useHistoryPermission } from './useHistoryPermission.ts';

export const INSIGHTS_DISMISSED_KEY = 'bookmarks-cards-insights-dismissed';
export const INSIGHTS_KEPT_KEY = 'bookmarks-cards-insights-kept';
export const INSIGHTS_DIM_KEY = 'bookmarks-cards-insights-dim-unused';
export const INSIGHTS_REFRESH_DEBOUNCE_MS = 1000;

export interface UseBookmarkInsightsOptions {
  readonly active?: boolean;
}

const EMPTY_INSIGHTS: BookmarkInsights = {
  addCandidates: [],
  cleanupCandidates: [],
  unusedBookmarkIds: new Set<string>(),
};

export interface RemovedBookmarkUndo {
  readonly title: string;
  readonly url: string;
  readonly parentId?: string;
  readonly index?: number;
}

export interface UseBookmarkInsightsResult {
  hasHistoryPermission: boolean;
  isHistoryApiAvailable: boolean;
  isAnalyzing: boolean;
  dimUnusedOnCards: boolean;
  insights: BookmarkInsights;
  lastRemoved: RemovedBookmarkUndo | null;
  requestHistoryPermission: () => Promise<boolean>;
  revokeHistoryPermission: () => Promise<void>;
  refresh: () => Promise<void>;
  setDimUnusedOnCards: (enabled: boolean) => void;
  addCandidate: (candidate: AddCandidate, parentId: string) => Promise<void>;
  dismissCandidate: (normalizedUrl: string) => void;
  removeBookmark: (candidate: CleanupCandidate) => Promise<void>;
  undoLastRemove: () => Promise<void>;
  keepBookmark: (bookmarkId: string) => void;
}

function readFastJson<T>(storage: StorageProvider, key: string, fallback: T): T {
  try {
    const raw = storage.readFastCache(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeFastJson(storage: StorageProvider, key: string, value: unknown): void {
  storage.writeFastCache(key, JSON.stringify(value));
}

function persistLocalStorage(storage: StorageProvider, key: string, value: unknown): void {
  writeFastJson(storage, key, value);
  void storage.set('local', { [key]: value }).catch((error) => {
    console.error(`Failed to persist ${key}:`, error);
  });
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function useBookmarkInsights(
  cards: readonly BookmarkCard[],
  allBookmarkedCards?: readonly BookmarkCard[],
  sharedHistoryPermission?: UseHistoryPermissionResult,
  options: UseBookmarkInsightsOptions = {},
): UseBookmarkInsightsResult {
  const { active = true } = options;
  const platform = usePlatform();
  const internalHistoryPermission = useHistoryPermission({
    enabled: !sharedHistoryPermission,
  });
  const historyPermission = sharedHistoryPermission ?? internalHistoryPermission;
  const {
    hasHistoryPermission,
    isHistoryApiAvailable,
    requestHistoryPermission,
    revokeHistoryPermission,
  } = historyPermission;

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [historyItems, setHistoryItems] = useState<HistoryItemRecord[]>([]);
  const [dismissedUrls, setDismissedUrls] = useState<Set<string>>(() => {
    const stored = readFastJson<unknown>(platform.storage, INSIGHTS_DISMISSED_KEY, []);
    return new Set(isStringArray(stored) ? stored : []);
  });
  const [keptBookmarkIds, setKeptBookmarkIds] = useState<Set<string>>(() => {
    const stored = readFastJson<unknown>(platform.storage, INSIGHTS_KEPT_KEY, []);
    return new Set(isStringArray(stored) ? stored : []);
  });
  const [dimUnusedOnCards, setDimUnusedState] = useState<boolean>(() => {
    const stored = readFastJson<unknown>(platform.storage, INSIGHTS_DIM_KEY, false);
    return typeof stored === 'boolean' ? stored : false;
  });
  const [lastRemoved, setLastRemoved] = useState<RemovedBookmarkUndo | null>(null);
  const loadRequestIdRef = useRef(0);
  const inFlightLoadRef = useRef<Promise<void> | null>(null);
  const prefMutationVersionsRef = useRef({
    dismissed: 0,
    kept: 0,
    dim: 0,
  });

  const shouldTrackHistory = hasHistoryPermission && (active || dimUnusedOnCards);

  const loadHistory = useCallback((): Promise<void> => {
    if (!platform.history.isAvailable) {
      return Promise.resolve();
    }

    if (inFlightLoadRef.current) {
      return inFlightLoadRef.current;
    }

    const currentRequestId = ++loadRequestIdRef.current;
    setIsAnalyzing(true);
    const task = (async () => {
      try {
        const items = await platform.history.search({
          text: '',
          startTime: Date.now() - HISTORY_WINDOW_DAYS * DAY_MS,
          maxResults: 10000,
        });
        if (currentRequestId === loadRequestIdRef.current) {
          setHistoryItems(items);
        }
      } catch (error) {
        console.error('Failed to search browsing history:', error);
      } finally {
        if (currentRequestId === loadRequestIdRef.current) {
          inFlightLoadRef.current = null;
          setIsAnalyzing(false);
        }
      }
    })();

    inFlightLoadRef.current = task;
    return task;
  }, [platform]);

  // Hydrate saved preferences on mount or platform swap
  useEffect(() => {
    let isActive = true;
    const versionsAtStart = { ...prefMutationVersionsRef.current };

    const cachedDismissed = readFastJson<unknown>(platform.storage, INSIGHTS_DISMISSED_KEY, []);
    setDismissedUrls(new Set(isStringArray(cachedDismissed) ? cachedDismissed : []));
    const cachedKept = readFastJson<unknown>(platform.storage, INSIGHTS_KEPT_KEY, []);
    setKeptBookmarkIds(new Set(isStringArray(cachedKept) ? cachedKept : []));
    const cachedDim = readFastJson<unknown>(platform.storage, INSIGHTS_DIM_KEY, false);
    setDimUnusedState(typeof cachedDim === 'boolean' ? cachedDim : false);

    void platform.storage
      .get('local', [INSIGHTS_DISMISSED_KEY, INSIGHTS_KEPT_KEY, INSIGHTS_DIM_KEY])
      .then((stored) => {
        if (!isActive || !stored) {
          return;
        }
        if (
          prefMutationVersionsRef.current.dismissed === versionsAtStart.dismissed &&
          isStringArray(stored[INSIGHTS_DISMISSED_KEY])
        ) {
          setDismissedUrls(new Set(stored[INSIGHTS_DISMISSED_KEY]));
          writeFastJson(platform.storage, INSIGHTS_DISMISSED_KEY, stored[INSIGHTS_DISMISSED_KEY]);
        }
        if (
          prefMutationVersionsRef.current.kept === versionsAtStart.kept &&
          isStringArray(stored[INSIGHTS_KEPT_KEY])
        ) {
          setKeptBookmarkIds(new Set(stored[INSIGHTS_KEPT_KEY]));
          writeFastJson(platform.storage, INSIGHTS_KEPT_KEY, stored[INSIGHTS_KEPT_KEY]);
        }
        if (
          prefMutationVersionsRef.current.dim === versionsAtStart.dim &&
          typeof stored[INSIGHTS_DIM_KEY] === 'boolean'
        ) {
          setDimUnusedState(stored[INSIGHTS_DIM_KEY]);
          writeFastJson(platform.storage, INSIGHTS_DIM_KEY, stored[INSIGHTS_DIM_KEY]);
        }
      })
      .catch((error) => {
        console.error('Failed to load insights preferences:', error);
      });

    return () => {
      isActive = false;
    };
  }, [platform]);

  // Sync history analysis with shared history permission, lazy active gating, debounce, and visibility
  useEffect(() => {
    if (!hasHistoryPermission) {
      loadRequestIdRef.current += 1;
      inFlightLoadRef.current = null;
      setHistoryItems([]);
      setLastRemoved(null);
      setIsAnalyzing(false);
      return;
    }

    if (!shouldTrackHistory) {
      return;
    }

    let isActive = true;
    let debounceTimer: number | null = null;
    let pendingRefresh = false;

    const triggerLoad = () => {
      if (!isActive) {
        return;
      }
      if (document.visibilityState === 'hidden') {
        pendingRefresh = true;
        return;
      }
      pendingRefresh = false;
      void loadHistory();
    };

    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        triggerLoad();
      }, INSIGHTS_REFRESH_DEBOUNCE_MS);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingRefresh) {
        triggerLoad();
      }
    };

    triggerLoad();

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
  }, [hasHistoryPermission, loadHistory, platform, shouldTrackHistory]);

  const refresh = useCallback(async () => {
    if (!hasHistoryPermission) {
      return;
    }
    await loadHistory();
  }, [hasHistoryPermission, loadHistory]);

  const setDimUnusedOnCards = useCallback(
    (enabled: boolean) => {
      prefMutationVersionsRef.current.dim += 1;
      setDimUnusedState(enabled);
      persistLocalStorage(platform.storage, INSIGHTS_DIM_KEY, enabled);
    },
    [platform],
  );

  const addCandidate = useCallback(
    async (candidate: AddCandidate, parentId: string) => {
      await platform.bookmarks.create({
        parentId,
        title: candidate.title,
        url: candidate.url,
      });
    },
    [platform],
  );

  const dismissCandidate = useCallback(
    (normalizedUrl: string) => {
      prefMutationVersionsRef.current.dismissed += 1;
      setDismissedUrls((prev) => {
        const next = new Set(prev);
        next.add(normalizedUrl);
        persistLocalStorage(platform.storage, INSIGHTS_DISMISSED_KEY, Array.from(next));
        return next;
      });
    },
    [platform],
  );

  const removeBookmark = useCallback(
    async (candidate: CleanupCandidate) => {
      await platform.bookmarks.remove(candidate.id);
      setLastRemoved({
        title: candidate.name,
        url: candidate.url,
        parentId: candidate.parentId,
        index: candidate.index,
      });
    },
    [platform],
  );

  const undoLastRemove = useCallback(async () => {
    if (!lastRemoved) {
      return;
    }

    await platform.bookmarks.create({
      parentId: lastRemoved.parentId,
      index: lastRemoved.index,
      title: lastRemoved.title,
      url: lastRemoved.url,
    });
    setLastRemoved(null);
  }, [lastRemoved, platform]);

  const keepBookmark = useCallback(
    (bookmarkId: string) => {
      prefMutationVersionsRef.current.kept += 1;
      setKeptBookmarkIds((prev) => {
        const next = new Set(prev);
        next.add(bookmarkId);
        persistLocalStorage(platform.storage, INSIGHTS_KEPT_KEY, Array.from(next));
        return next;
      });
    },
    [platform],
  );

  const insights = useMemo<BookmarkInsights>(() => {
    if (!hasHistoryPermission || historyItems.length === 0) {
      return EMPTY_INSIGHTS;
    }

    return analyzeBookmarkInsights({
      cards,
      allBookmarkedCards,
      historyItems,
      dismissedUrls,
      keptBookmarkIds,
      getFaviconUrl: (url) => platform.favicons.getFaviconUrl(url),
    });
  }, [
    allBookmarkedCards,
    cards,
    dismissedUrls,
    hasHistoryPermission,
    historyItems,
    keptBookmarkIds,
    platform,
  ]);

  return useMemo(
    () => ({
      hasHistoryPermission,
      isHistoryApiAvailable,
      isAnalyzing,
      dimUnusedOnCards,
      insights,
      lastRemoved,
      requestHistoryPermission,
      revokeHistoryPermission,
      refresh,
      setDimUnusedOnCards,
      addCandidate,
      dismissCandidate,
      removeBookmark,
      undoLastRemove,
      keepBookmark,
    }),
    [
      addCandidate,
      dimUnusedOnCards,
      dismissCandidate,
      hasHistoryPermission,
      insights,
      isAnalyzing,
      isHistoryApiAvailable,
      keepBookmark,
      lastRemoved,
      refresh,
      removeBookmark,
      requestHistoryPermission,
      revokeHistoryPermission,
      setDimUnusedOnCards,
      undoLastRemove,
    ],
  );
}

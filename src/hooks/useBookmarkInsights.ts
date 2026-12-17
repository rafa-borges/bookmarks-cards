import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type AddCandidate,
  analyzeBookmarkInsights,
  type BookmarkInsights,
  type CleanupCandidate,
  DAY_MS,
  HISTORY_WINDOW_DAYS,
} from '../helpers/bookmark-insights.ts';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { type UseHistoryPermissionResult, useHistoryPermission } from './useHistoryPermission.ts';

export const INSIGHTS_DISMISSED_KEY = 'bookmarks-cards-insights-dismissed';
export const INSIGHTS_KEPT_KEY = 'bookmarks-cards-insights-kept';
export const INSIGHTS_DIM_KEY = 'bookmarks-cards-insights-dim-unused';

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

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function persistLocalStorage(key: string, value: unknown): void {
  writeLocalJson(key, value);
  const browser = getBrowserInstance();
  if (browser?.storage?.local?.set) {
    void Promise.resolve(browser.storage.local.set({ [key]: value })).catch((error) => {
      console.error(`Failed to persist ${key}:`, error);
    });
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function useBookmarkInsights(
  cards: readonly BookmarkCard[],
  allBookmarkedCards?: readonly BookmarkCard[],
  sharedHistoryPermission?: UseHistoryPermissionResult,
): UseBookmarkInsightsResult {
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
  const [historyItems, setHistoryItems] = useState<chrome.history.HistoryItem[]>([]);
  const [dismissedUrls, setDismissedUrls] = useState<Set<string>>(() => {
    const stored = readLocalJson<unknown>(INSIGHTS_DISMISSED_KEY, []);
    return new Set(isStringArray(stored) ? stored : []);
  });
  const [keptBookmarkIds, setKeptBookmarkIds] = useState<Set<string>>(() => {
    const stored = readLocalJson<unknown>(INSIGHTS_KEPT_KEY, []);
    return new Set(isStringArray(stored) ? stored : []);
  });
  const [dimUnusedOnCards, setDimUnusedState] = useState<boolean>(() => {
    const stored = readLocalJson<unknown>(INSIGHTS_DIM_KEY, false);
    return typeof stored === 'boolean' ? stored : false;
  });
  const [lastRemoved, setLastRemoved] = useState<RemovedBookmarkUndo | null>(null);
  const loadRequestIdRef = useRef(0);

  const loadHistory = useCallback(async () => {
    const browser = getBrowserInstance();
    if (!browser?.history?.search) {
      return;
    }

    const currentRequestId = ++loadRequestIdRef.current;
    setIsAnalyzing(true);
    try {
      const items = await browser.history.search({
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
        setIsAnalyzing(false);
      }
    }
  }, []);

  // Hydrate saved preferences on mount
  useEffect(() => {
    let isActive = true;
    const browser = getBrowserInstance();

    if (browser?.storage?.local?.get) {
      void Promise.resolve(
        browser.storage.local.get([INSIGHTS_DISMISSED_KEY, INSIGHTS_KEPT_KEY, INSIGHTS_DIM_KEY]),
      )
        .then((stored) => {
          if (!isActive || !stored) {
            return;
          }
          if (isStringArray(stored[INSIGHTS_DISMISSED_KEY])) {
            setDismissedUrls(new Set(stored[INSIGHTS_DISMISSED_KEY]));
            writeLocalJson(INSIGHTS_DISMISSED_KEY, stored[INSIGHTS_DISMISSED_KEY]);
          }
          if (isStringArray(stored[INSIGHTS_KEPT_KEY])) {
            setKeptBookmarkIds(new Set(stored[INSIGHTS_KEPT_KEY]));
            writeLocalJson(INSIGHTS_KEPT_KEY, stored[INSIGHTS_KEPT_KEY]);
          }
          if (typeof stored[INSIGHTS_DIM_KEY] === 'boolean') {
            setDimUnusedState(stored[INSIGHTS_DIM_KEY]);
            writeLocalJson(INSIGHTS_DIM_KEY, stored[INSIGHTS_DIM_KEY]);
          }
        })
        .catch((error) => {
          console.error('Failed to load insights preferences:', error);
        });
    }

    return () => {
      isActive = false;
    };
  }, []);

  // Sync history analysis with shared history permission state
  useEffect(() => {
    if (hasHistoryPermission) {
      void loadHistory();
      return;
    }

    loadRequestIdRef.current += 1;
    setHistoryItems([]);
    setLastRemoved(null);
    setIsAnalyzing(false);
  }, [hasHistoryPermission, loadHistory]);

  const refresh = useCallback(async () => {
    if (!hasHistoryPermission) {
      return;
    }
    await loadHistory();
  }, [hasHistoryPermission, loadHistory]);

  const setDimUnusedOnCards = useCallback((enabled: boolean) => {
    setDimUnusedState(enabled);
    persistLocalStorage(INSIGHTS_DIM_KEY, enabled);
  }, []);

  const addCandidate = useCallback(async (candidate: AddCandidate, parentId: string) => {
    const browser = getBrowserInstance();
    if (!browser?.bookmarks?.create) {
      return;
    }

    await browser.bookmarks.create({
      parentId,
      title: candidate.title,
      url: candidate.url,
    });
  }, []);

  const dismissCandidate = useCallback((normalizedUrl: string) => {
    setDismissedUrls((prev) => {
      const next = new Set(prev);
      next.add(normalizedUrl);
      persistLocalStorage(INSIGHTS_DISMISSED_KEY, Array.from(next));
      return next;
    });
  }, []);

  const removeBookmark = useCallback(async (candidate: CleanupCandidate) => {
    const browser = getBrowserInstance();
    if (!browser?.bookmarks?.remove) {
      return;
    }

    await browser.bookmarks.remove(candidate.id);
    setLastRemoved({
      title: candidate.name,
      url: candidate.url,
      parentId: candidate.parentId,
      index: candidate.index,
    });
  }, []);

  const undoLastRemove = useCallback(async () => {
    const browser = getBrowserInstance();
    if (!lastRemoved || !browser?.bookmarks?.create) {
      return;
    }

    await browser.bookmarks.create({
      parentId: lastRemoved.parentId,
      index: lastRemoved.index,
      title: lastRemoved.title,
      url: lastRemoved.url,
    });
    setLastRemoved(null);
  }, [lastRemoved]);

  const keepBookmark = useCallback((bookmarkId: string) => {
    setKeptBookmarkIds((prev) => {
      const next = new Set(prev);
      next.add(bookmarkId);
      persistLocalStorage(INSIGHTS_KEPT_KEY, Array.from(next));
      return next;
    });
  }, []);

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
    });
  }, [
    allBookmarkedCards,
    cards,
    dismissedUrls,
    hasHistoryPermission,
    historyItems,
    keptBookmarkIds,
  ]);

  return {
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
  };
}

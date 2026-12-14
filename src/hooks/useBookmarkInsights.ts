import { useCallback, useEffect, useMemo, useState } from 'react';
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
): UseBookmarkInsightsResult {
  const [hasHistoryPermission, setHasHistoryPermission] = useState(false);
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
    const stored = readLocalJson<unknown>(INSIGHTS_DIM_KEY, true);
    return typeof stored === 'boolean' ? stored : true;
  });
  const [lastRemoved, setLastRemoved] = useState<RemovedBookmarkUndo | null>(null);

  const isHistoryApiAvailable = Boolean(getBrowserInstance()?.permissions?.request);

  const loadHistory = useCallback(async () => {
    const browser = getBrowserInstance();
    if (!browser?.history?.search) {
      return;
    }

    setIsAnalyzing(true);
    try {
      const items = await browser.history.search({
        text: '',
        startTime: Date.now() - HISTORY_WINDOW_DAYS * DAY_MS,
        maxResults: 10000,
      });
      setHistoryItems(items);
    } catch (error) {
      console.error('Failed to search browsing history:', error);
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  // Hydrate permission state and saved preferences on mount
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

    if (browser?.permissions?.contains) {
      void Promise.resolve(browser.permissions.contains({ permissions: ['history'] }))
        .then((granted) => {
          if (!isActive) {
            return;
          }
          setHasHistoryPermission(Boolean(granted));
          if (granted) {
            void loadHistory();
          }
        })
        .catch((error) => {
          console.error('Failed to check history permission:', error);
        });
    }

    return () => {
      isActive = false;
    };
  }, [loadHistory]);

  // Must invoke permissions.request synchronously in the user gesture turn (no await before it)
  const requestHistoryPermission = useCallback(async (): Promise<boolean> => {
    const browser = getBrowserInstance();
    if (!browser?.permissions?.request) {
      return false;
    }

    try {
      const granted = await browser.permissions.request({ permissions: ['history'] });
      setHasHistoryPermission(Boolean(granted));
      if (granted) {
        await loadHistory();
      }
      return Boolean(granted);
    } catch (error) {
      console.error('Failed to request history permission:', error);
      return false;
    }
  }, [loadHistory]);

  const revokeHistoryPermission = useCallback(async (): Promise<void> => {
    const browser = getBrowserInstance();
    if (!browser?.permissions?.remove) {
      return;
    }

    try {
      const removed = await browser.permissions.remove({ permissions: ['history'] });
      if (removed) {
        setHasHistoryPermission(false);
        setHistoryItems([]);
        setLastRemoved(null);
      }
    } catch (error) {
      console.error('Failed to revoke history permission:', error);
    }
  }, []);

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

import { type BookmarkCard, getFaviconUrl } from '../types/BookmarkCards.ts';
import { cardItemTitle } from './card-item-title.ts';
import { getDomain, isNoiseUrl, normalizeUrl } from './url-normalize.ts';

export const DAY_MS = 24 * 60 * 60 * 1000;
export const HISTORY_WINDOW_DAYS = 90;
export const CANDIDATE_RECENCY_DAYS = 60;
export const MIN_CANDIDATE_VISITS = 5;
export const NEW_BOOKMARK_GRACE_DAYS = 30;
export const MAX_ADD_CANDIDATES = 25;

export interface AddCandidate {
  readonly normalizedUrl: string;
  readonly url: string;
  readonly title: string;
  readonly domain: string;
  readonly icon: string;
  readonly visitCount: number;
  readonly lastVisitTime: number;
  readonly score: number;
}

export interface CleanupCandidate {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly domain: string;
  readonly icon: string;
  readonly folderId: string;
  readonly folderName: string;
  readonly parentId?: string;
  readonly index?: number;
  readonly dateAdded?: number;
}

export interface BookmarkInsights {
  readonly addCandidates: readonly AddCandidate[];
  readonly cleanupCandidates: readonly CleanupCandidate[];
  readonly unusedBookmarkIds: ReadonlySet<string>;
}

export interface AnalyzeInsightsInput {
  cards: readonly BookmarkCard[];
  allBookmarkedCards?: readonly BookmarkCard[];
  historyItems: readonly chrome.history.HistoryItem[];
  dismissedUrls: ReadonlySet<string>;
  keptBookmarkIds: ReadonlySet<string>;
  now?: number;
}

interface AggregatedHistoryEntry {
  normalizedUrl: string;
  url: string;
  title: string;
  visitCount: number;
  typedCount: number;
  lastVisitTime: number;
}

function getOriginAndPath(normalizedUrl: string): { origin: string; pathname: string } | null {
  try {
    const parsed = new URL(normalizedUrl);
    return {
      origin: parsed.origin,
      pathname: parsed.pathname,
    };
  } catch {
    return null;
  }
}

function isBookmarkVisited(
  normalizedBookmarkUrl: string,
  exactVisitedUrls: ReadonlySet<string>,
  visitedPathsByOrigin: ReadonlyMap<string, Set<string>>,
): boolean {
  if (exactVisitedUrls.has(normalizedBookmarkUrl)) {
    return true;
  }

  // Allow hub/root bookmarks without query params (e.g., https://github.com/org/repo or /)
  // to match visits to subpages under that path.
  if (normalizedBookmarkUrl.includes('?')) {
    return false;
  }

  const parsed = getOriginAndPath(normalizedBookmarkUrl);
  if (!parsed) {
    return false;
  }

  const originPaths = visitedPathsByOrigin.get(parsed.origin);
  if (!originPaths) {
    return false;
  }

  if (parsed.pathname === '/') {
    return originPaths.size > 0;
  }

  const prefix = `${parsed.pathname}/`;
  for (const visitedPath of originPaths) {
    if (visitedPath === parsed.pathname || visitedPath.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

function computeCandidateScore(entry: AggregatedHistoryEntry, now: number): number {
  const ageDays = Math.max(0, (now - entry.lastVisitTime) / DAY_MS);
  const recencyBoost = ageDays <= 7 ? 1.0 : ageDays <= 14 ? 0.5 : ageDays <= 30 ? 0.2 : 0;
  return entry.visitCount * (1 + recencyBoost) + entry.typedCount * 0.5;
}

export function analyzeBookmarkInsights({
  cards,
  allBookmarkedCards,
  historyItems,
  dismissedUrls,
  keptBookmarkIds,
  now = Date.now(),
}: AnalyzeInsightsInput): BookmarkInsights {
  const realCards = cards.filter((card) => !card.isVirtual);
  const existingBookmarkCards = (allBookmarkedCards ?? cards).filter((card) => !card.isVirtual);

  // 1. Index all existing bookmarked normalized URLs (across Main and all Spaces)
  const bookmarkedNormalized = new Set<string>();
  for (const card of existingBookmarkCards) {
    for (const item of card.items) {
      const normalized = normalizeUrl(item.url);
      if (normalized) {
        bookmarkedNormalized.add(normalized);
      }
    }
  }

  // 2. Aggregate history by normalized URL and track visited origin/path pairs
  const historyByNormalized = new Map<string, AggregatedHistoryEntry>();
  const exactVisitedUrls = new Set<string>();
  const visitedPathsByOrigin = new Map<string, Set<string>>();

  for (const historyItem of historyItems) {
    if (!historyItem.url) {
      continue;
    }

    const normalized = normalizeUrl(historyItem.url);
    if (!normalized) {
      continue;
    }

    const visitCount = historyItem.visitCount ?? 0;
    const typedCount = historyItem.typedCount ?? 0;
    const lastVisitTime = historyItem.lastVisitTime ?? 0;

    if (visitCount > 0 || lastVisitTime > 0) {
      exactVisitedUrls.add(normalized);
      const parsed = getOriginAndPath(normalized);
      if (parsed) {
        let paths = visitedPathsByOrigin.get(parsed.origin);
        if (!paths) {
          paths = new Set<string>();
          visitedPathsByOrigin.set(parsed.origin, paths);
        }
        paths.add(parsed.pathname);
      }
    }

    if (isNoiseUrl(historyItem.url)) {
      continue;
    }

    const cleanedTitle = cardItemTitle(historyItem.title);
    const existing = historyByNormalized.get(normalized);
    if (!existing) {
      historyByNormalized.set(normalized, {
        normalizedUrl: normalized,
        url: historyItem.url,
        title: cleanedTitle,
        visitCount,
        typedCount,
        lastVisitTime,
      });
    } else {
      existing.visitCount += visitCount;
      existing.typedCount += typedCount;
      if (lastVisitTime > existing.lastVisitTime) {
        existing.lastVisitTime = lastVisitTime;
        existing.url = historyItem.url;
        if (cleanedTitle) {
          existing.title = cleanedTitle;
        }
      } else if (!existing.title && cleanedTitle) {
        existing.title = cleanedTitle;
      }
    }
  }

  // 3. Build frequently visited, unbookmarked "Add" candidates
  const recencyCutoff = now - CANDIDATE_RECENCY_DAYS * DAY_MS;
  const addCandidates: AddCandidate[] = [];

  for (const entry of historyByNormalized.values()) {
    if (bookmarkedNormalized.has(entry.normalizedUrl)) {
      continue;
    }
    if (dismissedUrls.has(entry.normalizedUrl)) {
      continue;
    }
    if (entry.visitCount < MIN_CANDIDATE_VISITS) {
      continue;
    }
    if (entry.lastVisitTime < recencyCutoff) {
      continue;
    }

    const domain = getDomain(entry.url);
    addCandidates.push({
      normalizedUrl: entry.normalizedUrl,
      url: entry.url,
      title: entry.title || domain,
      domain,
      icon: getFaviconUrl(entry.url),
      visitCount: entry.visitCount,
      lastVisitTime: entry.lastVisitTime,
      score: computeCandidateScore(entry, now),
    });
  }

  addCandidates.sort((a, b) => b.score - a.score || b.lastVisitTime - a.lastVisitTime);

  // 4. Build unused "Cleanup" candidates across all real bookmark cards (including Key Links)
  const graceCutoff = now - NEW_BOOKMARK_GRACE_DAYS * DAY_MS;
  const cleanupCandidates: CleanupCandidate[] = [];
  const unusedBookmarkIds = new Set<string>();

  for (const card of realCards) {
    for (const item of card.items) {
      if (keptBookmarkIds.has(item.id)) {
        continue;
      }
      if (item.dateAdded !== undefined && item.dateAdded > graceCutoff) {
        continue;
      }

      const normalized = normalizeUrl(item.url);
      if (!normalized) {
        continue;
      }

      if (isBookmarkVisited(normalized, exactVisitedUrls, visitedPathsByOrigin)) {
        continue;
      }

      unusedBookmarkIds.add(item.id);
      cleanupCandidates.push({
        id: item.id,
        name: item.name,
        url: item.url,
        domain: getDomain(item.url),
        icon: item.icon,
        folderId: card.id,
        folderName: card.name,
        parentId: item.parentId ?? card.id,
        index: item.index,
        dateAdded: item.dateAdded,
      });
    }
  }

  cleanupCandidates.sort(
    (a, b) => (a.dateAdded ?? Number.MAX_SAFE_INTEGER) - (b.dateAdded ?? Number.MAX_SAFE_INTEGER),
  );

  return {
    addCandidates: addCandidates.slice(0, MAX_ADD_CANDIDATES),
    cleanupCandidates,
    unusedBookmarkIds,
  };
}

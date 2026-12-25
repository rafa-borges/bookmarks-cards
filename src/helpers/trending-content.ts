import type {
  HistoryItemRecord,
  HistoryProvider,
  HistoryQuery,
  HistoryVisitRecord,
} from '../platform/types.ts';
import type { BookmarkCard, BookmarkCardItem, BookmarkSpace } from '../types/BookmarkCards.ts';
import { DAY_MS } from './bookmark-insights.ts';
import { type BookmarkLookup, resolveBookmarkedLink } from './bookmark-match.ts';
import { cardItemTitle } from './card-item-title.ts';
import {
  DEFAULT_EXTENSION_SETTINGS,
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from './extension-settings.ts';
import { getDomain, isNoiseUrl, normalizeUrl } from './url-normalize.ts';

export const TRENDING_WINDOW_DAYS = 10;
export const TRENDING_CARD_ID = 'trending-content';
export const TRENDING_CARD_NAME = 'Trending Content';
export const MAX_HISTORY_CANDIDATES = 500;
export const GET_VISITS_BATCH_SIZE = 50;

const MAX_HISTORY_SEARCH_RESULTS = 5000;

export interface TrendingHistoryEntry {
  readonly normalizedUrl: string;
  readonly url: string;
  readonly title: string;
  readonly visitCount: number;
  readonly lastVisitTime: number;
}

export interface FetchTrendingHistoryOptions {
  readonly now?: number;
  readonly excludedNormalizedUrls?: ReadonlySet<string>;
  readonly historyProvider?: Pick<HistoryProvider, 'search' | 'getVisits'>;
  readonly searchHistory?: (query: HistoryQuery) => Promise<readonly HistoryItemRecord[]>;
  readonly getVisits?: ((url: string) => Promise<readonly HistoryVisitRecord[]>) | undefined;
}

export interface BuildTrendingCardOptions {
  readonly limit?: number;
  readonly bookmarkLookup?: BookmarkLookup;
  readonly excludedNormalizedUrls?: ReadonlySet<string>;
  readonly getFaviconUrl?: (pageUrl: string) => string;
}

export interface LoadTrendingContentOptions
  extends FetchTrendingHistoryOptions,
    BuildTrendingCardOptions {}

interface RawHistoryCandidate {
  readonly url: string;
  readonly normalizedUrl: string;
  readonly title: string;
  readonly lifetimeVisitCount: number;
  readonly rawVisitCount?: number;
  readonly lastVisitTime: number;
}

interface CountedHistoryCandidate {
  readonly url: string;
  readonly normalizedUrl: string;
  readonly title: string;
  readonly visitCount: number;
  readonly lastVisitTime: number;
}

interface MutableTrendingEntry {
  readonly normalizedUrl: string;
  url: string;
  title: string;
  visitCount: number;
  lastVisitTime: number;
}

function clampTrendingLimit(limit: number | undefined): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) {
    return DEFAULT_EXTENSION_SETTINGS.trendingContent.limit;
  }
  return Math.min(MAX_DYNAMIC_CARD_ITEMS, Math.max(MIN_DYNAMIC_CARD_ITEMS, Math.round(limit)));
}

function formatVisitTooltip(visitCount: number): string {
  return `${visitCount} ${visitCount === 1 ? 'visit' : 'visits'} in the last ${TRENDING_WINDOW_DAYS} days`;
}

export async function fetchTrendingHistoryEntries(
  options: FetchTrendingHistoryOptions = {},
): Promise<TrendingHistoryEntry[]> {
  const historyProvider = options.historyProvider;
  const searchHistory =
    options.searchHistory ??
    (historyProvider ? (query: HistoryQuery) => historyProvider.search(query) : undefined);

  if (!searchHistory) {
    return [];
  }

  const providerGetVisits = historyProvider?.getVisits;
  const getVisits =
    'getVisits' in options
      ? options.getVisits
      : options.searchHistory
        ? undefined
        : providerGetVisits
          ? (url: string) => providerGetVisits(url)
          : undefined;

  const now = options.now ?? Date.now();
  const cutoff = now - TRENDING_WINDOW_DAYS * DAY_MS;

  const historyItems = await searchHistory({
    text: '',
    startTime: cutoff,
    maxResults: MAX_HISTORY_SEARCH_RESULTS,
  });

  const candidates: RawHistoryCandidate[] = [];
  for (const item of historyItems) {
    if (!item.url || isNoiseUrl(item.url)) {
      continue;
    }

    const normalizedUrl = normalizeUrl(item.url);
    if (!normalizedUrl || options.excludedNormalizedUrls?.has(normalizedUrl)) {
      continue;
    }

    candidates.push({
      url: item.url,
      normalizedUrl,
      title: cardItemTitle(item.title),
      lifetimeVisitCount: item.visitCount ?? 0,
      rawVisitCount: item.visitCount,
      lastVisitTime: item.lastVisitTime ?? 0,
    });
  }

  if (candidates.length === 0) {
    return [];
  }

  let countedCandidates: CountedHistoryCandidate[];

  if (getVisits) {
    const prioritizedCandidates =
      candidates.length > MAX_HISTORY_CANDIDATES
        ? [...candidates]
            .sort(
              (a, b) =>
                b.lifetimeVisitCount - a.lifetimeVisitCount || b.lastVisitTime - a.lastVisitTime,
            )
            .slice(0, MAX_HISTORY_CANDIDATES)
        : candidates;

    countedCandidates = [];
    for (let index = 0; index < prioritizedCandidates.length; index += GET_VISITS_BATCH_SIZE) {
      const batch = prioritizedCandidates.slice(index, index + GET_VISITS_BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(async (candidate): Promise<CountedHistoryCandidate> => {
          try {
            const visits = await getVisits(candidate.url);
            let recentCount = 0;
            let latestVisitTime = 0;

            for (const visit of visits) {
              const visitTime = visit.visitTime ?? 0;
              if (visitTime >= cutoff) {
                recentCount += 1;
                if (visitTime > latestVisitTime) {
                  latestVisitTime = visitTime;
                }
              }
            }

            return {
              url: candidate.url,
              normalizedUrl: candidate.normalizedUrl,
              title: candidate.title,
              visitCount: recentCount,
              lastVisitTime: latestVisitTime || candidate.lastVisitTime,
            };
          } catch {
            return {
              url: candidate.url,
              normalizedUrl: candidate.normalizedUrl,
              title: candidate.title,
              visitCount: 0,
              lastVisitTime: candidate.lastVisitTime,
            };
          }
        }),
      );
      countedCandidates.push(...batchResults);
    }
  } else {
    countedCandidates = candidates.map((candidate) => ({
      url: candidate.url,
      normalizedUrl: candidate.normalizedUrl,
      title: candidate.title,
      visitCount: candidate.rawVisitCount ?? 1,
      lastVisitTime: candidate.lastVisitTime,
    }));
  }

  const aggregatedByNormalized = new Map<string, MutableTrendingEntry>();

  for (const candidate of countedCandidates) {
    if (candidate.visitCount <= 0) {
      continue;
    }

    const existing = aggregatedByNormalized.get(candidate.normalizedUrl);
    if (!existing) {
      aggregatedByNormalized.set(candidate.normalizedUrl, {
        normalizedUrl: candidate.normalizedUrl,
        url: candidate.url,
        title: candidate.title,
        visitCount: candidate.visitCount,
        lastVisitTime: candidate.lastVisitTime,
      });
    } else {
      existing.visitCount += candidate.visitCount;
      if (candidate.lastVisitTime > existing.lastVisitTime) {
        existing.lastVisitTime = candidate.lastVisitTime;
        existing.url = candidate.url;
        if (candidate.title) {
          existing.title = candidate.title;
        }
      } else if (!existing.title && candidate.title) {
        existing.title = candidate.title;
      }
    }
  }

  return Array.from(aggregatedByNormalized.values());
}

export function buildTrendingCardFromEntries(
  entries: readonly TrendingHistoryEntry[],
  options: BuildTrendingCardOptions = {},
): BookmarkCard | null {
  if (entries.length === 0) {
    return null;
  }

  const limit = clampTrendingLimit(options.limit);

  const rankedEntries = entries
    .filter(
      (entry) => entry.visitCount > 0 && !options.excludedNormalizedUrls?.has(entry.normalizedUrl),
    )
    .map((entry) => {
      const resolved = resolveBookmarkedLink(
        entry.url,
        entry.title || getDomain(entry.url),
        options.bookmarkLookup,
        options.getFaviconUrl,
      );
      return {
        ...entry,
        displayName: resolved.title,
        icon: resolved.icon,
      };
    })
    .sort(
      (a, b) =>
        b.visitCount - a.visitCount ||
        b.lastVisitTime - a.lastVisitTime ||
        a.displayName.localeCompare(b.displayName),
    )
    .slice(0, limit);

  if (rankedEntries.length === 0) {
    return null;
  }

  const items: BookmarkCardItem[] = rankedEntries.map((entry) => ({
    id: `trending-${entry.normalizedUrl}`,
    name: entry.displayName,
    url: entry.url,
    icon: entry.icon,
    badge: String(entry.visitCount),
    tooltip: formatVisitTooltip(entry.visitCount),
  }));

  return {
    id: TRENDING_CARD_ID,
    name: TRENDING_CARD_NAME,
    items,
    isNested: false,
    isVirtual: true,
  };
}

export async function loadTrendingContentCard(
  options: LoadTrendingContentOptions = {},
): Promise<BookmarkCard | null> {
  const entries = await fetchTrendingHistoryEntries({
    now: options.now,
    excludedNormalizedUrls: options.excludedNormalizedUrls,
    historyProvider: options.historyProvider,
    searchHistory: options.searchHistory,
    ...('getVisits' in options ? { getVisits: options.getVisits } : {}),
  });

  return buildTrendingCardFromEntries(entries, {
    limit: options.limit,
    bookmarkLookup: options.bookmarkLookup,
    excludedNormalizedUrls: options.excludedNormalizedUrls,
    getFaviconUrl: options.getFaviconUrl,
  });
}

export function insertTrendingCard(
  spaces: readonly BookmarkSpace[],
  trendingCard: BookmarkCard | null,
): BookmarkSpace[] {
  if (!trendingCard || spaces.length === 0) {
    return [...spaces];
  }

  const [mainSpace, ...otherSpaces] = spaces;
  if (!mainSpace) {
    return [...spaces];
  }

  const existingCards = mainSpace.cards.filter((card) => card.id !== trendingCard.id);
  const firstCard = existingCards[0];
  const nextCards =
    firstCard && !firstCard.isVirtual
      ? [firstCard, trendingCard, ...existingCards.slice(1)]
      : [trendingCard, ...existingCards];

  return [
    {
      ...mainSpace,
      cards: nextCards,
    },
    ...otherSpaces,
  ];
}

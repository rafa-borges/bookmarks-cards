import type { BookmarkCard, BookmarkCardItem } from '../types/BookmarkCards.ts';
import { normalizeUrl } from './url-normalize.ts';

export type BookmarkLookup = ReadonlyMap<string, BookmarkCardItem>;

export interface ResolvedBookmarkedLink {
  readonly title: string;
  readonly icon: string;
  readonly bookmark?: BookmarkCardItem;
}

/**
 * Indexes real (non-virtual) bookmark items by canonicalized URL so all surfaces
 * (Split View, Trending Content, Recently Closed) share identical similarity rules.
 */
export function buildBookmarkLookup(cards: readonly BookmarkCard[]): BookmarkLookup {
  const map = new Map<string, BookmarkCardItem>();
  for (const card of cards) {
    if (card.isVirtual) {
      continue;
    }
    for (const item of card.items) {
      const normalized = normalizeUrl(item.url);
      if (normalized && !map.has(normalized)) {
        map.set(normalized, item);
      }
    }
  }
  return map;
}

/**
 * Collects canonicalized URLs from real (non-virtual) bookmark cards.
 */
export function buildNormalizedUrlSet(cards: readonly BookmarkCard[]): ReadonlySet<string> {
  const urls = new Set<string>();
  for (const card of cards) {
    if (card.isVirtual) {
      continue;
    }
    for (const item of card.items) {
      const normalized = normalizeUrl(item.url);
      if (normalized) {
        urls.add(normalized);
      }
    }
  }
  return urls;
}

export function findMatchingBookmark(
  url: string | undefined,
  bookmarkLookup?: BookmarkLookup,
): BookmarkCardItem | undefined {
  if (!url || !bookmarkLookup || bookmarkLookup.size === 0) {
    return undefined;
  }
  const normalized = normalizeUrl(url);
  return normalized ? bookmarkLookup.get(normalized) : undefined;
}

export function resolveBookmarkedLink(
  url: string | undefined,
  fallbackTitle: string,
  bookmarkLookup?: BookmarkLookup,
  getFaviconUrl?: (pageUrl: string) => string,
): ResolvedBookmarkedLink {
  const bookmark = findMatchingBookmark(url, bookmarkLookup);
  const bookmarkedName = bookmark?.name?.trim();
  const title = bookmarkedName || fallbackTitle;
  const icon = bookmark?.icon || (url && getFaviconUrl ? getFaviconUrl(url) : '');

  return {
    title,
    icon,
    bookmark,
  };
}

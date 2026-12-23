import type { ClosedTabRecord } from '../platform/types.ts';
import type { BookmarkCard, BookmarkCardItem } from '../types/BookmarkCards.ts';
import { type BookmarkLookup, resolveBookmarkedLink } from './bookmark-match.ts';
import { cardItemTitle } from './card-item-title.ts';
import {
  DEFAULT_EXTENSION_SETTINGS,
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from './extension-settings.ts';

export async function sessionsToCards(
  getRecentlyClosed: () => Promise<readonly ClosedTabRecord[]>,
  limit: number = DEFAULT_EXTENSION_SETTINGS.recentlyClosed.limit,
  bookmarkLookup?: BookmarkLookup,
  getFaviconUrl?: (pageUrl: string) => string,
): Promise<BookmarkCard | null> {
  if (Number.isFinite(limit) && limit <= 0) {
    return null;
  }

  const clampedLimit = Number.isFinite(limit)
    ? Math.min(MAX_DYNAMIC_CARD_ITEMS, Math.max(MIN_DYNAMIC_CARD_ITEMS, Math.round(limit)))
    : DEFAULT_EXTENSION_SETTINGS.recentlyClosed.limit;

  const closedTabs = await getRecentlyClosed();
  const cardItems: BookmarkCardItem[] = closedTabs
    .filter(
      (tab) => typeof tab.url === 'string' && tab.url.length > 0 && !tab.url.startsWith('chrome'),
    )
    .slice(0, clampedLimit)
    .map((tab, index) => {
      const resolved = resolveBookmarkedLink(
        tab.url,
        cardItemTitle(tab.title),
        bookmarkLookup,
        getFaviconUrl,
      );
      return {
        id: tab.id || `session-${index}-${tab.url}`,
        name: resolved.title,
        url: tab.url,
        icon: resolved.icon,
      };
    });

  if (cardItems.length === 0) {
    return null;
  }

  return {
    id: 'recently-closed',
    name: 'Recently Closed',
    items: cardItems,
    isNested: false,
    isVirtual: true,
  };
}

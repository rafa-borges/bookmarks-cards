import type { BookmarkCard, BookmarkCardItem } from '../types/BookmarkCards.ts';
import { type BookmarkLookup, resolveBookmarkedLink } from './bookmark-match.ts';
import { cardItemTitle } from './card-item-title.ts';
import {
  DEFAULT_EXTENSION_SETTINGS,
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from './extension-settings.ts';

export async function sessionsToCards(
  getRecentlyClosed: () => Promise<chrome.sessions.Session[]>,
  limit: number = DEFAULT_EXTENSION_SETTINGS.recentlyClosed.limit,
  bookmarkLookup?: BookmarkLookup,
): Promise<BookmarkCard | null> {
  if (Number.isFinite(limit) && limit <= 0) {
    return null;
  }

  const clampedLimit = Number.isFinite(limit)
    ? Math.min(MAX_DYNAMIC_CARD_ITEMS, Math.max(MIN_DYNAMIC_CARD_ITEMS, Math.round(limit)))
    : DEFAULT_EXTENSION_SETTINGS.recentlyClosed.limit;

  const sessions = await getRecentlyClosed();
  const cardItems: BookmarkCardItem[] = sessions
    .map((sessionItem) => sessionItem.tab)
    .filter((tab): tab is chrome.tabs.Tab => tab !== undefined)
    .filter((tab) => typeof tab.url === 'string' && !tab.url.startsWith('chrome'))
    .slice(0, clampedLimit)
    .map((tab, index) => {
      const url = tab.url ?? '';
      const resolved = resolveBookmarkedLink(url, cardItemTitle(tab.title), bookmarkLookup);
      return {
        id: tab.sessionId ?? `session-${index}-${url}`,
        name: resolved.title,
        url,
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

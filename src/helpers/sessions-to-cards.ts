import { type BookmarkCard, type BookmarkCardItem, getFaviconUrl } from '../types/BookmarkCards.ts';
import { cardItemTitle } from './card-item-title.ts';

export async function sessionsToCards(
  getRecentlyClosed: () => Promise<chrome.sessions.Session[]>,
): Promise<BookmarkCard | null> {
  const sessions = await getRecentlyClosed();
  const cardItems: BookmarkCardItem[] = sessions
    .map((sessionItem) => sessionItem.tab)
    .filter((tab): tab is chrome.tabs.Tab => tab !== undefined)
    .filter((tab) => typeof tab.url === 'string' && !tab.url.startsWith('chrome'))
    .slice(0, 5)
    .map((tab, index) => {
      const url = tab.url ?? '';
      return {
        id: tab.sessionId ?? `session-${index}-${url}`,
        name: cardItemTitle(tab.title),
        url,
        icon: getFaviconUrl(url),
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

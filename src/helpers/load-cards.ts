import sampleCards from '../data/sample-cards.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { bookmarksToCards } from './bookmarks-to-cards.ts';
import { getBrowserInstance } from './browser-instance.ts';
import { sessionsToCards } from './sessions-to-cards.ts';

export async function loadBookmarkCards(): Promise<BookmarkCard[]> {
  const browser = getBrowserInstance();
  if (!browser?.bookmarks?.getTree) {
    return sampleCards;
  }

  const cards = await bookmarksToCards(() => browser.bookmarks.getTree());

  if (browser.sessions?.getRecentlyClosed) {
    try {
      const recentlyClosedCard = await sessionsToCards(() => browser.sessions.getRecentlyClosed());
      if (recentlyClosedCard) {
        cards.push(recentlyClosedCard);
      }
    } catch (error) {
      console.error('Failed to load recently closed sessions:', error);
    }
  }

  return cards;
}

import sampleCards from '../data/sample-cards.ts';
import type { BookmarkCard, BookmarkSpace } from '../types/BookmarkCards.ts';
import { bookmarksToSpaces, MAIN_SPACE_ID, MAIN_SPACE_NAME } from './bookmarks-to-cards.ts';
import { getBrowserInstance } from './browser-instance.ts';
import { sessionsToCards } from './sessions-to-cards.ts';

export async function loadBookmarkSpaces(): Promise<BookmarkSpace[]> {
  const browser = getBrowserInstance();
  if (!browser?.bookmarks?.getTree) {
    return [
      {
        id: MAIN_SPACE_ID,
        name: MAIN_SPACE_NAME,
        isMain: true,
        cards: sampleCards,
      },
    ];
  }

  const spaces = await bookmarksToSpaces(() => browser.bookmarks.getTree());
  const mainSpace = spaces[0];

  if (mainSpace && browser.sessions?.getRecentlyClosed) {
    try {
      const recentlyClosedCard = await sessionsToCards(() => browser.sessions.getRecentlyClosed());
      if (recentlyClosedCard) {
        spaces[0] = {
          ...mainSpace,
          cards: [...mainSpace.cards, recentlyClosedCard],
        };
      }
    } catch (error) {
      console.error('Failed to load recently closed sessions:', error);
    }
  }

  return spaces;
}

export async function loadBookmarkCards(): Promise<BookmarkCard[]> {
  const spaces = await loadBookmarkSpaces();
  return [...(spaces[0]?.cards ?? [])];
}

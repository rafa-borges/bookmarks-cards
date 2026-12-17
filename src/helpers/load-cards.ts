import sampleCards from '../data/sample-cards.ts';
import type { BookmarkCard, BookmarkSpace } from '../types/BookmarkCards.ts';
import { buildBookmarkLookup } from './bookmark-match.ts';
import { bookmarksToSpaces, MAIN_SPACE_ID, MAIN_SPACE_NAME } from './bookmarks-to-cards.ts';
import { getBrowserInstance } from './browser-instance.ts';
import {
  DEFAULT_EXTENSION_SETTINGS,
  type DynamicCardConfig,
  MAX_DYNAMIC_CARD_ITEMS,
} from './extension-settings.ts';
import { sessionsToCards } from './sessions-to-cards.ts';

export interface LoadBookmarkSpacesOptions {
  readonly recentlyClosed?: DynamicCardConfig;
}

export async function loadBookmarkSpaces(
  options: LoadBookmarkSpacesOptions = {},
): Promise<BookmarkSpace[]> {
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
  const recentlyClosed = options.recentlyClosed ?? DEFAULT_EXTENSION_SETTINGS.recentlyClosed;

  if (mainSpace && recentlyClosed.enabled && browser.sessions?.getRecentlyClosed) {
    try {
      const bookmarkLookup = buildBookmarkLookup(spaces.flatMap((space) => space.cards));
      const recentlyClosedCard = await sessionsToCards(
        () => browser.sessions.getRecentlyClosed({ maxResults: MAX_DYNAMIC_CARD_ITEMS }),
        recentlyClosed.limit,
        bookmarkLookup,
      );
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

export async function loadBookmarkCards(
  options?: LoadBookmarkSpacesOptions,
): Promise<BookmarkCard[]> {
  const spaces = await loadBookmarkSpaces(options);
  return [...(spaces[0]?.cards ?? [])];
}

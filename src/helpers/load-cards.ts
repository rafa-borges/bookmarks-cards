import type { AppPlatform } from '../platform/types.ts';
import type { BookmarkCard, BookmarkSpace } from '../types/BookmarkCards.ts';
import { buildBookmarkLookup } from './bookmark-match.ts';
import { bookmarksToSpaces } from './bookmarks-to-cards.ts';
import {
  DEFAULT_EXTENSION_SETTINGS,
  type DynamicCardConfig,
  MAX_DYNAMIC_CARD_ITEMS,
} from './extension-settings.ts';
import { sessionsToCards } from './sessions-to-cards.ts';

export type LoadCardsPlatform = Pick<AppPlatform, 'bookmarks' | 'sessions' | 'favicons'>;

export interface LoadBookmarkSpacesOptions {
  readonly recentlyClosed?: DynamicCardConfig;
}

export async function loadBookmarkSpaces(
  platform: LoadCardsPlatform,
  options: LoadBookmarkSpacesOptions = {},
): Promise<BookmarkSpace[]> {
  const getFaviconUrl = (pageUrl: string) => platform.favicons.getFaviconUrl(pageUrl);
  const spaces = await bookmarksToSpaces(() => platform.bookmarks.getTree(), getFaviconUrl);
  const mainSpace = spaces[0];
  const recentlyClosed = options.recentlyClosed ?? DEFAULT_EXTENSION_SETTINGS.recentlyClosed;

  if (mainSpace && recentlyClosed.enabled && platform.sessions.isAvailable) {
    try {
      const bookmarkLookup = buildBookmarkLookup(spaces.flatMap((space) => space.cards));
      const recentlyClosedCard = await sessionsToCards(
        () => platform.sessions.getRecentlyClosed(MAX_DYNAMIC_CARD_ITEMS),
        recentlyClosed.limit,
        bookmarkLookup,
        getFaviconUrl,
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
  platform: LoadCardsPlatform,
  options?: LoadBookmarkSpacesOptions,
): Promise<BookmarkCard[]> {
  const spaces = await loadBookmarkSpaces(platform, options);
  return [...(spaces[0]?.cards ?? [])];
}

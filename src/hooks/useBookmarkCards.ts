import { useEffect, useMemo, useState } from 'react';
import { MAIN_SPACE_ID, MAIN_SPACE_NAME } from '../helpers/bookmarks-to-cards.ts';
import { DEFAULT_EXTENSION_SETTINGS } from '../helpers/extension-settings.ts';
import { type LoadBookmarkSpacesOptions, loadBookmarkSpaces } from '../helpers/load-cards.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { BookmarkCard, BookmarkSpace } from '../types/BookmarkCards.ts';

const SYNC_DEBOUNCE_MS = 50;

const EMPTY_MAIN_SPACE: BookmarkSpace = {
  id: MAIN_SPACE_ID,
  name: MAIN_SPACE_NAME,
  isMain: true,
  cards: [],
};

interface UseBookmarkCardsResult {
  spaces: BookmarkSpace[];
  cards: BookmarkCard[];
  allCards: BookmarkCard[];
  isLoading: boolean;
}

export function useBookmarkCards(options?: LoadBookmarkSpacesOptions): UseBookmarkCardsResult {
  const platform = usePlatform();
  const [spaces, setSpaces] = useState<BookmarkSpace[]>([EMPTY_MAIN_SPACE]);
  const [isLoading, setIsLoading] = useState(true);

  const recentlyClosedEnabled =
    options?.recentlyClosed?.enabled ?? DEFAULT_EXTENSION_SETTINGS.recentlyClosed.enabled;
  const recentlyClosedLimit =
    options?.recentlyClosed?.limit ?? DEFAULT_EXTENSION_SETTINGS.recentlyClosed.limit;

  useEffect(() => {
    let isActive = true;
    let debounceTimer: number | null = null;
    let requestId = 0;

    const loadOptions: LoadBookmarkSpacesOptions = {
      recentlyClosed: {
        enabled: recentlyClosedEnabled,
        limit: recentlyClosedLimit,
      },
    };

    const refreshSpaces = async () => {
      const currentRequestId = ++requestId;
      try {
        const nextSpaces = await loadBookmarkSpaces(platform, loadOptions);
        if (isActive && currentRequestId === requestId) {
          setSpaces(nextSpaces.length > 0 ? nextSpaces : [EMPTY_MAIN_SPACE]);
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Failed to load bookmark cards:', error);
        if (isActive && currentRequestId === requestId) {
          setIsLoading(false);
        }
      }
    };

    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void refreshSpaces();
      }, SYNC_DEBOUNCE_MS);
    };

    void refreshSpaces();

    const unsubBookmarks = platform.bookmarks.subscribe(scheduleRefresh);
    const unsubSessions = recentlyClosedEnabled
      ? platform.sessions.subscribe(scheduleRefresh)
      : undefined;

    return () => {
      isActive = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      unsubBookmarks();
      unsubSessions?.();
    };
  }, [platform, recentlyClosedEnabled, recentlyClosedLimit]);

  const cards = useMemo(() => [...(spaces[0]?.cards ?? [])], [spaces]);
  const allCards = useMemo(() => spaces.flatMap((space) => [...space.cards]), [spaces]);

  return { spaces, cards, allCards, isLoading };
}

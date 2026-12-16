import { useEffect, useMemo, useState } from 'react';
import { MAIN_SPACE_ID, MAIN_SPACE_NAME } from '../helpers/bookmarks-to-cards.ts';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import { DEFAULT_EXTENSION_SETTINGS } from '../helpers/extension-settings.ts';
import { type LoadBookmarkSpacesOptions, loadBookmarkSpaces } from '../helpers/load-cards.ts';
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

interface ChromeEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

export function useBookmarkCards(options?: LoadBookmarkSpacesOptions): UseBookmarkCardsResult {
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
        const nextSpaces = await loadBookmarkSpaces(loadOptions);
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

    const browser = getBrowserInstance();
    const candidateEvents: Array<ChromeEventLike | undefined> = [
      browser?.bookmarks?.onCreated,
      browser?.bookmarks?.onRemoved,
      browser?.bookmarks?.onChanged,
      browser?.bookmarks?.onMoved,
      browser?.bookmarks?.onChildrenReordered,
      ...(recentlyClosedEnabled ? [browser?.sessions?.onChanged] : []),
    ];
    const events = candidateEvents.filter((event): event is ChromeEventLike =>
      Boolean(event?.addListener),
    );

    for (const event of events) {
      event.addListener(scheduleRefresh);
    }

    return () => {
      isActive = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      for (const event of events) {
        event.removeListener(scheduleRefresh);
      }
    };
  }, [recentlyClosedEnabled, recentlyClosedLimit]);

  const cards = useMemo(() => [...(spaces[0]?.cards ?? [])], [spaces]);
  const allCards = useMemo(() => spaces.flatMap((space) => [...space.cards]), [spaces]);

  return { spaces, cards, allCards, isLoading };
}

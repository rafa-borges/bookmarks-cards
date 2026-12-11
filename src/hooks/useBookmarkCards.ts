import { useEffect, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import { loadBookmarkCards } from '../helpers/load-cards.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';

const SYNC_DEBOUNCE_MS = 50;

interface UseBookmarkCardsResult {
  cards: BookmarkCard[];
  isLoading: boolean;
}

interface ChromeEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

export function useBookmarkCards(): UseBookmarkCardsResult {
  const [cards, setCards] = useState<BookmarkCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isActive = true;
    let debounceTimer: number | null = null;
    let requestId = 0;

    const refreshCards = async () => {
      const currentRequestId = ++requestId;
      try {
        const nextCards = await loadBookmarkCards();
        if (isActive && currentRequestId === requestId) {
          setCards(nextCards);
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
        void refreshCards();
      }, SYNC_DEBOUNCE_MS);
    };

    void refreshCards();

    const browser = getBrowserInstance();
    const candidateEvents: Array<ChromeEventLike | undefined> = [
      browser?.bookmarks?.onCreated,
      browser?.bookmarks?.onRemoved,
      browser?.bookmarks?.onChanged,
      browser?.bookmarks?.onMoved,
      browser?.bookmarks?.onChildrenReordered,
      browser?.sessions?.onChanged,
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
  }, []);

  return { cards, isLoading };
}

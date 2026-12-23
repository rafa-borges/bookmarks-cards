import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as loadCardsModule from '../helpers/load-cards.ts';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import type { BookmarkCard, BookmarkSpace } from '../types/BookmarkCards.ts';
import { useBookmarkCards } from './useBookmarkCards.ts';

function createMockSubscribable() {
  const listeners = new Set<() => void>();
  return {
    subscribe: vi.fn((fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    }),
    trigger: () => {
      for (const fn of listeners) {
        fn();
      }
    },
    size: () => listeners.size,
  };
}

const initialCards: BookmarkCard[] = [
  {
    id: '1',
    name: 'Bar',
    isNested: false,
    items: [{ id: '10', name: 'One', url: 'https://one.example.com', icon: '' }],
  },
];

const archiveCards: BookmarkCard[] = [
  {
    id: '2',
    name: 'Archive',
    isNested: false,
    items: [{ id: '20', name: 'Old', url: 'https://old.example.com', icon: '' }],
  },
];

const initialSpaces: BookmarkSpace[] = [
  { id: 'main', name: 'Main', isMain: true, cards: initialCards },
  { id: 'archive', name: 'Archive', isMain: false, cards: archiveCards },
];

const updatedCards: BookmarkCard[] = [
  {
    id: '1',
    name: 'Bar',
    isNested: false,
    items: [
      { id: '10', name: 'One', url: 'https://one.example.com', icon: '' },
      { id: '11', name: 'Two', url: 'https://two.example.com', icon: '' },
    ],
  },
];

const updatedSpaces: BookmarkSpace[] = [
  { id: 'main', name: 'Main', isMain: true, cards: updatedCards },
];

describe('useBookmarkCards', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('loads bookmark spaces on mount and exposes Main cards and allCards', async () => {
    const { platform } = createTestPlatform();
    const loadSpy = vi
      .spyOn(loadCardsModule, 'loadBookmarkSpaces')
      .mockResolvedValue(initialSpaces);

    const { result } = renderHook(() => useBookmarkCards(), {
      wrapper: createPlatformWrapper(platform),
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.spaces).toEqual(initialSpaces);
    expect(result.current.cards).toEqual(initialCards);
    expect(result.current.allCards).toEqual([...initialCards, ...archiveCards]);
  });

  it('subscribes to bookmark and session events, coalesces bursts, and cleans up on unmount', async () => {
    vi.useFakeTimers();

    const bookmarkSub = createMockSubscribable();
    const sessionSub = createMockSubscribable();
    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      bookmarks: { ...base.platform.bookmarks, subscribe: bookmarkSub.subscribe },
      sessions: { ...base.platform.sessions, subscribe: sessionSub.subscribe },
    };

    const loadSpy = vi
      .spyOn(loadCardsModule, 'loadBookmarkSpaces')
      .mockResolvedValueOnce(initialSpaces)
      .mockResolvedValueOnce(updatedSpaces);

    const { result, unmount } = renderHook(() => useBookmarkCards(), {
      wrapper: createPlatformWrapper(platform),
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.cards).toEqual(initialCards);
    expect(result.current.spaces).toEqual(initialSpaces);
    expect(bookmarkSub.size()).toBe(1);
    expect(sessionSub.size()).toBe(1);

    // Burst of 3 events should coalesce into a single refresh after debounce
    act(() => {
      bookmarkSub.trigger();
      bookmarkSub.trigger();
      sessionSub.trigger();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    expect(loadSpy).toHaveBeenCalledTimes(2);
    expect(result.current.cards).toEqual(updatedCards);
    expect(result.current.spaces).toEqual(updatedSpaces);

    unmount();

    expect(bookmarkSub.size()).toBe(0);
    expect(sessionSub.size()).toBe(0);
  });

  it('skips session subscription when recentlyClosed is disabled and reloads on option changes', async () => {
    const bookmarkSub = createMockSubscribable();
    const sessionSub = createMockSubscribable();
    const base = createTestPlatform();
    const platform = {
      ...base.platform,
      bookmarks: { ...base.platform.bookmarks, subscribe: bookmarkSub.subscribe },
      sessions: { ...base.platform.sessions, subscribe: sessionSub.subscribe },
    };

    const loadSpy = vi
      .spyOn(loadCardsModule, 'loadBookmarkSpaces')
      .mockResolvedValue(initialSpaces);

    const { rerender, unmount } = renderHook(
      ({ enabled, limit }: { enabled: boolean; limit: number }) =>
        useBookmarkCards({ recentlyClosed: { enabled, limit } }),
      {
        initialProps: { enabled: false, limit: 5 },
        wrapper: createPlatformWrapper(platform),
      },
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(loadSpy).toHaveBeenLastCalledWith(platform, {
      recentlyClosed: { enabled: false, limit: 5 },
    });
    expect(bookmarkSub.size()).toBe(1);
    expect(sessionSub.size()).toBe(0);

    // Re-rendering with same primitive values should not trigger another load
    rerender({ enabled: false, limit: 5 });
    await act(async () => {
      await Promise.resolve();
    });
    expect(loadSpy).toHaveBeenCalledTimes(1);

    // Enabling Recently Closed immediately reloads and registers session subscription
    rerender({ enabled: true, limit: 5 });
    await act(async () => {
      await Promise.resolve();
    });
    expect(loadSpy).toHaveBeenCalledTimes(2);
    expect(loadSpy).toHaveBeenLastCalledWith(platform, {
      recentlyClosed: { enabled: true, limit: 5 },
    });
    expect(sessionSub.size()).toBe(1);

    // Updating limit immediately reloads with new limit
    rerender({ enabled: true, limit: 10 });
    await act(async () => {
      await Promise.resolve();
    });
    expect(loadSpy).toHaveBeenCalledTimes(3);
    expect(loadSpy).toHaveBeenLastCalledWith(platform, {
      recentlyClosed: { enabled: true, limit: 10 },
    });
    expect(sessionSub.size()).toBe(1);

    // Disabling again removes session subscription and reloads
    rerender({ enabled: false, limit: 10 });
    await act(async () => {
      await Promise.resolve();
    });
    expect(loadSpy).toHaveBeenCalledTimes(4);
    expect(loadSpy).toHaveBeenLastCalledWith(platform, {
      recentlyClosed: { enabled: false, limit: 10 },
    });
    expect(sessionSub.size()).toBe(0);

    unmount();
    expect(bookmarkSub.size()).toBe(0);
    expect(sessionSub.size()).toBe(0);
  });
});

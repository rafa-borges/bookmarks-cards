// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ClosedTabRecord } from '../platform/types.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { buildBookmarkLookup } from './bookmark-match.ts';
import { sessionsToCards } from './sessions-to-cards.ts';

function makeClosedTabs(count: number): ClosedTabRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `s-${i}`,
    title: `Page ${i + 1} - Site`,
    url: `https://example.com/${i + 1}`,
  }));
}

describe('sessionsToCards', () => {
  it('returns null when there are no eligible recently closed tabs', async () => {
    const sessions: ClosedTabRecord[] = [
      { id: 'c1', url: 'chrome://extensions', title: 'Extensions' },
    ];

    const card = await sessionsToCards(async () => sessions);
    expect(card).toBeNull();
  });

  it('filters chrome URLs, limits to 5 items by default, and trims titles', async () => {
    const sessions = makeClosedTabs(7);
    sessions.unshift({
      id: 'chrome-tab',
      title: 'New Tab',
      url: 'chrome://newtab',
    });

    const card = await sessionsToCards(async () => sessions);

    expect(card).not.toBeNull();
    expect(card?.id).toBe('recently-closed');
    expect(card?.name).toBe('Recently Closed');
    expect(card?.isVirtual).toBe(true);
    expect(card?.isNested).toBe(false);
    expect(card?.items).toHaveLength(5);
    expect(card?.items[0]).toMatchObject({
      id: 's-0',
      name: 'Page 1',
      url: 'https://example.com/1',
    });
    expect(card?.items[4]?.url).toBe('https://example.com/5');
  });

  it('respects a custom limit between 1 and 25', async () => {
    const sessions = makeClosedTabs(15);

    const smallCard = await sessionsToCards(async () => sessions, 2);
    expect(smallCard?.items).toHaveLength(2);
    expect(smallCard?.items[1]?.url).toBe('https://example.com/2');

    const largerCard = await sessionsToCards(async () => sessions, 12);
    expect(largerCard?.items).toHaveLength(12);
    expect(largerCard?.items[11]?.url).toBe('https://example.com/12');
  });

  it('clamps limits above 25 to MAX_DYNAMIC_CARD_ITEMS', async () => {
    const sessions = makeClosedTabs(30);

    const card = await sessionsToCards(async () => sessions, 50);
    expect(card?.items).toHaveLength(25);
    expect(card?.items[24]?.url).toBe('https://example.com/25');
  });

  it('returns null without fetching sessions when limit is zero or negative', async () => {
    const getRecentlyClosed = vi.fn(async () => makeClosedTabs(5));

    expect(await sessionsToCards(getRecentlyClosed, 0)).toBeNull();
    expect(await sessionsToCards(getRecentlyClosed, -3)).toBeNull();
    expect(getRecentlyClosed).not.toHaveBeenCalled();
  });

  it('uses the bookmarked title and icon when a recently closed tab matches a bookmarked link', async () => {
    const bookmarkCards: BookmarkCard[] = [
      {
        id: 'hr',
        name: 'HR',
        isNested: false,
        items: [
          {
            id: 'b1',
            name: 'Workday',
            url: 'https://www.myworkday.com/deliveryhero/d/home.htmld',
            icon: 'icon://workday',
          },
        ],
      },
    ];
    const bookmarkLookup = buildBookmarkLookup(bookmarkCards);

    const sessions: ClosedTabRecord[] = [
      {
        id: 'wd-1',
        title: 'Request Time Off - Workday',
        url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
      },
      {
        id: 'other-1',
        title: 'Release Notes - Docs',
        url: 'https://docs.example.com/releases',
      },
    ];

    const card = await sessionsToCards(
      async () => sessions,
      5,
      bookmarkLookup,
      (url) => `favicon:${url}`,
    );

    expect(card?.items).toEqual([
      {
        id: 'wd-1',
        name: 'Workday',
        url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
        icon: 'icon://workday',
      },
      {
        id: 'other-1',
        name: 'Release Notes',
        url: 'https://docs.example.com/releases',
        icon: 'favicon:https://docs.example.com/releases',
      },
    ]);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { buildBookmarkLookup } from './bookmark-match.ts';
import { sessionsToCards } from './sessions-to-cards.ts';

function makeTabSessions(count: number): chrome.sessions.Session[] {
  return Array.from({ length: count }, (_, i) => ({
    lastModified: i,
    tab: {
      sessionId: `s-${i}`,
      title: `Page ${i + 1} - Site`,
      url: `https://example.com/${i + 1}`,
    } as chrome.tabs.Tab,
  }));
}

describe('sessionsToCards', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('returns null when there are no eligible recently closed tabs', async () => {
    const sessions: chrome.sessions.Session[] = [
      {
        lastModified: 1,
        tab: {
          url: 'chrome://extensions',
          title: 'Extensions',
        } as chrome.tabs.Tab,
      },
      {
        lastModified: 2,
      },
    ];

    const card = await sessionsToCards(async () => sessions);
    expect(card).toBeNull();
  });

  it('filters chrome URLs, limits to 5 items by default, and trims titles', async () => {
    const sessions = makeTabSessions(7);
    sessions.unshift({
      lastModified: 99,
      tab: {
        sessionId: 'chrome-tab',
        title: 'New Tab',
        url: 'chrome://newtab',
      } as chrome.tabs.Tab,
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
    const sessions = makeTabSessions(15);

    const smallCard = await sessionsToCards(async () => sessions, 2);
    expect(smallCard?.items).toHaveLength(2);
    expect(smallCard?.items[1]?.url).toBe('https://example.com/2');

    const largerCard = await sessionsToCards(async () => sessions, 12);
    expect(largerCard?.items).toHaveLength(12);
    expect(largerCard?.items[11]?.url).toBe('https://example.com/12');
  });

  it('clamps limits above 25 to MAX_DYNAMIC_CARD_ITEMS', async () => {
    const sessions = makeTabSessions(30);

    const card = await sessionsToCards(async () => sessions, 50);
    expect(card?.items).toHaveLength(25);
    expect(card?.items[24]?.url).toBe('https://example.com/25');
  });

  it('returns null without fetching sessions when limit is zero or negative', async () => {
    const getRecentlyClosed = vi.fn(async () => makeTabSessions(5));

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
            icon: 'chrome-extension://id/_favicon/?pageUrl=workday',
          },
        ],
      },
    ];
    const bookmarkLookup = buildBookmarkLookup(bookmarkCards);

    const sessions: chrome.sessions.Session[] = [
      {
        lastModified: 2,
        tab: {
          sessionId: 'wd-1',
          title: 'Request Time Off - Workday',
          url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
        } as chrome.tabs.Tab,
      },
      {
        lastModified: 1,
        tab: {
          sessionId: 'other-1',
          title: 'Release Notes - Docs',
          url: 'https://docs.example.com/releases',
        } as chrome.tabs.Tab,
      },
    ];

    const card = await sessionsToCards(async () => sessions, 5, bookmarkLookup);

    expect(card?.items).toEqual([
      {
        id: 'wd-1',
        name: 'Workday',
        url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
        icon: 'chrome-extension://id/_favicon/?pageUrl=workday',
      },
      {
        id: 'other-1',
        name: 'Release Notes',
        url: 'https://docs.example.com/releases',
        icon: expect.stringContaining('docs.example.com'),
      },
    ]);
  });
});

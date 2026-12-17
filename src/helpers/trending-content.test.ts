import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkCard, BookmarkSpace } from '../types/BookmarkCards.ts';
import { DAY_MS } from './bookmark-insights.ts';
import { buildBookmarkLookup, buildNormalizedUrlSet } from './bookmark-match.ts';
import * as browserInstance from './browser-instance.ts';
import {
  GET_VISITS_BATCH_SIZE,
  insertTrendingCard,
  loadTrendingContentCard,
  MAX_HISTORY_CANDIDATES,
  TRENDING_CARD_ID,
  TRENDING_CARD_NAME,
  TRENDING_WINDOW_DAYS,
} from './trending-content.ts';

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);

describe('loadTrendingContentCard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses getVisits to compute true 10-day rolling counts instead of lifetime visitCount', async () => {
    const searchHistory = vi.fn().mockResolvedValue([
      {
        id: '1',
        url: 'https://legacy.example.com/app',
        title: 'Legacy App - Portal',
        visitCount: 500, // Huge lifetime count, only 1 visit in last 10 days
        lastVisitTime: NOW - 2 * DAY_MS,
      },
      {
        id: '2',
        url: 'https://hot.example.com/dashboard',
        title: 'Hot Dashboard | Company',
        visitCount: 8, // Smaller lifetime count, 4 visits in last 10 days
        lastVisitTime: NOW - 1 * DAY_MS,
      },
      {
        id: '3',
        url: 'https://stale.example.com/old',
        title: 'Stale Page',
        visitCount: 120, // 0 visits inside 10-day cutoff
        lastVisitTime: NOW - 15 * DAY_MS,
      },
    ]);

    const getVisits = vi.fn().mockImplementation(async ({ url }: { url: string }) => {
      if (url === 'https://legacy.example.com/app') {
        return [
          { id: 'v1', visitTime: NOW - 2 * DAY_MS },
          { id: 'v2', visitTime: NOW - 20 * DAY_MS },
          { id: 'v3', visitTime: NOW - 45 * DAY_MS },
        ];
      }
      if (url === 'https://hot.example.com/dashboard') {
        return [
          { id: 'v4', visitTime: NOW - 1 * DAY_MS },
          { id: 'v5', visitTime: NOW - 3 * DAY_MS },
          { id: 'v6', visitTime: NOW - 6 * DAY_MS },
          { id: 'v7', visitTime: NOW - 10 * DAY_MS }, // Exact cutoff boundary counts
          { id: 'v8', visitTime: NOW - 10 * DAY_MS - 1 }, // Just outside cutoff
        ];
      }
      return [{ id: 'v9', visitTime: NOW - 15 * DAY_MS }];
    });

    const card = await loadTrendingContentCard({
      searchHistory,
      getVisits,
      now: NOW,
      limit: 10,
    });

    expect(searchHistory).toHaveBeenCalledWith({
      text: '',
      startTime: NOW - TRENDING_WINDOW_DAYS * DAY_MS,
      maxResults: 5000,
    });

    expect(card).not.toBeNull();
    expect(card?.id).toBe(TRENDING_CARD_ID);
    expect(card?.name).toBe(TRENDING_CARD_NAME);
    expect(card?.isNested).toBe(false);
    expect(card?.isVirtual).toBe(true);

    expect(card?.items).toEqual([
      {
        id: 'trending-https://hot.example.com/dashboard',
        name: 'Hot Dashboard',
        url: 'https://hot.example.com/dashboard',
        icon: 'chrome-extension://test-extension-id/_favicon/?pageUrl=https%3A%2F%2Fhot.example.com%2Fdashboard&size=32',
        badge: '4',
        tooltip: '4 visits in the last 10 days',
      },
      {
        id: 'trending-https://legacy.example.com/app',
        name: 'Legacy App',
        url: 'https://legacy.example.com/app',
        icon: 'chrome-extension://test-extension-id/_favicon/?pageUrl=https%3A%2F%2Flegacy.example.com%2Fapp&size=32',
        badge: '1',
        tooltip: '1 visit in the last 10 days',
      },
    ]);
  });

  it('aggregates canonicalized URLs, strips UTM/noise, and keeps most recent URL and cleanest title', async () => {
    const searchHistory = vi.fn().mockResolvedValue([
      {
        id: '1',
        url: 'https://calendar.google.com/calendar/u/0/r/week/2026/12/14',
        title: 'Google Calendar - Week of Dec 14',
        visitCount: 5,
        lastVisitTime: NOW - 3 * DAY_MS,
      },
      {
        id: '2',
        url: 'https://calendar.google.com/calendar/u/0/r/day/2026/12/16',
        title: '', // Empty title on newer visit should keep previous non-empty title
        visitCount: 4,
        lastVisitTime: NOW - 1 * DAY_MS,
      },
      {
        id: '3',
        url: 'https://docs.example.com/guide?utm_source=slack&ref=home',
        title: '', // No title anywhere -> falls back to domain
        visitCount: 2,
        lastVisitTime: NOW - 2 * DAY_MS,
      },
      {
        id: '4',
        url: 'https://localhost:3000/dev',
        title: 'Local Dev',
        visitCount: 99,
        lastVisitTime: NOW - 1000,
      },
      {
        id: '5',
        url: 'https://accounts.google.com/signin/v2',
        title: 'Sign in',
        visitCount: 50,
        lastVisitTime: NOW - 1000,
      },
      {
        id: '6',
        url: 'https://www.google.com/search?q=bookmarks',
        title: 'bookmarks - Google Search',
        visitCount: 40,
        lastVisitTime: NOW - 1000,
      },
      {
        id: '7',
        url: 'chrome://extensions',
        title: 'Extensions',
        visitCount: 30,
        lastVisitTime: NOW - 1000,
      },
    ]);

    const getVisits = vi.fn().mockImplementation(async ({ url }: { url: string }) => {
      if (url.includes('week')) {
        return [
          { id: 'a1', visitTime: NOW - 3 * DAY_MS },
          { id: 'a2', visitTime: NOW - 4 * DAY_MS },
        ];
      }
      if (url.includes('day')) {
        return [
          { id: 'b1', visitTime: NOW - 1 * DAY_MS },
          { id: 'b2', visitTime: NOW - 2 * DAY_MS },
          { id: 'b3', visitTime: NOW - 5 * DAY_MS },
        ];
      }
      return [{ id: 'c1', visitTime: NOW - 2 * DAY_MS }];
    });

    const card = await loadTrendingContentCard({
      searchHistory,
      getVisits,
      now: NOW,
    });

    expect(card?.items).toHaveLength(2);
    expect(card?.items[0]).toMatchObject({
      id: 'trending-https://calendar.google.com',
      name: 'Google Calendar',
      url: 'https://calendar.google.com/calendar/u/0/r/day/2026/12/16',
      badge: '5',
      tooltip: '5 visits in the last 10 days',
    });
    expect(card?.items[1]).toMatchObject({
      id: 'trending-https://docs.example.com/guide',
      name: 'docs.example.com',
      badge: '1',
      tooltip: '1 visit in the last 10 days',
    });
  });

  it('falls back to item.visitCount ?? 1 when getVisits is unavailable and applies tie-breakers', async () => {
    const searchHistory = vi.fn().mockResolvedValue([
      {
        id: '1',
        url: 'https://zebra.example.com',
        title: 'Zebra',
        visitCount: 5,
        lastVisitTime: NOW - 2 * DAY_MS,
      },
      {
        id: '2',
        url: 'https://alpha.example.com',
        title: 'Alpha',
        visitCount: 5,
        lastVisitTime: NOW - 2 * DAY_MS, // Same count & timestamp -> title ascending
      },
      {
        id: '3',
        url: 'https://recent.example.com',
        title: 'Recent',
        visitCount: 5,
        lastVisitTime: NOW - 1 * DAY_MS, // Same count, more recent -> comes first
      },
      {
        id: '4',
        url: 'https://default-count.example.com',
        title: 'Default Count',
        lastVisitTime: NOW - 3 * DAY_MS, // Missing visitCount -> falls back to 1
      },
    ]);

    const card = await loadTrendingContentCard({
      searchHistory,
      now: NOW,
      limit: 10,
    });

    expect(card?.items.map((item) => [item.name, item.badge])).toEqual([
      ['Recent', '5'],
      ['Alpha', '5'],
      ['Zebra', '5'],
      ['Default Count', '1'],
    ]);
  });

  it('clamps limit to [1, 25] and returns null when no items qualify', async () => {
    const manyItems = Array.from({ length: 30 }, (_, index) => ({
      id: String(index),
      url: `https://site-${index}.example.com`,
      title: `Site ${index}`,
      visitCount: 30 - index,
      lastVisitTime: NOW - index * 1000,
    }));

    const cardAtMax = await loadTrendingContentCard({
      searchHistory: vi.fn().mockResolvedValue(manyItems),
      now: NOW,
      limit: 100,
    });
    expect(cardAtMax?.items).toHaveLength(25);

    const cardAtMin = await loadTrendingContentCard({
      searchHistory: vi.fn().mockResolvedValue(manyItems),
      now: NOW,
      limit: 0,
    });
    expect(cardAtMin?.items).toHaveLength(1);

    const emptyCard = await loadTrendingContentCard({
      searchHistory: vi.fn().mockResolvedValue([]),
      now: NOW,
    });
    expect(emptyCard).toBeNull();
  });

  it('caps candidates at MAX_HISTORY_CANDIDATES and queries getVisits in bounded batches', async () => {
    const totalItems = MAX_HISTORY_CANDIDATES + 40;
    const historyItems = Array.from({ length: totalItems }, (_, index) => ({
      id: String(index),
      url: `https://batch-${index}.example.com`,
      title: `Batch ${index}`,
      visitCount: index + 1,
      lastVisitTime: NOW - (totalItems - index) * 1000,
    }));

    let inFlight = 0;
    let maxInFlight = 0;
    const getVisits = vi.fn().mockImplementation(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      return [{ id: 'v', visitTime: NOW - 1000 }];
    });

    const card = await loadTrendingContentCard({
      searchHistory: vi.fn().mockResolvedValue(historyItems),
      getVisits,
      now: NOW,
      limit: 5,
    });

    expect(getVisits).toHaveBeenCalledTimes(MAX_HISTORY_CANDIDATES);
    expect(maxInFlight).toBeLessThanOrEqual(GET_VISITS_BATCH_SIZE);
    expect(card?.items).toHaveLength(5);
    // Highest lifetime visitCount items were prioritized while lowest-count items were excluded
    const queriedUrls = new Set(getVisits.mock.calls.map(([details]) => details.url));
    expect(queriedUrls.has(`https://batch-${totalItems - 1}.example.com`)).toBe(true);
    expect(queriedUrls.has('https://batch-0.example.com')).toBe(false);
  });

  it('uses browser.history from getBrowserInstance when searchHistory is not provided', async () => {
    const search = vi.fn().mockResolvedValue([
      {
        id: '1',
        url: 'https://github.com/org/repo',
        title: 'org/repo - GitHub',
        visitCount: 12,
        lastVisitTime: NOW - 1000,
      },
    ]);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      history: {
        search,
      },
    } as unknown as typeof chrome);

    const card = await loadTrendingContentCard({ now: NOW, limit: 5 });

    expect(search).toHaveBeenCalledOnce();
    expect(card?.items).toHaveLength(1);
    expect(card?.items[0]).toMatchObject({
      name: 'org/repo',
      badge: '12',
      icon: 'chrome-extension://test-id/_favicon/?pageUrl=https%3A%2F%2Fgithub.com%2Forg%2Frepo&size=32',
    });
  });

  it('uses bookmarked titles, aggregates similar Workday links, and excludes Key Links before slicing to limit', async () => {
    const keyLinksCard: BookmarkCard = {
      id: 'key',
      name: 'Key Links',
      isNested: false,
      items: [
        {
          id: 'k1',
          name: 'Gmail',
          url: 'https://mail.google.com/mail/u/0/',
          icon: 'chrome-extension://test-extension-id/_favicon/?pageUrl=gmail',
        },
      ],
    };
    const hrCard: BookmarkCard = {
      id: 'hr',
      name: 'HR',
      isNested: false,
      items: [
        {
          id: 'b1',
          name: 'Workday Portal',
          url: 'https://www.myworkday.com/deliveryhero/d/home.htmld',
          icon: 'chrome-extension://test-extension-id/_favicon/?pageUrl=workday',
        },
      ],
    };

    const bookmarkLookup = buildBookmarkLookup([keyLinksCard, hrCard]);
    const excludedNormalizedUrls = buildNormalizedUrlSet([keyLinksCard]);

    const searchHistory = vi.fn().mockResolvedValue([
      {
        id: '1',
        url: 'https://mail.google.com/mail/u/0/#inbox', // Matches Key Link -> excluded
        title: 'Inbox (4) - user@example.com - Gmail',
        visitCount: 99,
        lastVisitTime: NOW - 1000,
      },
      {
        id: '2',
        url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
        title: 'Submit Time Off - Workday',
        visitCount: 3,
        lastVisitTime: NOW - 2000,
      },
      {
        id: '3',
        url: 'https://wd3.myworkday.com/deliveryhero/d/inst/15$158872/rel-task/2998$21162.htmld',
        title: 'My Team - Workday',
        visitCount: 4,
        lastVisitTime: NOW - 1500,
      },
      {
        id: '4',
        url: 'https://docs.example.com/rfc',
        title: 'RFC Doc - Docs',
        visitCount: 5,
        lastVisitTime: NOW - 3000,
      },
    ]);

    const getVisits = vi.fn().mockImplementation(async ({ url }: { url: string }) => {
      if (url.includes('1422')) {
        return [
          { id: 'w1', visitTime: NOW - 2000 },
          { id: 'w2', visitTime: NOW - 4000 },
        ];
      }
      if (url.includes('158872')) {
        return [
          { id: 'w3', visitTime: NOW - 1500 },
          { id: 'w4', visitTime: NOW - 2500 },
          { id: 'w5', visitTime: NOW - 3500 },
        ];
      }
      return [{ id: 'd1', visitTime: NOW - 3000 }];
    });

    const card = await loadTrendingContentCard({
      searchHistory,
      getVisits,
      now: NOW,
      limit: 2,
      bookmarkLookup,
      excludedNormalizedUrls,
    });

    // Key Link was filtered out before getVisits and before slicing to limit=2
    expect(getVisits).not.toHaveBeenCalledWith({ url: 'https://mail.google.com/mail/u/0/#inbox' });
    expect(card?.items).toHaveLength(2);
    expect(card?.items[0]).toMatchObject({
      id: 'trending-https://myworkday.com/deliveryhero',
      name: 'Workday Portal',
      icon: 'chrome-extension://test-extension-id/_favicon/?pageUrl=workday',
      badge: '5',
    });
    expect(card?.items[1]).toMatchObject({
      id: 'trending-https://docs.example.com/rfc',
      name: 'RFC Doc',
      badge: '1',
    });
  });
});

describe('insertTrendingCard', () => {
  const keyLinksCard: BookmarkCard = {
    id: '1',
    name: 'Bookmarks Bar',
    isNested: false,
    items: [{ id: 'k1', name: 'Mail', url: 'https://mail.example.com', icon: '' }],
  };
  const workCard: BookmarkCard = {
    id: '2',
    name: 'Work',
    isNested: false,
    items: [{ id: 'w1', name: 'Jira', url: 'https://jira.example.com', icon: '' }],
  };
  const recentlyClosedCard: BookmarkCard = {
    id: 'recently-closed',
    name: 'Recently Closed',
    isNested: false,
    isVirtual: true,
    items: [{ id: 'r1', name: 'Tab', url: 'https://tab.example.com', icon: '' }],
  };
  const trendingCard: BookmarkCard = {
    id: TRENDING_CARD_ID,
    name: TRENDING_CARD_NAME,
    isNested: false,
    isVirtual: true,
    items: [{ id: 't1', name: 'Top', url: 'https://top.example.com', icon: '', badge: '9' }],
  };

  it('inserts Trending Content at index 1 immediately after Key Links on Main space only', () => {
    const spaces: BookmarkSpace[] = [
      {
        id: 'main',
        name: 'Main',
        isMain: true,
        cards: [keyLinksCard, workCard, recentlyClosedCard],
      },
      { id: 'archive', name: 'Archive', isMain: false, cards: [workCard] },
    ];

    const result = insertTrendingCard(spaces, trendingCard);

    expect(result[0]?.cards.map((c) => c.id)).toEqual([
      '1',
      TRENDING_CARD_ID,
      '2',
      'recently-closed',
    ]);
    expect(result[1]?.cards.map((c) => c.id)).toEqual(['2']);
  });

  it('inserts Trending Content at index 0 when Main has no real Key Links card', () => {
    const emptyMainSpaces: BookmarkSpace[] = [
      { id: 'main', name: 'Main', isMain: true, cards: [] },
    ];
    expect(insertTrendingCard(emptyMainSpaces, trendingCard)[0]?.cards.map((c) => c.id)).toEqual([
      TRENDING_CARD_ID,
    ]);

    const virtualOnlySpaces: BookmarkSpace[] = [
      { id: 'main', name: 'Main', isMain: true, cards: [recentlyClosedCard] },
    ];
    expect(insertTrendingCard(virtualOnlySpaces, trendingCard)[0]?.cards.map((c) => c.id)).toEqual([
      TRENDING_CARD_ID,
      'recently-closed',
    ]);
  });

  it('returns spaces untouched when trendingCard is null or spaces is empty', () => {
    const spaces: BookmarkSpace[] = [
      { id: 'main', name: 'Main', isMain: true, cards: [keyLinksCard, workCard] },
    ];

    expect(insertTrendingCard(spaces, null)).toEqual(spaces);
    expect(insertTrendingCard([], trendingCard)).toEqual([]);
  });
});

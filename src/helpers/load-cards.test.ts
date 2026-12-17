import { afterEach, describe, expect, it, vi } from 'vitest';
import sampleCards from '../data/sample-cards.ts';
import * as browserInstance from './browser-instance.ts';
import { loadBookmarkCards, loadBookmarkSpaces } from './load-cards.ts';

describe('loadBookmarkCards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns sample cards when browser bookmarks API is unavailable', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const cards = await loadBookmarkCards();

    expect(cards).toEqual(sampleCards);
  });

  it('loads bookmarks and appends recently closed tabs when available', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bar',
                children: [{ id: '10', title: 'Example', url: 'https://example.com' }],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed: vi.fn().mockResolvedValue([
          {
            lastModified: 1,
            tab: {
              sessionId: 'closed-1',
              title: 'Docs - Example',
              url: 'https://docs.example.com',
            },
          },
        ]),
      },
    } as unknown as typeof chrome);

    const cards = await loadBookmarkCards();

    expect(cards.map((card) => card.name)).toEqual(['Bar', 'Recently Closed']);
  });

  it('preserves real bookmarks if sessions API throws', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bar',
                children: [{ id: '10', title: 'Example', url: 'https://example.com' }],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed: vi.fn().mockRejectedValue(new Error('sessions unavailable')),
      },
    } as unknown as typeof chrome);

    const cards = await loadBookmarkCards();

    expect(cards.map((card) => card.name)).toEqual(['Bar']);
    expect(consoleErrorSpy).toHaveBeenCalledOnce();
  });
});

describe('loadBookmarkSpaces', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns sample cards in Main space when browser bookmarks API is unavailable', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    const spaces = await loadBookmarkSpaces();

    expect(spaces).toEqual([
      {
        id: 'main',
        name: 'Main',
        isMain: true,
        cards: sampleCards,
      },
    ]);
  });

  it('attaches Recently Closed only to Main and keeps secondary spaces separate', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bar',
                children: [
                  { id: '10', title: 'Example', url: 'https://example.com' },
                  {
                    id: '2',
                    parentId: '1',
                    title: '[Archive]',
                    children: [{ id: '20', title: 'Old', url: 'https://old.example.com' }],
                  },
                ],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed: vi.fn().mockResolvedValue([
          {
            lastModified: 1,
            tab: {
              sessionId: 'closed-1',
              title: 'Docs - Example',
              url: 'https://docs.example.com',
            },
          },
        ]),
      },
    } as unknown as typeof chrome);

    const spaces = await loadBookmarkSpaces();

    expect(spaces.map((space) => space.name)).toEqual(['Main', 'Archive']);
    expect(spaces[0]?.cards.map((card) => card.name)).toEqual(['Bar', 'Recently Closed']);
    expect(spaces[1]?.cards.map((card) => card.name)).toEqual(['Archive']);
  });

  it('skips querying sessions and omits Recently Closed when disabled', async () => {
    const getRecentlyClosed = vi.fn().mockResolvedValue([
      {
        lastModified: 1,
        tab: {
          sessionId: 'closed-1',
          title: 'Docs - Example',
          url: 'https://docs.example.com',
        },
      },
    ]);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bar',
                children: [{ id: '10', title: 'Example', url: 'https://example.com' }],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed,
      },
    } as unknown as typeof chrome);

    const spaces = await loadBookmarkSpaces({
      recentlyClosed: { enabled: false, limit: 5 },
    });

    expect(getRecentlyClosed).not.toHaveBeenCalled();
    expect(spaces[0]?.cards.map((card) => card.name)).toEqual(['Bar']);
  });

  it('requests up to 25 raw sessions and applies the configured Recently Closed limit', async () => {
    const getRecentlyClosed = vi.fn().mockResolvedValue([
      {
        lastModified: 100,
        window: { tabs: [] },
      },
      {
        lastModified: 99,
        tab: {
          sessionId: 'chrome-1',
          title: 'Settings',
          url: 'chrome://settings',
        },
      },
      ...Array.from({ length: 10 }, (_, index) => ({
        lastModified: 50 - index,
        tab: {
          sessionId: `closed-${index + 1}`,
          title: `Tab ${index + 1}`,
          url: `https://example.com/${index + 1}`,
        },
      })),
    ]);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bar',
                children: [{ id: '10', title: 'Example', url: 'https://example.com' }],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed,
      },
    } as unknown as typeof chrome);

    const spaces = await loadBookmarkSpaces({
      recentlyClosed: { enabled: true, limit: 7 },
    });

    expect(getRecentlyClosed).toHaveBeenCalledWith({ maxResults: 25 });
    const recentlyClosedCard = spaces[0]?.cards.find((card) => card.id === 'recently-closed');
    expect(recentlyClosedCard?.isVirtual).toBe(true);
    expect(recentlyClosedCard?.items).toHaveLength(7);
    expect(recentlyClosedCard?.items[0]?.url).toBe('https://example.com/1');
    expect(recentlyClosedCard?.items[6]?.url).toBe('https://example.com/7');
  });

  it('uses bookmarked titles across all spaces when resolving Recently Closed items', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      runtime: {
        getURL: (path: string) => `chrome-extension://test-id${path}`,
      },
      bookmarks: {
        getTree: vi.fn().mockResolvedValue([
          {
            id: '0',
            title: '',
            children: [
              {
                id: '1',
                parentId: '0',
                title: 'Bar',
                children: [
                  {
                    id: '10',
                    title: 'Company Workday',
                    url: 'https://www.myworkday.com/deliveryhero/d/home.htmld',
                  },
                  {
                    id: '2',
                    parentId: '1',
                    title: '[Archive]',
                    children: [
                      { id: '20', title: 'Archived Wiki', url: 'https://wiki.example.com/home' },
                    ],
                  },
                ],
              },
            ],
          },
        ]),
      },
      sessions: {
        getRecentlyClosed: vi.fn().mockResolvedValue([
          {
            lastModified: 2,
            tab: {
              sessionId: 'closed-wd',
              title: 'Time Off - Workday',
              url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
            },
          },
          {
            lastModified: 1,
            tab: {
              sessionId: 'closed-wiki',
              title: 'Internal Wiki - Confluence',
              url: 'https://wiki.example.com/home?ref=nav',
            },
          },
        ]),
      },
    } as unknown as typeof chrome);

    const spaces = await loadBookmarkSpaces();
    const recentlyClosedCard = spaces[0]?.cards.find((card) => card.id === 'recently-closed');
    expect(recentlyClosedCard?.items.map((item) => item.name)).toEqual([
      'Company Workday',
      'Archived Wiki',
    ]);
  });
});

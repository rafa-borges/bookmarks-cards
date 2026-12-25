// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestPlatform } from '../test/test-platform.tsx';
import { loadBookmarkCards, loadBookmarkSpaces } from './load-cards.ts';

describe('loadBookmarkCards', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads bookmarks and appends recently closed tabs when available', async () => {
    const { platform } = createTestPlatform({
      seed: {
        bookmarkTree: [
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
        ],
        recentlyClosed: [
          { id: 'closed-1', title: 'Docs - Example', url: 'https://docs.example.com' },
        ],
      },
    });

    const cards = await loadBookmarkCards(platform);

    expect(cards.map((card) => card.name)).toEqual(['Bar', 'Recently Closed']);
  });

  it('preserves real bookmarks if sessions provider throws', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { platform } = createTestPlatform({
      seed: {
        bookmarkTree: [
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
        ],
      },
      overrides: {
        sessions: {
          isAvailable: true,
          getRecentlyClosed: vi.fn().mockRejectedValue(new Error('sessions unavailable')),
          subscribe: () => () => {},
        },
      },
    });

    const cards = await loadBookmarkCards(platform);

    expect(cards.map((card) => card.name)).toEqual(['Bar']);
    expect(consoleErrorSpy).toHaveBeenCalledOnce();
  });
});

describe('loadBookmarkSpaces', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches Recently Closed only to Main and keeps secondary spaces separate', async () => {
    const { platform } = createTestPlatform({
      seed: {
        bookmarkTree: [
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
        ],
        recentlyClosed: [
          { id: 'closed-1', title: 'Docs - Example', url: 'https://docs.example.com' },
        ],
      },
    });

    const spaces = await loadBookmarkSpaces(platform);

    expect(spaces.map((space) => space.name)).toEqual(['Main', 'Archive']);
    expect(spaces[0]?.cards.map((card) => card.name)).toEqual(['Bar', 'Recently Closed']);
    expect(spaces[1]?.cards.map((card) => card.name)).toEqual(['Archive']);
  });

  it('skips querying sessions and omits Recently Closed when disabled', async () => {
    const getRecentlyClosed = vi
      .fn()
      .mockResolvedValue([
        { id: 'closed-1', title: 'Docs - Example', url: 'https://docs.example.com' },
      ]);

    const { platform } = createTestPlatform({
      seed: {
        bookmarkTree: [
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
        ],
      },
      overrides: {
        sessions: {
          isAvailable: true,
          getRecentlyClosed,
          subscribe: () => () => {},
        },
      },
    });

    const spaces = await loadBookmarkSpaces(platform, {
      recentlyClosed: { enabled: false, limit: 5 },
    });

    expect(getRecentlyClosed).not.toHaveBeenCalled();
    expect(spaces[0]?.cards.map((card) => card.name)).toEqual(['Bar']);
  });

  it('requests up to 25 sessions and applies the configured Recently Closed limit', async () => {
    const getRecentlyClosed = vi.fn().mockResolvedValue([
      { id: 'chrome-1', title: 'Settings', url: 'chrome://settings' },
      ...Array.from({ length: 10 }, (_, index) => ({
        id: `closed-${index + 1}`,
        title: `Tab ${index + 1}`,
        url: `https://example.com/${index + 1}`,
      })),
    ]);

    const { platform } = createTestPlatform({
      seed: {
        bookmarkTree: [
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
        ],
      },
      overrides: {
        sessions: {
          isAvailable: true,
          getRecentlyClosed,
          subscribe: () => () => {},
        },
      },
    });

    const spaces = await loadBookmarkSpaces(platform, {
      recentlyClosed: { enabled: true, limit: 7 },
    });

    expect(getRecentlyClosed).toHaveBeenCalledWith(25);
    const recentlyClosedCard = spaces[0]?.cards.find((card) => card.id === 'recently-closed');
    expect(recentlyClosedCard?.isVirtual).toBe(true);
    expect(recentlyClosedCard?.items).toHaveLength(7);
    expect(recentlyClosedCard?.items[0]?.url).toBe('https://example.com/1');
    expect(recentlyClosedCard?.items[6]?.url).toBe('https://example.com/7');
  });

  it('uses bookmarked titles across all spaces when resolving Recently Closed items', async () => {
    const { platform } = createTestPlatform({
      seed: {
        bookmarkTree: [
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
        ],
        recentlyClosed: [
          {
            id: 'closed-wd',
            title: 'Time Off - Workday',
            url: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
          },
          {
            id: 'closed-wiki',
            title: 'Internal Wiki - Confluence',
            url: 'https://wiki.example.com/home?ref=nav',
          },
        ],
      },
    });

    const spaces = await loadBookmarkSpaces(platform);
    const recentlyClosedCard = spaces[0]?.cards.find((card) => card.id === 'recently-closed');
    expect(recentlyClosedCard?.items.map((item) => item.name)).toEqual([
      'Company Workday',
      'Archived Wiki',
    ]);
  });
});

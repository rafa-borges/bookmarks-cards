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
});

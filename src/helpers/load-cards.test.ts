import { afterEach, describe, expect, it, vi } from 'vitest';
import sampleCards from '../data/sample-cards.ts';
import * as browserInstance from './browser-instance.ts';
import { loadBookmarkCards } from './load-cards.ts';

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

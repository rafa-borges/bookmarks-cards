// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';
import { buildSearchIndex, searchBookmarks } from './bookmark-search.ts';

const fixtureSpaces: BookmarkSpace[] = [
  {
    id: 'main',
    name: 'Main',
    isMain: true,
    cards: [
      {
        id: 'key-links',
        name: 'Bookmarks Bar',
        isNested: false,
        items: [
          {
            id: 'k1',
            name: 'Gmail',
            url: 'https://mail.google.com',
            icon: 'chrome-extension://id/_favicon/?pageUrl=https%3A%2F%2Fmail.google.com',
          },
          {
            id: 'k2',
            name: 'Calendar',
            url: 'https://calendar.google.com',
            icon: '',
          },
        ],
      },
      {
        id: 'work',
        name: 'Daily Work',
        isNested: false,
        items: [
          {
            id: 'w1',
            name: 'Sprint Roadmap',
            url: 'https://roadmap.example.com/q4',
            icon: '',
          },
          {
            id: 'w2',
            name: 'Design System Docs',
            url: 'https://design.example.com',
            icon: '',
          },
        ],
      },
      {
        id: 'recent-virtual',
        name: 'Recently Closed',
        isNested: false,
        isVirtual: true,
        items: [
          {
            id: 'v1',
            name: 'Temporary Tab',
            url: 'https://temp.example.com',
            icon: '',
          },
        ],
      },
    ],
  },
  {
    id: 'space-archive',
    name: 'Archive',
    isMain: false,
    cards: [
      {
        id: 'archive-2025',
        name: '2025 Projects',
        isNested: false,
        items: [
          {
            id: 'a1',
            name: 'Legacy Roadmap',
            url: 'https://legacy.example.com',
            icon: '',
          },
          {
            id: 'a2',
            name: 'Portal',
            url: 'https://portal.internal.example.com/roadmap',
            icon: '',
          },
        ],
      },
    ],
  },
];

describe('bookmark-search helpers', () => {
  describe('buildSearchIndex', () => {
    it('indexes all real bookmarks across all spaces, including Key Links, and excludes virtual cards', () => {
      const index = buildSearchIndex(fixtureSpaces);

      expect(index.map((entry) => entry.id)).toEqual(['k1', 'k2', 'w1', 'w2', 'a1', 'a2']);
      expect(index[0]).toEqual({
        id: 'k1',
        name: 'Gmail',
        url: 'https://mail.google.com',
        icon: 'chrome-extension://id/_favicon/?pageUrl=https%3A%2F%2Fmail.google.com',
        cardId: 'key-links',
        cardName: 'Bookmarks Bar',
        spaceId: 'main',
        spaceName: 'Main',
        isMainSpace: true,
      });
      expect(index[4]).toMatchObject({
        id: 'a1',
        cardId: 'archive-2025',
        cardName: '2025 Projects',
        spaceId: 'space-archive',
        spaceName: 'Archive',
        isMainSpace: false,
      });
    });

    it('returns an empty array when there are no spaces', () => {
      expect(buildSearchIndex([])).toEqual([]);
    });
  });

  describe('searchBookmarks', () => {
    it('returns no results for empty or whitespace-only queries', () => {
      const index = buildSearchIndex(fixtureSpaces);

      expect(searchBookmarks(index, '')).toEqual({ results: [], totalMatches: 0 });
      expect(searchBookmarks(index, '   \t\n  ')).toEqual({ results: [], totalMatches: 0 });
    });

    it('matches case-insensitively across name, cardName, secondary spaceName, and url', () => {
      const index = buildSearchIndex(fixtureSpaces);

      expect(searchBookmarks(index, 'GMAIL').results.map((r) => r.id)).toEqual(['k1']);
      expect(searchBookmarks(index, 'daily work').results.map((r) => r.id)).toEqual(['w1', 'w2']);
      expect(searchBookmarks(index, 'archive').results.map((r) => r.id)).toEqual(['a1', 'a2']);
      expect(searchBookmarks(index, 'internal.example').results.map((r) => r.id)).toEqual(['a2']);
    });

    it('does not match Main bookmarks on the literal spaceName "Main"', () => {
      const index = buildSearchIndex(fixtureSpaces);

      expect(searchBookmarks(index, 'main').results).toEqual([]);
    });

    it('requires every whitespace-separated token to match at least one field', () => {
      const index = buildSearchIndex(fixtureSpaces);

      expect(searchBookmarks(index, 'archive legacy').results.map((r) => r.id)).toEqual(['a1']);
      expect(searchBookmarks(index, 'daily docs').results.map((r) => r.id)).toEqual(['w2']);
      expect(searchBookmarks(index, 'archive gmail').results).toEqual([]);
    });

    it('ranks matches by priority: name prefix > name contains > all tokens in name > card/space > url', () => {
      const rankingSpaces: BookmarkSpace[] = [
        {
          id: 'main',
          name: 'Main',
          isMain: true,
          cards: [
            {
              id: 'c1',
              name: 'Other',
              isNested: false,
              items: [
                {
                  id: 'url-match',
                  name: 'Tracker',
                  url: 'https://example.com/design-docs',
                  icon: '',
                },
                {
                  id: 'all-tokens-in-name',
                  name: 'Docs for Product Design',
                  url: 'https://example.com/1',
                  icon: '',
                },
                {
                  id: 'name-contains',
                  name: 'Team Design Docs Guide',
                  url: 'https://example.com/2',
                  icon: '',
                },
                {
                  id: 'name-prefix',
                  name: 'Design Docs Hub',
                  url: 'https://example.com/3',
                  icon: '',
                },
              ],
            },
            {
              id: 'c2',
              name: 'Design Docs',
              isNested: false,
              items: [
                {
                  id: 'card-match',
                  name: 'Component Guidelines',
                  url: 'https://example.com/4',
                  icon: '',
                },
              ],
            },
          ],
        },
      ];

      const index = buildSearchIndex(rankingSpaces);
      const { results, totalMatches } = searchBookmarks(index, 'design docs');

      expect(totalMatches).toBe(5);
      expect(results.map((r) => r.id)).toEqual([
        'name-prefix',
        'name-contains',
        'all-tokens-in-name',
        'card-match',
        'url-match',
      ]);
    });

    it('breaks ties by preferring Main space first, then original bookmark order', () => {
      const tieSpaces: BookmarkSpace[] = [
        {
          id: 'secondary',
          name: 'Archive',
          isMain: false,
          cards: [
            {
              id: 's-card',
              name: 'Old',
              isNested: false,
              items: [
                { id: 'sec-1', name: 'Status Page A', url: 'https://a.example.com', icon: '' },
                { id: 'sec-2', name: 'Status Page B', url: 'https://b.example.com', icon: '' },
              ],
            },
          ],
        },
        {
          id: 'main',
          name: 'Main',
          isMain: true,
          cards: [
            {
              id: 'm-card',
              name: 'Ops',
              isNested: false,
              items: [
                { id: 'main-1', name: 'Status Page C', url: 'https://c.example.com', icon: '' },
                { id: 'main-2', name: 'Status Page D', url: 'https://d.example.com', icon: '' },
              ],
            },
          ],
        },
      ];

      const index = buildSearchIndex(tieSpaces);
      const { results } = searchBookmarks(index, 'status');

      expect(results.map((r) => r.id)).toEqual(['main-1', 'main-2', 'sec-1', 'sec-2']);
    });

    it('caps returned results to maxResults while reporting full totalMatches', () => {
      const manyItems = Array.from({ length: 20 }, (_, i) => ({
        id: `item-${i + 1}`,
        name: `Bookmark ${i + 1}`,
        url: `https://example.com/${i + 1}`,
        icon: '',
      }));
      const index = buildSearchIndex([
        {
          id: 'main',
          name: 'Main',
          isMain: true,
          cards: [{ id: 'c1', name: 'All', isNested: false, items: manyItems }],
        },
      ]);

      const defaultResult = searchBookmarks(index, 'bookmark');
      expect(defaultResult.results).toHaveLength(15);
      expect(defaultResult.totalMatches).toBe(20);

      const customResult = searchBookmarks(index, 'bookmark', 5);
      expect(customResult.results).toHaveLength(5);
      expect(customResult.totalMatches).toBe(20);
      expect(customResult.results.map((r) => r.id)).toEqual([
        'item-1',
        'item-2',
        'item-3',
        'item-4',
        'item-5',
      ]);
    });
  });
});

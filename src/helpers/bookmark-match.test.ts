// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import {
  buildBookmarkLookup,
  buildNormalizedUrlSet,
  findMatchingBookmark,
  resolveBookmarkedLink,
} from './bookmark-match.ts';

const cards: BookmarkCard[] = [
  {
    id: 'key',
    name: 'Key Links',
    isNested: false,
    items: [
      {
        id: 'b1',
        name: 'Workday',
        url: 'https://www.myworkday.com/deliveryhero/d/home.htmld',
        icon: 'chrome-extension://id/_favicon/?pageUrl=workday',
      },
      {
        id: 'b2',
        name: 'Team Calendar',
        url: 'https://calendar.google.com/calendar/u/0/r',
        icon: 'chrome-extension://id/_favicon/?pageUrl=calendar',
      },
    ],
  },
  {
    id: 'virtual',
    name: 'Recently Closed',
    isNested: false,
    isVirtual: true,
    items: [
      {
        id: 'v1',
        name: 'Ghost Link',
        url: 'https://ghost.example.com',
        icon: '',
      },
    ],
  },
];

describe('bookmark-match', () => {
  it('indexes real bookmarks by canonicalized URL and skips virtual cards', () => {
    const lookup = buildBookmarkLookup(cards);
    const urls = buildNormalizedUrlSet(cards);

    expect(lookup.size).toBe(2);
    expect(urls.has('https://myworkday.com/deliveryhero')).toBe(true);
    expect(urls.has('https://calendar.google.com')).toBe(true);
    expect(urls.has('https://ghost.example.com/')).toBe(false);
  });

  it('matches similar canonicalized URLs and resolves bookmarked title and icon', () => {
    const lookup = buildBookmarkLookup(cards);

    const matched = findMatchingBookmark(
      'https://wd3.myworkday.com/deliveryhero/d/inst/15$158872/rel-task/2998$21162.htmld',
      lookup,
    );
    expect(matched?.name).toBe('Workday');

    const resolvedWorkday = resolveBookmarkedLink(
      'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
      'Time Off Request',
      lookup,
    );
    expect(resolvedWorkday).toMatchObject({
      title: 'Workday',
      icon: 'chrome-extension://id/_favicon/?pageUrl=workday',
    });

    const resolvedUnbookmarked = resolveBookmarkedLink(
      'https://docs.example.com/guide',
      'Guide',
      lookup,
      (url) => `favicon:${url}`,
    );
    expect(resolvedUnbookmarked.title).toBe('Guide');
    expect(resolvedUnbookmarked.bookmark).toBeUndefined();
    expect(resolvedUnbookmarked.icon).toContain('docs.example.com');
  });
});

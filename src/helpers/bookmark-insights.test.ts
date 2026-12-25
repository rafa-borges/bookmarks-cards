// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { analyzeBookmarkInsights, DAY_MS } from './bookmark-insights.ts';

const NOW = 1_750_000_000_000;
const OLD_DATE = NOW - 60 * DAY_MS;
const RECENT_DATE = NOW - 5 * DAY_MS;

const fixtureCards: BookmarkCard[] = [
  {
    id: '1',
    name: 'Key Links',
    isNested: false,
    items: [
      {
        id: 'key-used',
        name: 'Gmail',
        url: 'https://mail.google.com/',
        icon: '',
        dateAdded: OLD_DATE,
        parentId: '1',
        index: 0,
      },
      {
        id: 'key-unused',
        name: 'Unused Key',
        url: 'https://stale-key.example.com',
        icon: '',
        dateAdded: OLD_DATE,
        parentId: '1',
        index: 1,
      },
    ],
  },
  {
    id: '2',
    name: 'Work',
    isNested: false,
    items: [
      {
        id: 'doc-used',
        name: 'Roadmap Doc',
        url: 'https://docs.google.com/document/d/doc123/edit',
        icon: '',
        dateAdded: OLD_DATE,
        parentId: '2',
        index: 0,
      },
      {
        id: 'hub-used',
        name: 'Repo Hub',
        url: 'https://github.com/org/repo',
        icon: '',
        dateAdded: OLD_DATE,
        parentId: '2',
        index: 1,
      },
      {
        id: 'brand-new',
        name: 'Added Yesterday',
        url: 'https://brand-new.example.com',
        icon: '',
        dateAdded: RECENT_DATE,
        parentId: '2',
        index: 2,
      },
      {
        id: 'kept-old',
        name: 'Annual Tax Portal',
        url: 'https://tax.example.com',
        icon: '',
        dateAdded: OLD_DATE,
        parentId: '2',
        index: 3,
      },
      {
        id: 'stale-work',
        name: 'Old Dashboard',
        url: 'https://old-dash.example.com',
        icon: '',
        dateAdded: OLD_DATE - 10 * DAY_MS,
        parentId: '2',
        index: 4,
      },
    ],
  },
  {
    id: 'recently-closed',
    name: 'Recently Closed',
    isNested: false,
    isVirtual: true,
    items: [
      {
        id: 'session-1',
        name: 'Closed Tab',
        url: 'https://never-visited-virtual.example.com',
        icon: '',
      },
    ],
  },
];

describe('analyzeBookmarkInsights', () => {
  it('identifies frequent unbookmarked candidates and filters noise, bookmarks, and dismissed URLs', () => {
    const historyItems: chrome.history.HistoryItem[] = [
      // Should be suggested (aggregates variants of same Google Doc!)
      {
        id: 'h1',
        url: 'https://docs.google.com/document/d/newDoc/edit?tab=t.0',
        title: 'Q3 Plan - Google Docs',
        visitCount: 4,
        lastVisitTime: NOW - 2 * DAY_MS,
      },
      {
        id: 'h2',
        url: 'https://docs.google.com/document/d/newDoc/edit#heading=h.2',
        title: 'Q3 Plan - Google Docs',
        visitCount: 3,
        lastVisitTime: NOW - DAY_MS,
      },
      // Should be excluded: already bookmarked (different query param)
      {
        id: 'h3',
        url: 'https://docs.google.com/document/d/doc123/edit?tab=t.9',
        title: 'Roadmap Doc',
        visitCount: 20,
        lastVisitTime: NOW - DAY_MS,
      },
      // Should be excluded: noise URL
      {
        id: 'h4',
        url: 'http://localhost:3000/callback',
        title: 'Local Dev',
        visitCount: 50,
        lastVisitTime: NOW - DAY_MS,
      },
      // Should be excluded: dismissed by user
      {
        id: 'h5',
        url: 'https://dismissed.example.com',
        title: 'Dismissed Site',
        visitCount: 15,
        lastVisitTime: NOW - DAY_MS,
      },
      // Should be excluded: too few visits (< 5)
      {
        id: 'h6',
        url: 'https://rare.example.com',
        title: 'Rare Site',
        visitCount: 3,
        lastVisitTime: NOW - DAY_MS,
      },
      // Should be excluded: visited > 60d ago
      {
        id: 'h7',
        url: 'https://old-sprint.example.com',
        title: 'Old Sprint',
        visitCount: 12,
        lastVisitTime: NOW - 75 * DAY_MS,
      },
    ];

    const result = analyzeBookmarkInsights({
      cards: fixtureCards,
      historyItems,
      dismissedUrls: new Set(['https://dismissed.example.com/']),
      keptBookmarkIds: new Set(['kept-old']),
      now: NOW,
    });

    expect(result.addCandidates).toHaveLength(1);
    expect(result.addCandidates[0]).toMatchObject({
      normalizedUrl: 'https://docs.google.com/document/d/newDoc',
      title: 'Q3 Plan',
      visitCount: 7,
    });
  });

  it('deduplicates Google Calendar week/day URLs against an existing Calendar key link', () => {
    const calendarCards: BookmarkCard[] = [
      {
        id: '1',
        name: 'Key Links',
        isNested: false,
        items: [
          {
            id: 'cal-key',
            name: 'Calendar',
            url: 'https://calendar.google.com/calendar/u/0/r',
            icon: '',
            dateAdded: OLD_DATE,
          },
        ],
      },
    ];

    const historyItems: chrome.history.HistoryItem[] = [
      {
        id: 'c1',
        url: 'https://calendar.google.com/calendar/u/0/r/week/2026/12/14',
        title: 'Calendar - Week of 14 December',
        visitCount: 15,
        lastVisitTime: NOW - DAY_MS,
      },
      {
        id: 'c2',
        url: 'https://calendar.google.com/calendar/u/0/r/week/2026/12/7',
        title: 'Calendar - Week of 7 December',
        visitCount: 12,
        lastVisitTime: NOW - 5 * DAY_MS,
      },
      {
        id: 'c3',
        url: 'https://calendar.google.com/calendar/u/0/r/day/2026/12/11',
        title: 'Calendar - 11 December',
        visitCount: 8,
        lastVisitTime: NOW - DAY_MS,
      },
    ];

    const result = analyzeBookmarkInsights({
      cards: calendarCards,
      historyItems,
      dismissedUrls: new Set(),
      keptBookmarkIds: new Set(),
      now: NOW,
    });

    expect(result.addCandidates).toHaveLength(0);
    expect(result.cleanupCandidates).toHaveLength(0);
  });

  it('identifies unused bookmarks including Key Links while respecting grace period, Keep list, and hub matches', () => {
    const historyItems: chrome.history.HistoryItem[] = [
      // Credits root bookmark https://mail.google.com/
      {
        id: 'h1',
        url: 'https://mail.google.com/mail/u/0/#inbox',
        visitCount: 10,
        lastVisitTime: NOW - DAY_MS,
      },
      // Credits Google Doc bookmark via canonical doc ID
      {
        id: 'h2',
        url: 'https://docs.google.com/document/d/doc123/edit?tab=t.0',
        visitCount: 2,
        lastVisitTime: NOW - 10 * DAY_MS,
      },
      // Credits hub bookmark https://github.com/org/repo via subpage visit
      {
        id: 'h3',
        url: 'https://github.com/org/repo/pulls',
        visitCount: 4,
        lastVisitTime: NOW - 3 * DAY_MS,
      },
    ];

    const result = analyzeBookmarkInsights({
      cards: fixtureCards,
      historyItems,
      dismissedUrls: new Set(),
      keptBookmarkIds: new Set(['kept-old']),
      now: NOW,
    });

    // Only stale-work (oldest) and key-unused should be flagged!
    // Excludes: key-used, doc-used, hub-used (visited), brand-new (<30d), kept-old (kept), recently-closed (virtual)
    expect(result.cleanupCandidates.map((c) => c.id)).toEqual(['stale-work', 'key-unused']);
    expect(result.unusedBookmarkIds).toEqual(new Set(['stale-work', 'key-unused']));
  });

  it('excludes secondary Space cards from unused cleanup while counting them as already bookmarked for Add suggestions', () => {
    const archivedSpaceCard: BookmarkCard = {
      id: 'archive-folder',
      name: 'Old Job',
      isNested: false,
      items: [
        {
          id: 'archived-visited',
          name: 'Archived Frequently Visited',
          url: 'https://archived-visited.example.com/',
          icon: '',
          dateAdded: OLD_DATE,
          parentId: 'archive-folder',
          index: 0,
        },
        {
          id: 'archived-dormant',
          name: 'Dormant Archived Link',
          url: 'https://archived-dormant.example.com/',
          icon: '',
          dateAdded: OLD_DATE,
          parentId: 'archive-folder',
          index: 1,
        },
      ],
    };

    const historyItems: chrome.history.HistoryItem[] = [
      {
        id: 'h-archived',
        url: 'https://archived-visited.example.com/',
        title: 'Archived Frequently Visited',
        visitCount: 20,
        lastVisitTime: NOW - DAY_MS,
      },
      {
        id: 'h-new',
        url: 'https://brand-new-candidate.example.com/',
        title: 'Fresh Candidate',
        visitCount: 10,
        lastVisitTime: NOW - DAY_MS,
      },
    ];

    const result = analyzeBookmarkInsights({
      cards: fixtureCards,
      allBookmarkedCards: [...fixtureCards, archivedSpaceCard],
      historyItems,
      dismissedUrls: new Set(),
      keptBookmarkIds: new Set(['kept-old']),
      now: NOW,
    });

    // Archived URL already exists in a secondary space -> should NOT appear in Add candidates
    expect(result.addCandidates.map((c) => c.url)).toEqual([
      'https://brand-new-candidate.example.com/',
    ]);

    // Dormant bookmark inside the secondary space -> should NOT appear in Cleanup or unused dimming
    expect(result.unusedBookmarkIds.has('archived-dormant')).toBe(false);
    expect(result.cleanupCandidates.some((c) => c.id === 'archived-dormant')).toBe(false);
  });
});

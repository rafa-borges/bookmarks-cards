// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { bookmarksToCards, bookmarksToSpaces, parseSpaceFolderName } from './bookmarks-to-cards.ts';

describe('bookmarksToCards', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('converts top-level and nested bookmark folders into cards', async () => {
    const tree: chrome.bookmarks.BookmarkTreeNode[] = [
      {
        id: '0',
        title: '',
        syncing: false,
        children: [
          {
            id: '1',
            parentId: '0',
            title: 'Bookmarks Bar',
            syncing: false,
            children: [
              {
                id: '10',
                parentId: '1',
                title: 'Mail',
                url: 'https://mail.example.com',
                syncing: false,
              },
              {
                id: '2',
                parentId: '1',
                title: 'Work',
                syncing: false,
                children: [
                  {
                    id: '20',
                    parentId: '2',
                    title: 'Jira',
                    url: 'https://jira.example.com',
                    syncing: false,
                  },
                  {
                    id: '3',
                    parentId: '2',
                    title: 'Docs',
                    syncing: false,
                    children: [
                      {
                        id: '30',
                        parentId: '3',
                        title: 'Wiki',
                        url: 'https://wiki.example.com',
                        syncing: false,
                      },
                    ],
                  },
                ],
              },
              {
                id: '4',
                parentId: '1',
                title: 'Empty Folder',
                syncing: false,
                children: [],
              },
            ],
          },
        ],
      },
    ];

    const cards = await bookmarksToCards(async () => tree);

    expect(cards).toHaveLength(3);
    expect(cards[0]).toMatchObject({
      id: '1',
      name: 'Bookmarks Bar',
      isNested: false,
    });
    expect(cards[0]?.items[0]).toMatchObject({
      id: '10',
      name: 'Mail',
      url: 'https://mail.example.com',
    });

    expect(cards[1]).toMatchObject({
      id: '2',
      name: 'Work',
      isNested: false,
    });

    expect(cards[2]).toMatchObject({
      id: '3',
      name: 'Work → Docs',
      isNested: true,
    });
    expect(cards[2]?.items[0]?.name).toBe('Wiki');
  });
});

describe('parseSpaceFolderName', () => {
  it('extracts trimmed names from bracketed folder titles and rejects non-space titles', () => {
    expect(parseSpaceFolderName('[Archive]')).toBe('Archive');
    expect(parseSpaceFolderName('  [ Work Projects ]  ')).toBe('Work Projects');
    expect(parseSpaceFolderName('Archive')).toBeNull();
    expect(parseSpaceFolderName('[Archive')).toBeNull();
    expect(parseSpaceFolderName('Archive]')).toBeNull();
    expect(parseSpaceFolderName('[]')).toBeNull();
    expect(parseSpaceFolderName('[   ]')).toBeNull();
  });
});

describe('bookmarksToSpaces', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('extracts top-level [Space] folders into separate spaces and promotes their direct subfolders', async () => {
    const tree: chrome.bookmarks.BookmarkTreeNode[] = [
      {
        id: '0',
        title: '',
        syncing: false,
        children: [
          {
            id: '1',
            parentId: '0',
            title: 'Bookmarks Bar',
            syncing: false,
            children: [
              {
                id: '10',
                parentId: '1',
                title: 'Mail',
                url: 'https://mail.example.com',
                syncing: false,
              },
              {
                id: '2',
                parentId: '1',
                title: 'Active',
                syncing: false,
                children: [
                  {
                    id: '20',
                    parentId: '2',
                    title: 'Board',
                    url: 'https://board.example.com',
                    syncing: false,
                  },
                  {
                    // Bracketed folder nested inside a regular folder should remain a normal nested card
                    id: '21',
                    parentId: '2',
                    title: '[Nested Not Space]',
                    syncing: false,
                    children: [
                      {
                        id: '210',
                        parentId: '21',
                        title: 'Nested Link',
                        url: 'https://nested.example.com',
                        syncing: false,
                      },
                    ],
                  },
                ],
              },
              {
                id: '3',
                parentId: '1',
                title: '[Work]',
                syncing: false,
                children: [],
              },
            ],
          },
          {
            id: '200',
            parentId: '0',
            title: 'Other Bookmarks',
            syncing: false,
            children: [
              {
                id: '300',
                parentId: '200',
                title: '[Archive]',
                syncing: false,
                children: [
                  {
                    id: '301',
                    parentId: '300',
                    title: 'Loose Archived Link',
                    url: 'https://loose.example.com',
                    syncing: false,
                  },
                  {
                    id: '310',
                    parentId: '300',
                    title: 'Old Job',
                    syncing: false,
                    children: [
                      {
                        id: '311',
                        parentId: '310',
                        title: 'Pay Stubs',
                        url: 'https://pay.example.com',
                        syncing: false,
                      },
                      {
                        id: '312',
                        parentId: '310',
                        title: 'Docs',
                        syncing: false,
                        children: [
                          {
                            id: '313',
                            parentId: '312',
                            title: 'Handbook',
                            url: 'https://handbook.example.com',
                            syncing: false,
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ];

    const spaces = await bookmarksToSpaces(async () => tree);

    expect(
      spaces.map((space) => ({ id: space.id, name: space.name, isMain: space.isMain })),
    ).toEqual([
      { id: 'main', name: 'Main', isMain: true },
      { id: '3', name: 'Work', isMain: false },
      { id: '300', name: 'Archive', isMain: false },
    ]);

    // Main contains Bookmarks Bar, Active, and the nested bracketed folder as a normal nested card
    expect(spaces[0]?.cards.map((card) => ({ name: card.name, isNested: card.isNested }))).toEqual([
      { name: 'Bookmarks Bar', isNested: false },
      { name: 'Active', isNested: false },
      { name: 'Active → [Nested Not Space]', isNested: true },
    ]);

    // Empty [Work] space is preserved so the switcher still shows it
    expect(spaces[1]?.cards).toEqual([]);

    // [Archive] has loose bookmarks as a normal card, direct subfolders promoted to non-nested,
    // and sub-subfolders nested under the direct subfolder without "[Archive] → "
    expect(spaces[2]?.cards.map((card) => ({ name: card.name, isNested: card.isNested }))).toEqual([
      { name: 'Archive', isNested: false },
      { name: 'Old Job', isNested: false },
      { name: 'Old Job → Docs', isNested: true },
    ]);
  });
});

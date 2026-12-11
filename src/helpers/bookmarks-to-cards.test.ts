import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { bookmarksToCards } from './bookmarks-to-cards.ts';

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

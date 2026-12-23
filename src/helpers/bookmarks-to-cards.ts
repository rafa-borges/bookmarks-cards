import type { BookmarkNode } from '../platform/types.ts';
import type { BookmarkCard, BookmarkCardItem, BookmarkSpace } from '../types/BookmarkCards.ts';

export const MAIN_SPACE_ID = 'main';
export const MAIN_SPACE_NAME = 'Main';

const SPACE_FOLDER_PATTERN = /^\[(.+)\]$/;
const NOOP_FAVICON = () => '';

export function parseSpaceFolderName(title: string): string | null {
  const match = SPACE_FOLDER_PATTERN.exec(title.trim());
  const parsed = match?.[1]?.trim();
  return parsed ? parsed : null;
}

function extractDirectItems(
  bookmarkNode: BookmarkNode,
  getFaviconUrl: (pageUrl: string) => string,
): BookmarkCardItem[] {
  const items: BookmarkCardItem[] = [];
  for (const bookmark of bookmarkNode.children ?? []) {
    if (bookmark.url) {
      items.push({
        id: bookmark.id,
        name: bookmark.title,
        url: bookmark.url,
        icon: getFaviconUrl(bookmark.url),
        dateAdded: bookmark.dateAdded,
        parentId: bookmark.parentId ?? bookmarkNode.id,
        index: bookmark.index,
      });
    }
  }
  return items;
}

function collectSubtreeCards(
  bookmarkNode: BookmarkNode,
  cards: BookmarkCard[],
  prefix: string,
  isNested: boolean,
  isRootContainer: boolean,
  getFaviconUrl: (pageUrl: string) => string,
  overrideTitle?: string,
): void {
  const children = bookmarkNode.children;
  if (!children) {
    return;
  }

  const cardItems = extractDirectItems(bookmarkNode, getFaviconUrl);
  const title = overrideTitle ?? bookmarkNode.title;

  if (cardItems.length > 0) {
    cards.push({
      id: bookmarkNode.id,
      name: prefix + title,
      items: cardItems,
      isNested,
    });
  }

  for (const childNode of children) {
    if (childNode.children) {
      const nextPrefix = isRootContainer ? prefix : `${prefix}${title} → `;
      const nextIsNested = !isRootContainer;
      collectSubtreeCards(childNode, cards, nextPrefix, nextIsNested, false, getFaviconUrl);
    }
  }
}

export async function bookmarksToSpaces(
  getBookmarksTree: () => Promise<readonly BookmarkNode[]>,
  getFaviconUrl: (pageUrl: string) => string = NOOP_FAVICON,
): Promise<BookmarkSpace[]> {
  const mainCards: BookmarkCard[] = [];
  const secondarySpaces: BookmarkSpace[] = [];
  const bookmarkTreeNodes = await getBookmarksTree();

  for (const topTreeNode of bookmarkTreeNodes) {
    for (const categoryTreeNode of topTreeNode.children ?? []) {
      const children = categoryTreeNode.children;
      if (!children) {
        continue;
      }

      const categoryItems = extractDirectItems(categoryTreeNode, getFaviconUrl);
      if (categoryItems.length > 0) {
        mainCards.push({
          id: categoryTreeNode.id,
          name: categoryTreeNode.title,
          items: categoryItems,
          isNested: false,
        });
      }

      for (const childNode of children) {
        if (!childNode.children) {
          continue;
        }

        const spaceName = parseSpaceFolderName(childNode.title);
        if (spaceName) {
          const spaceCards: BookmarkCard[] = [];
          collectSubtreeCards(childNode, spaceCards, '', false, true, getFaviconUrl, spaceName);
          secondarySpaces.push({
            id: childNode.id,
            name: spaceName,
            isMain: false,
            cards: spaceCards,
          });
        } else {
          collectSubtreeCards(childNode, mainCards, '', false, false, getFaviconUrl);
        }
      }
    }
  }

  return [
    {
      id: MAIN_SPACE_ID,
      name: MAIN_SPACE_NAME,
      isMain: true,
      cards: mainCards,
    },
    ...secondarySpaces,
  ];
}

export async function bookmarksToCards(
  getBookmarksTree: () => Promise<readonly BookmarkNode[]>,
  getFaviconUrl: (pageUrl: string) => string = NOOP_FAVICON,
): Promise<BookmarkCard[]> {
  const spaces = await bookmarksToSpaces(getBookmarksTree, getFaviconUrl);
  return [...(spaces[0]?.cards ?? [])];
}

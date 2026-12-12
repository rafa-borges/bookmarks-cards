import { type BookmarkCard, type BookmarkCardItem, getFaviconUrl } from '../types/BookmarkCards.ts';

export async function bookmarksToCards(
  getBookmarksTree: () => Promise<chrome.bookmarks.BookmarkTreeNode[]>,
): Promise<BookmarkCard[]> {
  const cards: BookmarkCard[] = [];
  const bookmarkTreeNodes = await getBookmarksTree();

  function bookmarkNodeToCard(
    bookmarkNode: chrome.bookmarks.BookmarkTreeNode,
    prefix: string,
    isNested: boolean,
  ): void {
    const children = bookmarkNode.children;
    if (!children) {
      return;
    }

    const cardItems: BookmarkCardItem[] = [];
    for (const bookmark of children) {
      if (bookmark.url) {
        cardItems.push({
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

    if (cardItems.length > 0) {
      cards.push({
        id: bookmarkNode.id,
        name: prefix + bookmarkNode.title,
        items: cardItems,
        isNested,
      });
    }

    for (const childNode of children) {
      if (childNode.children) {
        const nextPrefix =
          bookmarkNode.parentId === '0' ? prefix : `${prefix}${bookmarkNode.title} → `;
        const nextIsNested = bookmarkNode.parentId !== '0';
        bookmarkNodeToCard(childNode, nextPrefix, nextIsNested);
      }
    }
  }

  for (const topTreeNode of bookmarkTreeNodes) {
    for (const categoryTreeNode of topTreeNode.children ?? []) {
      bookmarkNodeToCard(categoryTreeNode, '', false);
    }
  }

  return cards;
}

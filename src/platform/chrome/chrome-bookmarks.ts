import type {
  BookmarkNode,
  BookmarksProvider,
  CreateBookmarkInput,
  Unsubscribe,
} from '../types.ts';
import { subscribeChromeEvents } from './chrome-events.ts';

function toBookmarkNode(node: chrome.bookmarks.BookmarkTreeNode): BookmarkNode {
  return {
    id: node.id,
    title: node.title,
    url: node.url,
    parentId: node.parentId,
    index: node.index,
    dateAdded: node.dateAdded,
    children: node.children ? node.children.map(toBookmarkNode) : undefined,
  };
}

export function createChromeBookmarksProvider(
  getBrowser: () => typeof chrome | undefined,
): BookmarksProvider {
  return {
    async getTree(): Promise<BookmarkNode[]> {
      const browser = getBrowser();
      if (!browser?.bookmarks?.getTree) {
        return [];
      }
      const tree = await browser.bookmarks.getTree();
      return tree.map(toBookmarkNode);
    },

    async create(input: CreateBookmarkInput): Promise<BookmarkNode> {
      const browser = getBrowser();
      if (!browser?.bookmarks?.create) {
        throw new Error('Chrome bookmarks API is unavailable');
      }
      const created = await browser.bookmarks.create({
        parentId: input.parentId,
        index: input.index,
        title: input.title,
        url: input.url,
      });
      return toBookmarkNode(created);
    },

    async remove(id: string): Promise<void> {
      const browser = getBrowser();
      if (!browser?.bookmarks?.remove) {
        return;
      }
      await browser.bookmarks.remove(id);
    },

    subscribe(listener: () => void): Unsubscribe {
      const browser = getBrowser();
      return subscribeChromeEvents(
        [
          browser?.bookmarks?.onCreated,
          browser?.bookmarks?.onRemoved,
          browser?.bookmarks?.onChanged,
          browser?.bookmarks?.onMoved,
          browser?.bookmarks?.onChildrenReordered,
        ],
        listener,
      );
    },
  };
}

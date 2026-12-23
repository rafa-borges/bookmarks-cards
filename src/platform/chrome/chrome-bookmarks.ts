import type {
  BookmarkNode,
  BookmarksProvider,
  CreateBookmarkInput,
  Unsubscribe,
} from '../types.ts';

interface ChromeEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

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
      const candidateEvents: Array<ChromeEventLike | undefined> = [
        browser?.bookmarks?.onCreated,
        browser?.bookmarks?.onRemoved,
        browser?.bookmarks?.onChanged,
        browser?.bookmarks?.onMoved,
        browser?.bookmarks?.onChildrenReordered,
      ];
      const events = candidateEvents.filter((event): event is ChromeEventLike =>
        Boolean(event?.addListener),
      );
      for (const event of events) {
        event.addListener(listener);
      }
      return () => {
        for (const event of events) {
          event.removeListener(listener);
        }
      };
    },
  };
}

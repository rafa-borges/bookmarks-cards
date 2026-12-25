import type {
  BookmarkNode,
  BookmarksProvider,
  ClosedTabRecord,
  CreateBookmarkInput,
  SessionsProvider,
  Unsubscribe,
} from '../types.ts';
import {
  cloneBookmarkTree,
  insertBookmarkIntoTree,
  type MutableBookmarkNode,
  removeBookmarkFromTree,
  type SimulatedRuntimeContext,
} from './simulated-state.ts';

export function createSimulatedBookmarksProvider(ctx: SimulatedRuntimeContext): BookmarksProvider {
  return {
    async getTree(): Promise<BookmarkNode[]> {
      return cloneBookmarkTree(ctx.getState().bookmarkTree);
    },

    async create(input: CreateBookmarkInput): Promise<BookmarkNode> {
      const state = ctx.getState();
      const created: MutableBookmarkNode = {
        id: `sim-bm-${state.nextBookmarkId++}`,
        parentId: input.parentId ?? '1',
        index: input.index,
        title: input.title,
        url: input.url,
        dateAdded: Date.now(),
      };
      const inserted = insertBookmarkIntoTree(state.bookmarkTree, input, created);
      if (!inserted) {
        // Fall back to appending under the first bookmark container
        const rootContainer = state.bookmarkTree[0]?.children?.[0];
        if (rootContainer?.children) {
          rootContainer.children = [
            ...rootContainer.children,
            { ...created, parentId: rootContainer.id },
          ];
        }
      }
      ctx.persistState();
      ctx.notifySet(ctx.bookmarkListeners);
      ctx.emitAction('bookmark-add', 'Added bookmark', input.title || input.url, input.url);
      return created;
    },

    async remove(id: string): Promise<void> {
      const state = ctx.getState();
      const removed = removeBookmarkFromTree(state.bookmarkTree, id);
      if (removed) {
        ctx.persistState();
        ctx.notifySet(ctx.bookmarkListeners);
        ctx.emitAction(
          'bookmark-remove',
          'Removed bookmark',
          removed.title || removed.url || id,
          removed.url,
        );
      }
    },

    subscribe(listener: () => void): Unsubscribe {
      ctx.bookmarkListeners.add(listener);
      return () => {
        ctx.bookmarkListeners.delete(listener);
      };
    },
  };
}

export function createSimulatedSessionsProvider(ctx: SimulatedRuntimeContext): SessionsProvider {
  return {
    isAvailable: true,

    async getRecentlyClosed(maxResults: number): Promise<ClosedTabRecord[]> {
      return ctx
        .getState()
        .recentlyClosed.slice(0, maxResults)
        .map((item) => ({ ...item }));
    },

    subscribe(listener: () => void): Unsubscribe {
      ctx.sessionListeners.add(listener);
      return () => {
        ctx.sessionListeners.delete(listener);
      };
    },
  };
}

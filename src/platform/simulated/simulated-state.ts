import type {
  BookmarkNode,
  ClosedTabRecord,
  CreateBookmarkInput,
  OpenTabRecord,
  PausedSplitPairRecord,
  SplitViewSettingsRecord,
  StorageAreaName,
  StorageChangeMap,
} from '../types.ts';
import type { SimulatedHistoryEntry, SimulatedScenarioId } from './scenarios.ts';

export type SimulatedNavigationMode = 'simulated' | 'real';
export type SimulatedPersistenceMode = 'memory' | 'localStorage';

export type SimulatedActionKind =
  | 'open-link'
  | 'open-group'
  | 'switch-tab'
  | 'close-tab'
  | 'bookmark-add'
  | 'bookmark-remove'
  | 'permission-change'
  | 'split-view'
  | 'history-visit'
  | 'reset';

export interface SimulatedActionEvent {
  readonly id: number;
  readonly kind: SimulatedActionKind;
  readonly title: string;
  readonly detail: string;
  readonly url?: string;
  readonly timestamp: number;
}

export interface MutableBookmarkNode {
  id: string;
  title: string;
  url?: string;
  parentId?: string;
  index?: number;
  dateAdded?: number;
  children?: MutableBookmarkNode[];
}

export interface PersistedSimulatedState {
  bookmarkTree: MutableBookmarkNode[];
  openTabs: OpenTabRecord[];
  recentlyClosed: ClosedTabRecord[];
  history: SimulatedHistoryEntry[];
  hasHistoryPermission: boolean;
  splitViewSupported: boolean;
  splitViewSettings: SplitViewSettingsRecord;
  pausedSplitPairs: PausedSplitPairRecord[];
  nextBookmarkId: number;
  nextTabId: number;
}

export interface SimulatedRuntimeContext {
  readonly scenarioId: SimulatedScenarioId;
  readonly persistence: SimulatedPersistenceMode;
  readonly namespace: string;
  readonly fastCachePrefix: string;
  readonly areaPrefix: (area: StorageAreaName) => string;
  getState: () => PersistedSimulatedState;
  getNavigationMode: () => SimulatedNavigationMode;
  readonly memoryFastCache: Map<string, string>;
  readonly memoryAreas: Record<StorageAreaName, Map<string, unknown>>;
  readonly bookmarkListeners: Set<() => void>;
  readonly sessionListeners: Set<() => void>;
  readonly tabListeners: Set<() => void>;
  readonly permissionListeners: Set<(granted: boolean) => void>;
  readonly historyListeners: Set<() => void>;
  readonly splitViewListeners: Set<() => void>;
  readonly storageListeners: Set<(changes: StorageChangeMap, area: StorageAreaName) => void>;
  readonly fastCacheListeners: Set<(key: string, newValue: string | null) => void>;
  persistState: () => void;
  notifySet: (listeners: Set<() => void>) => void;
  notifyController: () => void;
  emitAction: (
    kind: SimulatedActionKind,
    title: string,
    detail: string,
    url?: string,
  ) => SimulatedActionEvent;
  addSimulatedTab: (url: string, title?: string) => OpenTabRecord;
}

export function cloneBookmarkTree(nodes: readonly BookmarkNode[]): MutableBookmarkNode[] {
  return nodes.map((node) => ({
    ...node,
    children: node.children ? cloneBookmarkTree(node.children) : undefined,
  }));
}

export function insertBookmarkIntoTree(
  nodes: MutableBookmarkNode[],
  input: CreateBookmarkInput,
  newNode: MutableBookmarkNode,
): boolean {
  const targetParentId = input.parentId ?? '1';
  for (const node of nodes) {
    if (node.id === targetParentId && Array.isArray(node.children)) {
      const mutableChildren = [...node.children];
      const insertIndex =
        typeof input.index === 'number' && input.index >= 0 && input.index <= mutableChildren.length
          ? input.index
          : mutableChildren.length;
      mutableChildren.splice(insertIndex, 0, {
        ...newNode,
        parentId: targetParentId,
        index: insertIndex,
      });
      node.children = mutableChildren.map((child, idx) => ({ ...child, index: idx }));
      return true;
    }
    if (node.children && insertBookmarkIntoTree(node.children, input, newNode)) {
      return true;
    }
  }
  return false;
}

export function removeBookmarkFromTree(
  nodes: MutableBookmarkNode[],
  id: string,
): BookmarkNode | null {
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    if (!node) {
      continue;
    }
    if (node.id === id) {
      nodes.splice(index, 1);
      return node;
    }
    if (node.children) {
      const mutableChildren = [...node.children];
      const removed = removeBookmarkFromTree(mutableChildren, id);
      if (removed) {
        node.children = mutableChildren.map((child, idx) => ({ ...child, index: idx }));
        return removed;
      }
    }
  }
  return null;
}

export function formatHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function safeReadLocalStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeWriteLocalStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function safeRemoveLocalStorage(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearNamespaceLocalStorage(prefix: string): void {
  try {
    if (typeof window === 'undefined') {
      return;
    }
    const keysToRemove: string[] = [];
    for (let index = 0; index < window.localStorage.length; index++) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(prefix)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

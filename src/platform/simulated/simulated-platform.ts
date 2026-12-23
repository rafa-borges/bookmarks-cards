import type {
  AppPlatform,
  BookmarkNode,
  ClosedTabRecord,
  CreateBookmarkInput,
  HistoryItemRecord,
  HistoryQuery,
  HistoryVisitRecord,
  OpenGroupOptions,
  OpenLinkOptions,
  OpenTabRecord,
  OpenTabTarget,
  PausedSplitPairRecord,
  SplitViewSettingsRecord,
  StorageAreaName,
  StorageChangeMap,
  Unsubscribe,
} from '../types.ts';
import {
  getSimulatedScenarioSeed,
  type SimulatedHistoryEntry,
  type SimulatedScenarioId,
  type SimulatedScenarioSeed,
} from './scenarios.ts';
import { createSimulatedFaviconResolver } from './simulated-favicons.ts';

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

export interface SimulatedControllerSnapshot {
  readonly scenarioId: SimulatedScenarioId;
  readonly navigationMode: SimulatedNavigationMode;
  readonly hasHistoryPermission: boolean;
  readonly splitViewSupported: boolean;
  readonly splitViewEnabled: boolean;
  readonly openTabs: readonly OpenTabRecord[];
  readonly pausedSplitPairs: readonly PausedSplitPairRecord[];
  readonly recentActions: readonly SimulatedActionEvent[];
}

export interface SimulatedController {
  getSnapshot(): SimulatedControllerSnapshot;
  subscribeController(listener: () => void): Unsubscribe;
  subscribeActions(listener: (event: SimulatedActionEvent) => void): Unsubscribe;
  setNavigationMode(mode: SimulatedNavigationMode): void;
  setHistoryPermission(granted: boolean): void;
  setSplitViewSupported(supported: boolean): void;
  simulateOpenTab(url: string, title?: string): OpenTabRecord;
  simulateCloseTab(tabId?: number): ClosedTabRecord | null;
  simulateVisit(url: string, title: string): void;
  simulateSplitViewPause(): PausedSplitPairRecord | null;
  resetScenario(): void;
}

export interface CreateSimulatedPlatformOptions {
  readonly scenario?: SimulatedScenarioId;
  readonly seed?: Partial<SimulatedScenarioSeed>;
  readonly persistence?: SimulatedPersistenceMode;
  readonly storageNamespace?: string;
  readonly navigationMode?: SimulatedNavigationMode;
  readonly hasHistoryPermission?: boolean;
  readonly now?: number;
}

export interface SimulatedPlatformBundle {
  readonly platform: AppPlatform;
  readonly controller: SimulatedController;
}

interface MutableBookmarkNode {
  id: string;
  title: string;
  url?: string;
  parentId?: string;
  index?: number;
  dateAdded?: number;
  children?: MutableBookmarkNode[];
}

interface PersistedSimulatedState {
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

const MAX_RECENT_ACTIONS = 20;

function cloneBookmarkTree(nodes: readonly BookmarkNode[]): MutableBookmarkNode[] {
  return nodes.map((node) => ({
    ...node,
    children: node.children ? cloneBookmarkTree(node.children) : undefined,
  }));
}

function insertBookmarkIntoTree(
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

function removeBookmarkFromTree(nodes: MutableBookmarkNode[], id: string): BookmarkNode | null {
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

function formatHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function safeReadLocalStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeWriteLocalStorage(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function safeRemoveLocalStorage(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function clearNamespaceLocalStorage(prefix: string): void {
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

export function createSimulatedPlatform(
  options: CreateSimulatedPlatformOptions = {},
): SimulatedPlatformBundle {
  const scenarioId: SimulatedScenarioId = options.scenario ?? 'full';
  const persistence: SimulatedPersistenceMode = options.persistence ?? 'memory';
  const namespace = options.storageNamespace ?? `bc-standalone:${scenarioId}:`;
  const stateKey = `${namespace}__sim_state__`;
  const fastCachePrefix = `${namespace}fast:`;
  const areaPrefix = (area: StorageAreaName) => `${namespace}area:${area}:`;

  const baseSeed = getSimulatedScenarioSeed(scenarioId, options.now);
  const seed: SimulatedScenarioSeed = {
    ...baseSeed,
    ...options.seed,
    hasHistoryPermission:
      options.hasHistoryPermission ??
      options.seed?.hasHistoryPermission ??
      baseSeed.hasHistoryPermission,
  };

  const createInitialState = (): PersistedSimulatedState => ({
    bookmarkTree: cloneBookmarkTree(seed.bookmarkTree),
    openTabs: seed.openTabs.map((tab) => ({ ...tab })),
    recentlyClosed: seed.recentlyClosed.map((item) => ({ ...item })),
    history: seed.history.map((item) => ({ ...item, visitTimes: [...item.visitTimes] })),
    hasHistoryPermission: seed.hasHistoryPermission,
    splitViewSupported: seed.splitViewSupported,
    splitViewSettings: { ...seed.splitViewSettings },
    pausedSplitPairs: seed.pausedSplitPairs.map((pair) => ({ ...pair })),
    nextBookmarkId: 1000,
    nextTabId: 500,
  });

  const loadState = (): PersistedSimulatedState => {
    if (persistence === 'localStorage') {
      const raw = safeReadLocalStorage(stateKey);
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedSimulatedState>;
          if (Array.isArray(parsed.bookmarkTree) && Array.isArray(parsed.openTabs)) {
            const fallback = createInitialState();
            return {
              ...fallback,
              ...parsed,
              hasHistoryPermission:
                options.hasHistoryPermission !== undefined
                  ? options.hasHistoryPermission
                  : typeof parsed.hasHistoryPermission === 'boolean'
                    ? parsed.hasHistoryPermission
                    : fallback.hasHistoryPermission,
            };
          }
        } catch {
          // Fall back to fresh seed
        }
      }
    }
    return createInitialState();
  };

  let state: PersistedSimulatedState = loadState();
  let navigationMode: SimulatedNavigationMode = options.navigationMode ?? 'simulated';

  const memoryFastCache = new Map<string, string>();
  const memoryAreas: Record<StorageAreaName, Map<string, unknown>> = {
    sync: new Map<string, unknown>(),
    local: new Map<string, unknown>(),
    session: new Map<string, unknown>(),
  };

  const seedInitialStorage = () => {
    if (!seed.initialSyncStorage) {
      return;
    }
    for (const [key, value] of Object.entries(seed.initialSyncStorage)) {
      if (persistence === 'localStorage') {
        const storageKey = `${areaPrefix('sync')}${key}`;
        if (safeReadLocalStorage(storageKey) === null) {
          safeWriteLocalStorage(storageKey, JSON.stringify(value));
          if (typeof value === 'string') {
            safeWriteLocalStorage(`${fastCachePrefix}${key}`, value);
          }
        }
      } else {
        memoryAreas.sync.set(key, value);
        if (typeof value === 'string') {
          memoryFastCache.set(key, value);
        }
      }
    }
  };
  seedInitialStorage();

  const bookmarkListeners = new Set<() => void>();
  const sessionListeners = new Set<() => void>();
  const tabListeners = new Set<() => void>();
  const permissionListeners = new Set<(granted: boolean) => void>();
  const historyListeners = new Set<() => void>();
  const splitViewListeners = new Set<() => void>();
  const storageListeners = new Set<(changes: StorageChangeMap, area: StorageAreaName) => void>();
  const fastCacheListeners = new Set<(key: string, newValue: string | null) => void>();
  const controllerListeners = new Set<() => void>();
  const actionListeners = new Set<(event: SimulatedActionEvent) => void>();

  let nextActionId = 1;
  let recentActions: SimulatedActionEvent[] = [];

  const persistState = () => {
    if (persistence === 'localStorage') {
      safeWriteLocalStorage(stateKey, JSON.stringify(state));
    }
  };

  const notifyController = () => {
    for (const listener of controllerListeners) {
      listener();
    }
  };

  const emitAction = (
    kind: SimulatedActionKind,
    title: string,
    detail: string,
    url?: string,
  ): SimulatedActionEvent => {
    const event: SimulatedActionEvent = {
      id: nextActionId++,
      kind,
      title,
      detail,
      url,
      timestamp: Date.now(),
    };
    recentActions = [event, ...recentActions].slice(0, MAX_RECENT_ACTIONS);
    for (const listener of actionListeners) {
      listener(event);
    }
    notifyController();
    return event;
  };

  const notifySet = (listeners: Set<() => void>) => {
    for (const listener of listeners) {
      listener();
    }
  };

  const readAreaValue = (area: StorageAreaName, key: string): unknown => {
    if (persistence === 'localStorage') {
      const raw = safeReadLocalStorage(`${areaPrefix(area)}${key}`);
      if (raw === null) {
        return undefined;
      }
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        return undefined;
      }
    }
    return memoryAreas[area].get(key);
  };

  const writeAreaValue = (area: StorageAreaName, key: string, value: unknown): void => {
    if (persistence === 'localStorage') {
      safeWriteLocalStorage(`${areaPrefix(area)}${key}`, JSON.stringify(value));
    } else {
      memoryAreas[area].set(key, value);
    }
  };

  const addSimulatedTab = (url: string, title?: string): OpenTabRecord => {
    const existing = state.openTabs.find((tab) => tab.url === url);
    if (existing) {
      return existing;
    }
    const created: OpenTabRecord = {
      id: state.nextTabId++,
      windowId: 1,
      url,
      title: title || formatHostLabel(url),
    };
    state.openTabs = [...state.openTabs, created];
    persistState();
    notifySet(tabListeners);
    notifyController();
    return created;
  };

  const favicons = createSimulatedFaviconResolver();

  const platform: AppPlatform = {
    id: `simulated:${scenarioId}`,
    favicons,

    bookmarks: {
      async getTree(): Promise<BookmarkNode[]> {
        return cloneBookmarkTree(state.bookmarkTree);
      },

      async create(input: CreateBookmarkInput): Promise<BookmarkNode> {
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
        persistState();
        notifySet(bookmarkListeners);
        emitAction('bookmark-add', 'Added bookmark', input.title || input.url, input.url);
        return created;
      },

      async remove(id: string): Promise<void> {
        const removed = removeBookmarkFromTree(state.bookmarkTree, id);
        if (removed) {
          persistState();
          notifySet(bookmarkListeners);
          emitAction(
            'bookmark-remove',
            'Removed bookmark',
            removed.title || removed.url || id,
            removed.url,
          );
        }
      },

      subscribe(listener: () => void): Unsubscribe {
        bookmarkListeners.add(listener);
        return () => {
          bookmarkListeners.delete(listener);
        };
      },
    },

    sessions: {
      isAvailable: true,

      async getRecentlyClosed(maxResults: number): Promise<ClosedTabRecord[]> {
        return state.recentlyClosed.slice(0, maxResults).map((item) => ({ ...item }));
      },

      subscribe(listener: () => void): Unsubscribe {
        sessionListeners.add(listener);
        return () => {
          sessionListeners.delete(listener);
        };
      },
    },

    history: {
      isAvailable: true,

      async hasPermission(): Promise<boolean> {
        return state.hasHistoryPermission;
      },

      requestPermission(): Promise<boolean> {
        state.hasHistoryPermission = true;
        persistState();
        for (const listener of permissionListeners) {
          listener(true);
        }
        emitAction(
          'permission-change',
          'History permission granted',
          'Simulated Chrome history access enabled',
        );
        return Promise.resolve(true);
      },

      async revokePermission(): Promise<boolean> {
        state.hasHistoryPermission = false;
        persistState();
        for (const listener of permissionListeners) {
          listener(false);
        }
        emitAction(
          'permission-change',
          'History permission revoked',
          'Simulated Chrome history access disabled',
        );
        return true;
      },

      subscribePermission(listener: (granted: boolean) => void): Unsubscribe {
        permissionListeners.add(listener);
        return () => {
          permissionListeners.delete(listener);
        };
      },

      async search(query: HistoryQuery): Promise<HistoryItemRecord[]> {
        if (!state.hasHistoryPermission) {
          return [];
        }
        const needle = query.text.trim().toLowerCase();
        const startTime = query.startTime ?? 0;
        const maxResults = query.maxResults ?? 1000;

        return state.history
          .filter((item) => {
            if (item.lastVisitTime < startTime) {
              return false;
            }
            if (!needle) {
              return true;
            }
            return (
              item.title.toLowerCase().includes(needle) || item.url.toLowerCase().includes(needle)
            );
          })
          .slice(0, maxResults)
          .map((item) => ({
            id: item.id,
            url: item.url,
            title: item.title,
            visitCount: item.visitCount,
            typedCount: item.typedCount,
            lastVisitTime: item.lastVisitTime,
          }));
      },

      async getVisits(url: string): Promise<HistoryVisitRecord[]> {
        if (!state.hasHistoryPermission) {
          return [];
        }
        const match = state.history.find((item) => item.url === url);
        if (!match) {
          return [];
        }
        return match.visitTimes.map((visitTime) => ({ visitTime }));
      },

      subscribeHistory(listener: () => void): Unsubscribe {
        historyListeners.add(listener);
        return () => {
          historyListeners.delete(listener);
        };
      },
    },

    tabs: {
      get interceptPlainLinkClicks(): boolean {
        return navigationMode === 'simulated';
      },

      async queryOpenTabs(): Promise<{ tabs: OpenTabRecord[]; currentWindowId?: number }> {
        return {
          tabs: state.openTabs.map((tab) => ({ ...tab })),
          currentWindowId: 1,
        };
      },

      subscribe(listener: () => void): Unsubscribe {
        tabListeners.add(listener);
        return () => {
          tabListeners.delete(listener);
        };
      },

      async openLink(url: string, linkOptions?: OpenLinkOptions): Promise<void> {
        const label = linkOptions?.title || formatHostLabel(url);
        if (navigationMode === 'real') {
          emitAction(
            'open-link',
            linkOptions?.newTab ? 'Opened in new tab' : 'Navigating to link',
            label,
            url,
          );
          if (linkOptions?.newTab) {
            window.open(url, '_blank', 'noopener,noreferrer');
          } else {
            window.location.assign(url);
          }
          return;
        }

        addSimulatedTab(url, label);
        emitAction(
          'open-link',
          linkOptions?.newTab ? 'Opened in simulated new tab' : 'Opened simulated tab',
          label,
          url,
        );
      },

      async openGroup(urls: readonly string[], groupOptions?: OpenGroupOptions): Promise<void> {
        if (urls.length === 0) {
          return;
        }
        const groupName = groupOptions?.title ?? 'Card';
        if (navigationMode === 'real') {
          for (const url of urls) {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
          emitAction(
            'open-group',
            `Opened ${urls.length} ${urls.length === 1 ? 'tab' : 'tabs'}`,
            `Opened all links from "${groupName}" in browser tabs`,
          );
          return;
        }

        for (const url of urls) {
          addSimulatedTab(url);
        }
        emitAction(
          'open-group',
          `Opened ${urls.length} ${urls.length === 1 ? 'tab' : 'tabs'} in tab group`,
          `Simulated Chrome tab group for "${groupName}"`,
        );
      },

      async switchToTab(
        target: OpenTabTarget,
        fallbackUrl?: string,
        title?: string,
      ): Promise<void> {
        const match = state.openTabs.find((tab) => tab.id === target.tabId);
        const label =
          title ||
          match?.title ||
          (fallbackUrl ? formatHostLabel(fallbackUrl) : `Tab #${target.tabId}`);
        const url = match?.url ?? fallbackUrl;

        if (navigationMode === 'real' && url) {
          emitAction('switch-tab', 'Opened active link', label, url);
          window.open(url, '_blank', 'noopener,noreferrer');
          return;
        }

        emitAction(
          'switch-tab',
          'Switched to open tab',
          `${label} (Window ${target.windowId})`,
          url,
        );
      },
    },

    storage: {
      readFastCache(key: string): string | null {
        if (persistence === 'localStorage') {
          return safeReadLocalStorage(`${fastCachePrefix}${key}`);
        }
        return memoryFastCache.get(key) ?? null;
      },

      writeFastCache(key: string, value: string): void {
        if (persistence === 'localStorage') {
          safeWriteLocalStorage(`${fastCachePrefix}${key}`, value);
        } else {
          memoryFastCache.set(key, value);
        }
      },

      removeFastCache(key: string): void {
        if (persistence === 'localStorage') {
          safeRemoveLocalStorage(`${fastCachePrefix}${key}`);
        } else {
          memoryFastCache.delete(key);
        }
      },

      async get(
        area: StorageAreaName,
        keys: string | readonly string[],
      ): Promise<Record<string, unknown>> {
        const keyList = Array.isArray(keys) ? keys : [keys as string];
        const result: Record<string, unknown> = {};
        for (const key of keyList) {
          const val = readAreaValue(area, key);
          if (val !== undefined) {
            result[key] = val;
          }
        }
        return result;
      },

      async set(area: StorageAreaName, items: Record<string, unknown>): Promise<void> {
        const changes: StorageChangeMap = {};
        for (const [key, newValue] of Object.entries(items)) {
          const oldValue = readAreaValue(area, key);
          writeAreaValue(area, key, newValue);
          changes[key] = { oldValue, newValue };
        }
        for (const listener of storageListeners) {
          listener(changes, area);
        }
      },

      subscribe(listener: (changes: StorageChangeMap, area: StorageAreaName) => void): Unsubscribe {
        storageListeners.add(listener);
        return () => {
          storageListeners.delete(listener);
        };
      },

      subscribeFastCache(listener: (key: string, newValue: string | null) => void): Unsubscribe {
        fastCacheListeners.add(listener);
        return () => {
          fastCacheListeners.delete(listener);
        };
      },
    },

    splitView: {
      get isSupported(): boolean {
        return state.splitViewSupported;
      },

      async getState() {
        return {
          settings: { ...state.splitViewSettings },
          windowId: 1,
          pausedPairs: state.pausedSplitPairs.map((pair) => ({ ...pair })),
        };
      },

      async setEnabled(enabled: boolean): Promise<void> {
        state.splitViewSettings = { enabled };
        persistState();
        notifySet(splitViewListeners);
        emitAction(
          'split-view',
          enabled ? 'Auto Split View enabled' : 'Auto Split View disabled',
          enabled
            ? 'Narrow windows will pause active split views'
            : 'Paused pairs remain manageable',
        );
      },

      async restorePair(_windowId: number, pairId: string): Promise<void> {
        const pair = state.pausedSplitPairs.find((candidate) => candidate.id === pairId);
        state.pausedSplitPairs = state.pausedSplitPairs.filter(
          (candidate) => candidate.id !== pairId,
        );
        persistState();
        notifySet(splitViewListeners);
        if (pair) {
          emitAction('split-view', 'Restored split view', `${pair.leftTitle} ⇄ ${pair.rightTitle}`);
        }
      },

      async dismissPair(pairId: string): Promise<void> {
        const pair = state.pausedSplitPairs.find((candidate) => candidate.id === pairId);
        state.pausedSplitPairs = state.pausedSplitPairs.filter(
          (candidate) => candidate.id !== pairId,
        );
        persistState();
        notifySet(splitViewListeners);
        if (pair) {
          emitAction(
            'split-view',
            'Dismissed paused split view',
            `${pair.leftTitle} ⇄ ${pair.rightTitle}`,
          );
        }
      },

      subscribe(listener: () => void): Unsubscribe {
        splitViewListeners.add(listener);
        return () => {
          splitViewListeners.delete(listener);
        };
      },
    },
  };

  const controller: SimulatedController = {
    getSnapshot(): SimulatedControllerSnapshot {
      return {
        scenarioId,
        navigationMode,
        hasHistoryPermission: state.hasHistoryPermission,
        splitViewSupported: state.splitViewSupported,
        splitViewEnabled: state.splitViewSettings.enabled,
        openTabs: state.openTabs.map((tab) => ({ ...tab })),
        pausedSplitPairs: state.pausedSplitPairs.map((pair) => ({ ...pair })),
        recentActions: [...recentActions],
      };
    },

    subscribeController(listener: () => void): Unsubscribe {
      controllerListeners.add(listener);
      return () => {
        controllerListeners.delete(listener);
      };
    },

    subscribeActions(listener: (event: SimulatedActionEvent) => void): Unsubscribe {
      actionListeners.add(listener);
      return () => {
        actionListeners.delete(listener);
      };
    },

    setNavigationMode(mode: SimulatedNavigationMode): void {
      if (navigationMode === mode) {
        return;
      }
      navigationMode = mode;
      notifyController();
    },

    setHistoryPermission(granted: boolean): void {
      state.hasHistoryPermission = granted;
      persistState();
      for (const listener of permissionListeners) {
        listener(granted);
      }
      emitAction(
        'permission-change',
        granted ? 'History permission granted' : 'History permission revoked',
        granted ? 'Trending Content & Insights enabled' : 'History-based features disabled',
      );
    },

    setSplitViewSupported(supported: boolean): void {
      state.splitViewSupported = supported;
      persistState();
      notifySet(splitViewListeners);
      notifyController();
    },

    simulateOpenTab(url: string, title?: string): OpenTabRecord {
      const tab = addSimulatedTab(url, title);
      emitAction('open-link', 'Simulated tab opened', tab.title ?? url, url);
      return tab;
    },

    simulateCloseTab(tabId?: number): ClosedTabRecord | null {
      const target =
        tabId !== undefined
          ? state.openTabs.find((tab) => tab.id === tabId)
          : state.openTabs[state.openTabs.length - 1];
      if (!target?.url) {
        return null;
      }

      state.openTabs = state.openTabs.filter((tab) => tab.id !== target.id);
      const closedRecord: ClosedTabRecord = {
        id: `sim-closed-${Date.now()}-${target.id}`,
        title: target.title || formatHostLabel(target.url),
        url: target.url,
      };
      state.recentlyClosed = [closedRecord, ...state.recentlyClosed].slice(0, 20);
      persistState();
      notifySet(tabListeners);
      notifySet(sessionListeners);
      emitAction(
        'close-tab',
        'Closed simulated tab',
        `"${closedRecord.title}" moved to Recently Closed`,
        closedRecord.url,
      );
      return closedRecord;
    },

    simulateVisit(url: string, title: string): void {
      const now = Date.now();
      const existing = state.history.find((item) => item.url === url);
      if (existing) {
        state.history = state.history.map((item) =>
          item.url === url
            ? {
                ...item,
                title: title || item.title,
                visitCount: item.visitCount + 1,
                lastVisitTime: now,
                visitTimes: [now, ...item.visitTimes],
              }
            : item,
        );
      } else {
        state.history = [
          {
            id: `sim-hist-${now}`,
            url,
            title,
            visitCount: 1,
            lastVisitTime: now,
            visitTimes: [now],
          },
          ...state.history,
        ];
      }
      persistState();
      notifySet(historyListeners);
      emitAction('history-visit', 'Recorded simulated visit', title || formatHostLabel(url), url);
    },

    simulateSplitViewPause(): PausedSplitPairRecord | null {
      const pairIndex = state.pausedSplitPairs.length;
      const first = state.openTabs[pairIndex * 2] ?? {
        id: 700 + pairIndex * 2,
        windowId: 1,
        title: 'GitHub',
        url: 'https://github.com/pulls',
      };
      const second = state.openTabs[pairIndex * 2 + 1] ?? {
        id: 701 + pairIndex * 2,
        windowId: 1,
        title: 'Notion Roadmap',
        url: 'https://www.notion.so/acme/roadmap',
      };
      const id = `${first.id}:${second.id}`;
      if (state.pausedSplitPairs.some((pair) => pair.id === id)) {
        return null;
      }
      const created: PausedSplitPairRecord = {
        id,
        windowId: 1,
        leftTabId: first.id,
        rightTabId: second.id,
        leftTitle: first.title || formatHostLabel(first.url ?? ''),
        rightTitle: second.title || formatHostLabel(second.url ?? ''),
        leftUrl: first.url,
        rightUrl: second.url,
        pausedAt: Date.now(),
      };
      state.splitViewSupported = true;
      state.splitViewSettings = { enabled: true };
      state.pausedSplitPairs = [created, ...state.pausedSplitPairs];
      persistState();
      notifySet(splitViewListeners);
      emitAction(
        'split-view',
        'Simulated narrow window pause',
        `Paused split view: ${created.leftTitle} ⇄ ${created.rightTitle}`,
      );
      return created;
    },

    resetScenario(): void {
      if (persistence === 'localStorage') {
        clearNamespaceLocalStorage(namespace);
      } else {
        memoryFastCache.clear();
        memoryAreas.sync.clear();
        memoryAreas.local.clear();
        memoryAreas.session.clear();
      }
      state = createInitialState();
      seedInitialStorage();
      persistState();
      notifySet(bookmarkListeners);
      notifySet(sessionListeners);
      notifySet(tabListeners);
      for (const listener of permissionListeners) {
        listener(state.hasHistoryPermission);
      }
      notifySet(historyListeners);
      notifySet(splitViewListeners);
      emitAction('reset', 'Reset scenario', `Restored "${seed.label}" defaults`);
    },
  };

  return { platform, controller };
}

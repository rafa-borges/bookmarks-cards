import type {
  AppPlatform,
  ClosedTabRecord,
  OpenTabRecord,
  PausedSplitPairRecord,
  StorageAreaName,
  StorageChangeMap,
  Unsubscribe,
} from '../types.ts';
import {
  getSimulatedScenarioSeed,
  type SimulatedScenarioId,
  type SimulatedScenarioSeed,
} from './scenarios.ts';
import {
  createSimulatedBookmarksProvider,
  createSimulatedSessionsProvider,
} from './simulated-bookmarks.ts';
import { createSimulatedFaviconResolver } from './simulated-favicons.ts';
import { createSimulatedHistoryProvider } from './simulated-history.ts';
import { createSimulatedSplitViewProvider } from './simulated-split-view.ts';
import {
  clearNamespaceLocalStorage,
  cloneBookmarkTree,
  formatHostLabel,
  type PersistedSimulatedState,
  type SimulatedActionEvent,
  type SimulatedActionKind,
  type SimulatedNavigationMode,
  type SimulatedPersistenceMode,
  type SimulatedRuntimeContext,
  safeReadLocalStorage,
  safeWriteLocalStorage,
} from './simulated-state.ts';
import { createSimulatedStorageProvider } from './simulated-storage.ts';
import { createSimulatedTabsProvider } from './simulated-tabs.ts';

export type {
  SimulatedActionEvent,
  SimulatedActionKind,
  SimulatedNavigationMode,
  SimulatedPersistenceMode,
};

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

const MAX_RECENT_ACTIONS = 20;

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

  const ctx: SimulatedRuntimeContext = {
    scenarioId,
    persistence,
    namespace,
    fastCachePrefix,
    areaPrefix,
    getState: () => state,
    getNavigationMode: () => navigationMode,
    memoryFastCache,
    memoryAreas,
    bookmarkListeners,
    sessionListeners,
    tabListeners,
    permissionListeners,
    historyListeners,
    splitViewListeners,
    storageListeners,
    fastCacheListeners,
    persistState,
    notifySet,
    notifyController,
    emitAction,
    addSimulatedTab,
  };

  const platform: AppPlatform = {
    id: `simulated:${scenarioId}`,
    favicons: createSimulatedFaviconResolver(),
    bookmarks: createSimulatedBookmarksProvider(ctx),
    sessions: createSimulatedSessionsProvider(ctx),
    history: createSimulatedHistoryProvider(ctx),
    tabs: createSimulatedTabsProvider(ctx),
    storage: createSimulatedStorageProvider(ctx),
    splitView: createSimulatedSplitViewProvider(ctx),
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

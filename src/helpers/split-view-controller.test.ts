// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import {
  classifyWindowWidth,
  extractActiveSplitPairs,
  formatShortTabLabel,
  SPLIT_VIEW_HYSTERESIS_PX,
  SPLIT_VIEW_SESSION_KEY,
  SPLIT_VIEW_SETTINGS_KEY,
  SPLIT_VIEW_THRESHOLD_PX,
  type SplitViewSessionState,
  type SplitViewSettings,
} from './split-view.ts';
import {
  cleanupRemovedWindow,
  cleanupTabFromPausedPairs,
  dismissPausedPairById,
  handleWindowBoundsChanged,
  reconcileAllWindows,
  restorePausedPairById,
  syncWindowBuckets,
} from './split-view-controller.ts';

interface MockTab extends Partial<chrome.tabs.Tab> {
  id: number;
  windowId: number;
  index: number;
  title?: string;
  url?: string;
  pinned?: boolean;
  groupId?: number;
  splitViewId?: number;
}

interface MockWindow extends Partial<chrome.windows.Window> {
  id: number;
  width: number;
  type?: chrome.windows.Window['type'];
  state?: chrome.windows.Window['state'];
}

function createMockChrome(options: {
  windows: MockWindow[];
  tabs: MockTab[];
  settings?: Partial<SplitViewSettings>;
  session?: SplitViewSessionState;
}) {
  const localStore: Record<string, unknown> = {};
  const sessionStore: Record<string, unknown> = {};

  if (options.settings) {
    localStore[SPLIT_VIEW_SETTINGS_KEY] = options.settings;
  }
  if (options.session) {
    sessionStore[SPLIT_VIEW_SESSION_KEY] = options.session;
  }

  let nextSplitId = 500;
  const windows = options.windows.map((win) => ({
    type: 'normal' as chrome.windows.Window['type'],
    state: 'normal' as chrome.windows.Window['state'],
    ...win,
  }));
  const tabs: MockTab[] = options.tabs.map((tab) => ({
    pinned: false,
    groupId: -1,
    splitViewId: -1,
    ...tab,
  }));

  const createSplit = vi.fn(async (tabIds: [number, number]) => {
    const [leftId, rightId] = tabIds;
    const left = tabs.find((t) => t.id === leftId);
    const right = tabs.find((t) => t.id === rightId);
    if (!left || !right) {
      throw new Error('Tab not found');
    }
    if (Math.abs(left.index - right.index) !== 1) {
      throw new Error('Tabs must be adjacent');
    }
    const splitId = nextSplitId++;
    left.splitViewId = splitId;
    right.splitViewId = splitId;
    return splitId;
  });

  const unsplit = vi.fn(async (splitViewId: number) => {
    for (const tab of tabs) {
      if (tab.splitViewId === splitViewId) {
        tab.splitViewId = -1;
      }
    }
  });

  const move = vi.fn(async (tabId: number, moveProps: { index: number }) => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab) {
      throw new Error('Tab not found');
    }
    const windowTabs = tabs
      .filter((t) => t.windowId === tab.windowId)
      .sort((a, b) => a.index - b.index);
    const currentPos = windowTabs.findIndex((t) => t.id === tabId);
    if (currentPos >= 0) {
      windowTabs.splice(currentPos, 1);
      windowTabs.splice(moveProps.index, 0, tab);
      windowTabs.forEach((t, idx) => {
        t.index = idx;
      });
    }
    return tab;
  });

  const browser = {
    storage: {
      local: {
        get: vi.fn(async (key: string) => ({ [key]: localStore[key] })),
        set: vi.fn(async (items: Record<string, unknown>) => {
          Object.assign(localStore, items);
        }),
      },
      session: {
        get: vi.fn(async (key: string) => ({ [key]: sessionStore[key] })),
        set: vi.fn(async (items: Record<string, unknown>) => {
          Object.assign(sessionStore, items);
        }),
      },
    },
    windows: {
      getAll: vi.fn(async () => windows),
      get: vi.fn(async (windowId: number) => {
        const win = windows.find((w) => w.id === windowId);
        if (!win) {
          throw new Error('Window not found');
        }
        return win;
      }),
    },
    tabs: {
      SPLIT_VIEW_ID_NONE: -1,
      query: vi.fn(async ({ windowId }: { windowId?: number }) =>
        tabs
          .filter((tab) => windowId === undefined || tab.windowId === windowId)
          .sort((a, b) => a.index - b.index),
      ),
      createSplit,
      unsplit,
      move,
    },
  } as unknown as typeof chrome;

  const setWindowWidth = (windowId: number, width: number) => {
    const target = windows.find((w) => w.id === windowId);
    if (target) {
      target.width = width;
    }
  };

  return {
    browser,
    windows,
    tabs,
    localStore,
    sessionStore,
    createSplit,
    unsplit,
    move,
    setWindowWidth,
  };
}

describe('split-view helpers', () => {
  it('applies hysteresis around 1600px when transitioning from compact back to wide', () => {
    expect(SPLIT_VIEW_THRESHOLD_PX).toBe(1600);
    expect(classifyWindowWidth(1599, 'wide')).toBe('compact');
    expect(classifyWindowWidth(1600, 'wide')).toBe('wide');
    expect(classifyWindowWidth(1600, 'compact')).toBe('compact');
    expect(classifyWindowWidth(1600 + SPLIT_VIEW_HYSTERESIS_PX - 1, 'compact')).toBe('compact');
    expect(classifyWindowWidth(1600 + SPLIT_VIEW_HYSTERESIS_PX, 'compact')).toBe('wide');
  });

  it('extracts active split pairs sorted by tab index', () => {
    const pairs = extractActiveSplitPairs([
      { id: 1, windowId: 10, index: 0, splitViewId: -1 } as chrome.tabs.Tab,
      { id: 3, windowId: 10, index: 2, splitViewId: 42 } as chrome.tabs.Tab,
      { id: 2, windowId: 10, index: 1, splitViewId: 42 } as chrome.tabs.Tab,
    ]);

    expect(pairs).toHaveLength(1);
    expect(pairs[0]?.splitViewId).toBe(42);
    expect(pairs[0]?.leftTab.id).toBe(2);
    expect(pairs[0]?.rightTab.id).toBe(3);
  });

  it('shortens long tab titles to 1-2 clean words', () => {
    expect(formatShortTabLabel('Inbox (1) - user@example.com - Mail')).toBe('Inbox');
    expect(formatShortTabLabel('2027 Mobile Engineering OKRs - Google Docs')).toBe('2027 Mobile');
    expect(formatShortTabLabel('Pintxo Design System | Overview')).toBe('Pintxo Design');
    expect(formatShortTabLabel('Supercalifragilistic Documentation')).toBe('Supercalifragilistic');
  });
});

describe('split-view controller', () => {
  it('auto-unsplits below 1600px and restores when widening back above hysteresis', async () => {
    const mock = createMockChrome({
      windows: [{ id: 1, width: 2200 }],
      tabs: [
        { id: 10, windowId: 1, index: 0, title: 'Docs', splitViewId: 100 },
        { id: 11, windowId: 1, index: 1, title: 'PR #42', splitViewId: 100 },
        { id: 12, windowId: 1, index: 2, title: 'Mail', splitViewId: -1 },
      ],
      settings: { enabled: true },
    });

    await syncWindowBuckets(mock.browser);
    expect(
      (mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState).windowBuckets['1'],
    ).toBe('wide');

    // Undock to 1512px laptop width (< 1600px)
    mock.setWindowWidth(1, 1512);
    const shrinkResult = await handleWindowBoundsChanged(1, mock.browser);

    expect(shrinkResult).toEqual({ action: 'unsplit', count: 1 });
    expect(mock.unsplit).toHaveBeenCalledWith(100);
    expect(mock.tabs[0]?.splitViewId).toBe(-1);
    expect(mock.tabs[1]?.splitViewId).toBe(-1);

    const sessionAfterShrink = mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState;
    expect(sessionAfterShrink.pausedPairs).toHaveLength(1);
    expect(sessionAfterShrink.pausedPairs[0]).toMatchObject({
      windowId: 1,
      leftTabId: 10,
      rightTabId: 11,
      leftTitle: 'Docs',
      rightTitle: 'PR #42',
    });

    // Small resize within hysteresis band (1600 <= 1620 < 1640) should NOT restore yet
    mock.setWindowWidth(1, 1620);
    const hysteresisResult = await handleWindowBoundsChanged(1, mock.browser);
    expect(hysteresisResult).toEqual({ action: 'none', count: 0 });
    expect(mock.createSplit).not.toHaveBeenCalled();

    // Dock back onto external display (>= 1640px)
    mock.setWindowWidth(1, 2048);
    const restoreResult = await handleWindowBoundsChanged(1, mock.browser);
    expect(restoreResult).toEqual({ action: 'restored', count: 1 });
    expect(mock.createSplit).toHaveBeenCalledWith([10, 11]);
    expect(mock.tabs[0]?.splitViewId).toBe(500);
    expect(mock.tabs[1]?.splitViewId).toBe(500);
    expect(
      (mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState).pausedPairs,
    ).toHaveLength(0);
  });

  it('immediately unsplits compact windows when enabling via reconcileAllWindows(force: true)', async () => {
    const mock = createMockChrome({
      windows: [{ id: 1, width: 1512, state: 'maximized' }],
      tabs: [
        { id: 10, windowId: 1, index: 0, title: 'Inbox', splitViewId: 100 },
        { id: 11, windowId: 1, index: 1, title: 'Calendar', splitViewId: 100 },
      ],
      settings: { enabled: true },
      session: { windowBuckets: { '1': 'compact' }, pausedPairs: [] },
    });

    await reconcileAllWindows(mock.browser, { force: true });

    expect(mock.unsplit).toHaveBeenCalledWith(100);
    const session = mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState;
    expect(session.windowBuckets['1']).toBe('compact');
    expect(session.pausedPairs).toHaveLength(1);
  });

  it('preserves manual splits created while already in compact mode', async () => {
    const mock = createMockChrome({
      windows: [{ id: 1, width: 1512 }],
      tabs: [
        { id: 10, windowId: 1, index: 0, title: 'Left', splitViewId: 100 },
        { id: 11, windowId: 1, index: 1, title: 'Right', splitViewId: 100 },
      ],
      settings: { enabled: true },
      session: { windowBuckets: { '1': 'compact' }, pausedPairs: [] },
    });

    mock.setWindowWidth(1, 1440);
    const result = await handleWindowBoundsChanged(1, mock.browser);

    expect(result).toEqual({ action: 'none', count: 0 });
    expect(mock.unsplit).not.toHaveBeenCalled();
  });

  it('ignores minimized windows so minimizing never triggers auto-unsplit', async () => {
    const mock = createMockChrome({
      windows: [{ id: 1, width: 200, state: 'minimized' }],
      tabs: [
        { id: 10, windowId: 1, index: 0, splitViewId: 100 },
        { id: 11, windowId: 1, index: 1, splitViewId: 100 },
      ],
      settings: { enabled: true },
      session: { windowBuckets: { '1': 'wide' }, pausedPairs: [] },
    });

    const result = await handleWindowBoundsChanged(1, mock.browser);
    expect(result).toEqual({ action: 'none', count: 0 });
    expect(mock.unsplit).not.toHaveBeenCalled();
  });

  it('skips non-adjacent tabs on auto-restore, but moves them back together on manual restore', async () => {
    const mock = createMockChrome({
      windows: [{ id: 1, width: 2400 }],
      tabs: [
        { id: 10, windowId: 1, index: 0, title: 'Left' },
        { id: 99, windowId: 1, index: 1, title: 'Middle' },
        { id: 11, windowId: 1, index: 2, title: 'Right' },
      ],
      settings: { enabled: true },
      session: {
        windowBuckets: { '1': 'compact' },
        pausedPairs: [
          {
            id: '10:11',
            windowId: 1,
            leftTabId: 10,
            rightTabId: 11,
            leftTitle: 'Left',
            rightTitle: 'Right',
            pausedAt: 1,
          },
        ],
      },
    });

    const autoResult = await handleWindowBoundsChanged(1, mock.browser);
    expect(autoResult).toEqual({ action: 'none', count: 0 });
    expect(mock.move).not.toHaveBeenCalled();
    expect(mock.createSplit).not.toHaveBeenCalled();

    (mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState).pausedPairs = [
      {
        id: '10:11',
        windowId: 1,
        leftTabId: 10,
        rightTabId: 11,
        leftTitle: 'Left',
        rightTitle: 'Right',
        pausedAt: 1,
      },
    ];
    const manualRestored = await restorePausedPairById(1, '10:11', mock.browser);
    expect(manualRestored).toBe(true);
    expect(mock.move).toHaveBeenCalledWith(11, { index: 1 });
    expect(mock.createSplit).toHaveBeenCalledWith([10, 11]);
  });

  it('cleans up paused pairs when tabs or windows are removed or dismissed', async () => {
    const mock = createMockChrome({
      windows: [{ id: 1, width: 1512 }],
      tabs: [],
      session: {
        windowBuckets: { '1': 'compact', '2': 'compact' },
        pausedPairs: [
          {
            id: '10:11',
            windowId: 1,
            leftTabId: 10,
            rightTabId: 11,
            leftTitle: 'A',
            rightTitle: 'B',
            pausedAt: 1,
          },
          {
            id: '20:21',
            windowId: 1,
            leftTabId: 20,
            rightTabId: 21,
            leftTitle: 'C',
            rightTitle: 'D',
            pausedAt: 2,
          },
          {
            id: '30:31',
            windowId: 2,
            leftTabId: 30,
            rightTabId: 31,
            leftTitle: 'E',
            rightTitle: 'F',
            pausedAt: 3,
          },
        ],
      },
    });

    await cleanupTabFromPausedPairs(11, mock.browser);
    expect(
      (mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState).pausedPairs.map(
        (p) => p.id,
      ),
    ).toEqual(['20:21', '30:31']);

    await dismissPausedPairById('20:21', mock.browser);
    expect(
      (mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState).pausedPairs.map(
        (p) => p.id,
      ),
    ).toEqual(['30:31']);

    await cleanupRemovedWindow(2, mock.browser);
    const finalSession = mock.sessionStore[SPLIT_VIEW_SESSION_KEY] as SplitViewSessionState;
    expect(finalSession.pausedPairs).toEqual([]);
    expect(finalSession.windowBuckets['2']).toBeUndefined();
  });
});

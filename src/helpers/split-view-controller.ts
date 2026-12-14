import { getBrowserInstance } from './browser-instance.ts';
import {
  classifyWindowWidth,
  extractActiveSplitPairs,
  formatTabLabel,
  getSplitViewIdNone,
  getSplitViewTabsApi,
  getTabSplitViewId,
  isSplitViewApiSupported,
  makePausedPairId,
  type PausedSplitPair,
  readSplitViewSession,
  readSplitViewSettings,
  type SplitViewSessionState,
  writeSplitViewSession,
} from './split-view.ts';

let sessionQueue: Promise<unknown> = Promise.resolve();

function serializeSessionTask<T>(task: () => Promise<T>): Promise<T> {
  const next = sessionQueue.then(task, task);
  sessionQueue = next.catch(() => {});
  return next;
}

function isEligibleNormalWindow(
  win: chrome.windows.Window | undefined,
): win is chrome.windows.Window & {
  id: number;
  width: number;
} {
  return Boolean(
    win &&
      typeof win.id === 'number' &&
      win.type === 'normal' &&
      win.state !== 'minimized' &&
      typeof win.width === 'number' &&
      win.width > 0,
  );
}

function canTabsFormSplit(
  leftTab: chrome.tabs.Tab | undefined,
  rightTab: chrome.tabs.Tab | undefined,
  noneValue: number,
): leftTab is chrome.tabs.Tab & { id: number } {
  if (!leftTab || !rightTab || typeof leftTab.id !== 'number' || typeof rightTab.id !== 'number') {
    return false;
  }
  if (leftTab.id === rightTab.id || leftTab.windowId !== rightTab.windowId) {
    return false;
  }
  if (
    getTabSplitViewId(leftTab, noneValue) !== null ||
    getTabSplitViewId(rightTab, noneValue) !== null
  ) {
    return false;
  }
  if (Boolean(leftTab.pinned) !== Boolean(rightTab.pinned)) {
    return false;
  }
  const leftGroup = leftTab.groupId ?? -1;
  const rightGroup = rightTab.groupId ?? -1;
  return leftGroup === rightGroup;
}

async function restorePairInWindow(
  pair: PausedSplitPair,
  tabsById: Map<number, chrome.tabs.Tab>,
  options: { allowMove: boolean },
  browser: typeof chrome,
): Promise<{ restored: boolean; moved: boolean }> {
  const tabsApi = getSplitViewTabsApi(browser);
  if (!tabsApi?.createSplit) {
    return { restored: false, moved: false };
  }

  const noneValue = getSplitViewIdNone(browser);
  const leftTab = tabsById.get(pair.leftTabId);
  const rightTab = tabsById.get(pair.rightTabId);

  if (
    !canTabsFormSplit(leftTab, rightTab, noneValue) ||
    !rightTab ||
    typeof rightTab.id !== 'number'
  ) {
    return { restored: false, moved: false };
  }

  const areAdjacent = Math.abs(leftTab.index - rightTab.index) === 1;
  let moved = false;

  if (!areAdjacent) {
    if (!options.allowMove || !browser.tabs?.move) {
      return { restored: false, moved: false };
    }
    const targetIndex = rightTab.index < leftTab.index ? leftTab.index : leftTab.index + 1;
    await browser.tabs.move(rightTab.id, { index: targetIndex });
    moved = true;
  }

  await tabsApi.createSplit([leftTab.id, rightTab.id]);
  return { restored: true, moved };
}

async function unsplitWindowInternal(
  windowId: number,
  session: SplitViewSessionState,
  browser: typeof chrome,
): Promise<number> {
  const tabsApi = getSplitViewTabsApi(browser);
  if (!tabsApi?.unsplit || !browser.tabs?.query) {
    return 0;
  }

  const noneValue = getSplitViewIdNone(browser);
  const tabs = await browser.tabs.query({ windowId });
  const activePairs = extractActiveSplitPairs(tabs, noneValue);

  if (activePairs.length === 0) {
    return 0;
  }

  const newlyPaused: PausedSplitPair[] = [];
  const pausedTabIds = new Set<number>();

  for (const pair of activePairs) {
    const leftId = pair.leftTab.id;
    const rightId = pair.rightTab.id;
    if (typeof leftId !== 'number' || typeof rightId !== 'number') {
      continue;
    }

    try {
      await tabsApi.unsplit(pair.splitViewId);
      pausedTabIds.add(leftId);
      pausedTabIds.add(rightId);
      newlyPaused.push({
        id: makePausedPairId(leftId, rightId),
        windowId,
        leftTabId: leftId,
        rightTabId: rightId,
        leftTitle: formatTabLabel(pair.leftTab),
        rightTitle: formatTabLabel(pair.rightTab),
        leftUrl: pair.leftTab.url,
        rightUrl: pair.rightTab.url,
        pausedAt: Date.now(),
      });
    } catch (error) {
      console.error('Failed to auto-unsplit tab pair:', error);
    }
  }

  if (newlyPaused.length > 0) {
    const remaining = session.pausedPairs.filter(
      (existing) => !pausedTabIds.has(existing.leftTabId) && !pausedTabIds.has(existing.rightTabId),
    );
    session.pausedPairs = [...remaining, ...newlyPaused];
  }

  return newlyPaused.length;
}

async function restoreWindowPairsInternal(
  windowId: number,
  session: SplitViewSessionState,
  options: { allowMove: boolean; onlyPairId?: string },
  browser: typeof chrome,
): Promise<number> {
  if (!browser.tabs?.query) {
    return 0;
  }

  const targetPairs = session.pausedPairs.filter(
    (pair) =>
      pair.windowId === windowId &&
      (options.onlyPairId === undefined || pair.id === options.onlyPairId),
  );

  if (targetPairs.length === 0) {
    return 0;
  }

  let tabs = await browser.tabs.query({ windowId });
  let tabsById = new Map<number, chrome.tabs.Tab>(
    tabs
      .filter((tab): tab is chrome.tabs.Tab & { id: number } => typeof tab.id === 'number')
      .map((t) => [t.id, t]),
  );

  const sortedPairs = [...targetPairs].sort((a, b) => {
    const aIndex = tabsById.get(a.leftTabId)?.index ?? Number.MAX_SAFE_INTEGER;
    const bIndex = tabsById.get(b.leftTabId)?.index ?? Number.MAX_SAFE_INTEGER;
    return aIndex - bIndex;
  });

  const handledPairIds = new Set<string>();
  let restoredCount = 0;

  for (const pair of sortedPairs) {
    try {
      const result = await restorePairInWindow(
        pair,
        tabsById,
        { allowMove: options.allowMove },
        browser,
      );
      handledPairIds.add(pair.id);
      if (result.restored) {
        restoredCount += 1;
      }
      if (result.moved) {
        tabs = await browser.tabs.query({ windowId });
        tabsById = new Map(
          tabs
            .filter((tab): tab is chrome.tabs.Tab & { id: number } => typeof tab.id === 'number')
            .map((t) => [t.id, t]),
        );
      }
    } catch (error) {
      console.error('Failed to restore paused split view:', error);
      handledPairIds.add(pair.id);
    }
  }

  session.pausedPairs = session.pausedPairs.filter((pair) => !handledPairIds.has(pair.id));
  return restoredCount;
}

async function evaluateWindowInternal(
  win: chrome.windows.Window & { id: number; width: number },
  session: SplitViewSessionState,
  options: { enabled: boolean; force?: boolean },
  browser: typeof chrome,
): Promise<{ action: 'unsplit' | 'restored' | 'none'; count: number }> {
  const key = String(win.id);
  const previousBucket = options.force ? undefined : session.windowBuckets[key];
  const nextBucket = classifyWindowWidth(win.width, previousBucket);
  session.windowBuckets[key] = nextBucket;

  if (!options.enabled) {
    return { action: 'none', count: 0 };
  }

  if (nextBucket === 'compact' && previousBucket !== 'compact') {
    const count = await unsplitWindowInternal(win.id, session, browser);
    return { action: count > 0 ? 'unsplit' : 'none', count };
  }

  if (nextBucket === 'wide' && previousBucket !== 'wide') {
    const count = await restoreWindowPairsInternal(win.id, session, { allowMove: false }, browser);
    return { action: count > 0 ? 'restored' : 'none', count };
  }

  return { action: 'none', count: 0 };
}

/**
 * Seeds or refreshes stored window size buckets without triggering split/unsplit transitions.
 * Prunes closed windows and stale paused pairs.
 */
export function syncWindowBuckets(
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<void> {
  return serializeSessionTask(async () => {
    if (!browser?.windows?.getAll) {
      return;
    }

    const [session, windows] = await Promise.all([
      readSplitViewSession(browser),
      browser.windows.getAll({ windowTypes: ['normal'] }),
    ]);

    const openWindowIds = new Set<number>();
    const nextBuckets: Record<string, 'compact' | 'wide'> = {};

    for (const win of windows) {
      if (typeof win.id !== 'number') {
        continue;
      }
      openWindowIds.add(win.id);
      if (isEligibleNormalWindow(win)) {
        nextBuckets[String(win.id)] = classifyWindowWidth(win.width);
      } else {
        const existingBucket = session.windowBuckets[String(win.id)];
        if (existingBucket) {
          nextBuckets[String(win.id)] = existingBucket;
        }
      }
    }

    const nextPausedPairs = session.pausedPairs.filter((pair) => openWindowIds.has(pair.windowId));

    await writeSplitViewSession(
      {
        windowBuckets: nextBuckets,
        pausedPairs: nextPausedPairs,
      },
      browser,
    );
  });
}

/**
 * Evaluates all open normal windows and prunes closed windows.
 * When `force` is true (e.g. user just toggled auto-unsplit on), immediately applies
 * compact/wide state even for windows that already have a cached bucket.
 */
export function reconcileAllWindows(
  browser: typeof chrome | undefined = getBrowserInstance(),
  options: { force?: boolean } = {},
): Promise<void> {
  return serializeSessionTask(async () => {
    if (!browser?.windows?.getAll) {
      return;
    }

    const [settings, session, windows] = await Promise.all([
      readSplitViewSettings(browser),
      readSplitViewSession(browser),
      browser.windows.getAll({ windowTypes: ['normal'] }),
    ]);

    const canControlSplits = settings.enabled && isSplitViewApiSupported(browser);
    const openWindowIds = new Set<number>();
    const nextSession: SplitViewSessionState = {
      windowBuckets: { ...session.windowBuckets },
      pausedPairs: [...session.pausedPairs],
    };

    for (const win of windows) {
      if (typeof win.id !== 'number') {
        continue;
      }
      openWindowIds.add(win.id);
      if (isEligibleNormalWindow(win)) {
        await evaluateWindowInternal(
          win,
          nextSession,
          { enabled: canControlSplits, force: options.force },
          browser,
        );
      }
    }

    for (const key of Object.keys(nextSession.windowBuckets)) {
      if (!openWindowIds.has(Number(key))) {
        delete nextSession.windowBuckets[key];
      }
    }
    nextSession.pausedPairs = nextSession.pausedPairs.filter((pair) =>
      openWindowIds.has(pair.windowId),
    );

    await writeSplitViewSession(nextSession, browser);
  });
}

/**
 * Evaluates a window after its bounds changed and transitions split views when crossing
 * between wide and compact sizes.
 */
export function handleWindowBoundsChanged(
  windowId: number,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<{ action: 'unsplit' | 'restored' | 'none'; count: number }> {
  return serializeSessionTask(async () => {
    if (!browser || !isSplitViewApiSupported(browser) || !browser.windows?.get) {
      return { action: 'none', count: 0 };
    }

    const [settings, session] = await Promise.all([
      readSplitViewSettings(browser),
      readSplitViewSession(browser),
    ]);

    let win: chrome.windows.Window;
    try {
      win = await browser.windows.get(windowId);
    } catch {
      return { action: 'none', count: 0 };
    }

    if (!isEligibleNormalWindow(win)) {
      return { action: 'none', count: 0 };
    }

    const result = await evaluateWindowInternal(
      win,
      session,
      { enabled: settings.enabled },
      browser,
    );

    await writeSplitViewSession(session, browser);
    return result;
  });
}

export function cleanupRemovedWindow(
  windowId: number,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<void> {
  return serializeSessionTask(async () => {
    if (!browser) {
      return;
    }
    const session = await readSplitViewSession(browser);
    const key = String(windowId);
    const hadBucket = key in session.windowBuckets;
    const nextPausedPairs = session.pausedPairs.filter((pair) => pair.windowId !== windowId);

    if (!hadBucket && nextPausedPairs.length === session.pausedPairs.length) {
      return;
    }

    delete session.windowBuckets[key];
    session.pausedPairs = nextPausedPairs;
    await writeSplitViewSession(session, browser);
  });
}

export function cleanupTabFromPausedPairs(
  tabId: number,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<void> {
  return serializeSessionTask(async () => {
    if (!browser) {
      return;
    }
    const session = await readSplitViewSession(browser);
    const nextPausedPairs = session.pausedPairs.filter(
      (pair) => pair.leftTabId !== tabId && pair.rightTabId !== tabId,
    );
    if (nextPausedPairs.length === session.pausedPairs.length) {
      return;
    }
    session.pausedPairs = nextPausedPairs;
    await writeSplitViewSession(session, browser);
  });
}

export function restorePausedPairById(
  windowId: number,
  pairId: string,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<boolean> {
  return serializeSessionTask(async () => {
    if (!browser || !isSplitViewApiSupported(browser)) {
      return false;
    }
    const session = await readSplitViewSession(browser);
    const count = await restoreWindowPairsInternal(
      windowId,
      session,
      { allowMove: true, onlyPairId: pairId },
      browser,
    );
    await writeSplitViewSession(session, browser);
    return count > 0;
  });
}

export function dismissPausedPairById(
  pairId: string,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<void> {
  return serializeSessionTask(async () => {
    if (!browser) {
      return;
    }
    const session = await readSplitViewSession(browser);
    const nextPausedPairs = session.pausedPairs.filter((pair) => pair.id !== pairId);
    if (nextPausedPairs.length === session.pausedPairs.length) {
      return;
    }
    session.pausedPairs = nextPausedPairs;
    await writeSplitViewSession(session, browser);
  });
}

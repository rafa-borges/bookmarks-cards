import { getBrowserInstance } from './browser-instance.ts';
import {
  DEFAULT_SPLIT_VIEW_SETTINGS,
  EMPTY_SPLIT_VIEW_SESSION,
  type PausedSplitPair,
  SPLIT_VIEW_HYSTERESIS_PX,
  SPLIT_VIEW_ID_NONE,
  SPLIT_VIEW_SESSION_KEY,
  SPLIT_VIEW_SETTINGS_KEY,
  SPLIT_VIEW_THRESHOLD_PX,
  type SplitViewSessionState,
  type SplitViewSettings,
  sanitizeSplitViewSession,
  sanitizeSplitViewSettings,
  type WindowSizeBucket,
} from './split-view-shared.ts';

export {
  classifyWindowWidth,
  DEFAULT_SPLIT_VIEW_SETTINGS,
  EMPTY_SPLIT_VIEW_SESSION,
  formatShortTabLabel,
  isSplitViewRuntimeMessage,
  makePausedPairId,
  type PausedSplitPair,
  SPLIT_VIEW_HYSTERESIS_PX,
  SPLIT_VIEW_ID_NONE,
  SPLIT_VIEW_MESSAGE_TYPE,
  SPLIT_VIEW_SESSION_KEY,
  SPLIT_VIEW_SETTINGS_KEY,
  SPLIT_VIEW_THRESHOLD_PX,
  type SplitViewRuntimeMessage,
  type SplitViewRuntimeResponse,
  type SplitViewSessionState,
  type SplitViewSettings,
  sanitizeSplitViewSession,
  sanitizeSplitViewSettings,
  type WindowSizeBucket,
} from './split-view-shared.ts';

export interface ActiveSplitPair {
  splitViewId: number;
  windowId: number;
  leftTab: chrome.tabs.Tab;
  rightTab: chrome.tabs.Tab;
}

/**
 * Chrome 155+ Tabs Split View API surface not yet declared in @types/chrome.
 */
export interface ChromeTabsWithSplitView {
  SPLIT_VIEW_ID_NONE?: number;
  createSplit?: (tabIds: [number, number]) => Promise<number>;
  unsplit?: (splitViewId: number) => Promise<void>;
}

export function getSplitViewTabsApi(
  browser: typeof chrome | undefined = getBrowserInstance(),
): (typeof chrome.tabs & ChromeTabsWithSplitView) | undefined {
  return browser?.tabs as (typeof chrome.tabs & ChromeTabsWithSplitView) | undefined;
}

export function getSplitViewIdNone(
  browser: typeof chrome | undefined = getBrowserInstance(),
): number {
  const tabsApi = getSplitViewTabsApi(browser);
  return typeof tabsApi?.SPLIT_VIEW_ID_NONE === 'number'
    ? tabsApi.SPLIT_VIEW_ID_NONE
    : SPLIT_VIEW_ID_NONE;
}

export function isSplitViewApiSupported(
  browser: typeof chrome | undefined = getBrowserInstance(),
): boolean {
  const tabsApi = getSplitViewTabsApi(browser);
  return typeof tabsApi?.createSplit === 'function' && typeof tabsApi?.unsplit === 'function';
}

export function getTabSplitViewId(
  tab: chrome.tabs.Tab,
  noneValue: number = SPLIT_VIEW_ID_NONE,
): number | null {
  const splitViewId = tab.splitViewId;
  if (typeof splitViewId !== 'number' || splitViewId === noneValue || splitViewId < 0) {
    return null;
  }
  return splitViewId;
}

export function extractActiveSplitPairs(
  tabs: readonly chrome.tabs.Tab[],
  noneValue: number = SPLIT_VIEW_ID_NONE,
): ActiveSplitPair[] {
  const groups = new Map<number, chrome.tabs.Tab[]>();

  for (const tab of tabs) {
    const splitViewId = getTabSplitViewId(tab, noneValue);
    if (splitViewId === null || typeof tab.id !== 'number') {
      continue;
    }
    const existing = groups.get(splitViewId);
    if (existing) {
      existing.push(tab);
    } else {
      groups.set(splitViewId, [tab]);
    }
  }

  const pairs: ActiveSplitPair[] = [];
  for (const [splitViewId, groupedTabs] of groups) {
    if (groupedTabs.length < 2) {
      continue;
    }
    const sorted = [...groupedTabs].sort((a, b) => a.index - b.index);
    const leftTab = sorted[0];
    const rightTab = sorted[1];
    if (!leftTab || !rightTab) {
      continue;
    }
    pairs.push({
      splitViewId,
      windowId: leftTab.windowId,
      leftTab,
      rightTab,
    });
  }

  pairs.sort((a, b) => a.leftTab.index - b.leftTab.index);
  return pairs;
}

export function formatTabLabel(tab: Pick<chrome.tabs.Tab, 'title' | 'url'>): string {
  const trimmedTitle = tab.title?.trim();
  if (trimmedTitle) {
    return trimmedTitle;
  }
  if (tab.url) {
    try {
      return new URL(tab.url).hostname || tab.url;
    } catch {
      return tab.url;
    }
  }
  return 'Untitled tab';
}

export async function readSplitViewSettings(
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<SplitViewSettings> {
  if (!browser?.storage?.local?.get) {
    return { ...DEFAULT_SPLIT_VIEW_SETTINGS };
  }
  const result = await browser.storage.local.get(SPLIT_VIEW_SETTINGS_KEY);
  return sanitizeSplitViewSettings(result?.[SPLIT_VIEW_SETTINGS_KEY]);
}

export async function writeSplitViewSettings(
  settings: SplitViewSettings,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<void> {
  if (!browser?.storage?.local?.set) {
    return;
  }
  await browser.storage.local.set({
    [SPLIT_VIEW_SETTINGS_KEY]: sanitizeSplitViewSettings(settings),
  });
}

function getSessionStorageArea(
  browser: typeof chrome | undefined,
): chrome.storage.StorageArea | undefined {
  return browser?.storage?.session ?? browser?.storage?.local;
}

export async function readSplitViewSession(
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<SplitViewSessionState> {
  const area = getSessionStorageArea(browser);
  if (!area?.get) {
    return { windowBuckets: {}, pausedPairs: [] };
  }
  const result = await area.get(SPLIT_VIEW_SESSION_KEY);
  return sanitizeSplitViewSession(result?.[SPLIT_VIEW_SESSION_KEY]);
}

export async function writeSplitViewSession(
  session: SplitViewSessionState,
  browser: typeof chrome | undefined = getBrowserInstance(),
): Promise<void> {
  const area = getSessionStorageArea(browser);
  if (!area?.set) {
    return;
  }
  await area.set({
    [SPLIT_VIEW_SESSION_KEY]: sanitizeSplitViewSession(session),
  });
}

// Re-export unused constants type references safely
export type { PausedSplitPair as _PausedSplitPair, WindowSizeBucket as _WindowSizeBucket };

void EMPTY_SPLIT_VIEW_SESSION;
void SPLIT_VIEW_HYSTERESIS_PX;
void SPLIT_VIEW_THRESHOLD_PX;

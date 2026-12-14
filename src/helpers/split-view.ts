import { getBrowserInstance } from './browser-instance.ts';

export const SPLIT_VIEW_SETTINGS_KEY = 'bookmarks-cards-split-view-settings';
export const SPLIT_VIEW_SESSION_KEY = 'bookmarks-cards-split-view-session';

export const SPLIT_VIEW_ID_NONE = -1;
export const SPLIT_VIEW_THRESHOLD_PX = 1600;
export const SPLIT_VIEW_HYSTERESIS_PX = 40;

export interface SplitViewSettings {
  enabled: boolean;
}

export const DEFAULT_SPLIT_VIEW_SETTINGS: SplitViewSettings = {
  enabled: false,
};

export type WindowSizeBucket = 'compact' | 'wide';

export interface PausedSplitPair {
  id: string;
  windowId: number;
  leftTabId: number;
  rightTabId: number;
  leftTitle: string;
  rightTitle: string;
  leftUrl?: string;
  rightUrl?: string;
  pausedAt: number;
}

export interface ActiveSplitPair {
  splitViewId: number;
  windowId: number;
  leftTab: chrome.tabs.Tab;
  rightTab: chrome.tabs.Tab;
}

export interface SplitViewSessionState {
  windowBuckets: Record<string, WindowSizeBucket>;
  pausedPairs: PausedSplitPair[];
}

export const EMPTY_SPLIT_VIEW_SESSION: SplitViewSessionState = {
  windowBuckets: {},
  pausedPairs: [],
};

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

export function sanitizeSplitViewSettings(raw: unknown): SplitViewSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SPLIT_VIEW_SETTINGS };
  }
  const record = raw as Partial<Record<keyof SplitViewSettings, unknown>>;
  return {
    enabled:
      typeof record.enabled === 'boolean' ? record.enabled : DEFAULT_SPLIT_VIEW_SETTINGS.enabled,
  };
}

function isPausedSplitPair(raw: unknown): raw is PausedSplitPair {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const candidate = raw as Partial<PausedSplitPair>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.windowId === 'number' &&
    typeof candidate.leftTabId === 'number' &&
    typeof candidate.rightTabId === 'number' &&
    typeof candidate.leftTitle === 'string' &&
    typeof candidate.rightTitle === 'string' &&
    typeof candidate.pausedAt === 'number'
  );
}

export function sanitizeSplitViewSession(raw: unknown): SplitViewSessionState {
  if (!raw || typeof raw !== 'object') {
    return { windowBuckets: {}, pausedPairs: [] };
  }
  const candidate = raw as Partial<SplitViewSessionState>;
  const windowBuckets: Record<string, WindowSizeBucket> = {};
  if (candidate.windowBuckets && typeof candidate.windowBuckets === 'object') {
    for (const [windowId, bucket] of Object.entries(candidate.windowBuckets)) {
      if (bucket === 'compact' || bucket === 'wide') {
        windowBuckets[windowId] = bucket;
      }
    }
  }
  const pausedPairs = Array.isArray(candidate.pausedPairs)
    ? candidate.pausedPairs.filter(isPausedSplitPair)
    : [];
  return { windowBuckets, pausedPairs };
}

export function classifyWindowWidth(
  width: number,
  previousBucket?: WindowSizeBucket,
  thresholdPx: number = SPLIT_VIEW_THRESHOLD_PX,
): WindowSizeBucket {
  if (previousBucket === 'compact') {
    return width >= thresholdPx + SPLIT_VIEW_HYSTERESIS_PX ? 'wide' : 'compact';
  }
  return width < thresholdPx ? 'compact' : 'wide';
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

const TITLE_SEPARATOR_PATTERN = /\s+(?:-|–|—|\|)\s+/;
const COUNTER_PATTERN = /\(\d+\)/g;

export function formatShortTabLabel(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) {
    return 'Tab';
  }
  const firstSegment = trimmed.split(TITLE_SEPARATOR_PATTERN)[0]?.trim() || trimmed;
  const cleaned = firstSegment.replace(COUNTER_PATTERN, '').replace(/\s+/g, ' ').trim();
  const words = (cleaned || firstSegment).split(' ').filter(Boolean);
  if (words.length <= 1) {
    return words[0] ?? trimmed;
  }
  const firstWord = words[0] ?? '';
  const secondWord = words[1] ?? '';
  if (firstWord.length > 14) {
    return firstWord;
  }
  return `${firstWord} ${secondWord}`;
}

export function makePausedPairId(leftTabId: number, rightTabId: number): string {
  return `${leftTabId}:${rightTabId}`;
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

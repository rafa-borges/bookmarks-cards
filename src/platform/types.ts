export type Unsubscribe = () => void;

export interface BookmarkNode {
  readonly id: string;
  readonly title: string;
  readonly url?: string;
  readonly parentId?: string;
  readonly index?: number;
  readonly dateAdded?: number;
  readonly children?: readonly BookmarkNode[];
}

export interface CreateBookmarkInput {
  readonly parentId?: string;
  readonly index?: number;
  readonly title: string;
  readonly url: string;
}

export interface BookmarksProvider {
  getTree(): Promise<BookmarkNode[]>;
  create(input: CreateBookmarkInput): Promise<BookmarkNode>;
  remove(id: string): Promise<void>;
  subscribe(listener: () => void): Unsubscribe;
}

export interface ClosedTabRecord {
  readonly id: string;
  readonly title: string;
  readonly url: string;
}

export interface SessionsProvider {
  readonly isAvailable: boolean;
  getRecentlyClosed(maxResults: number): Promise<ClosedTabRecord[]>;
  subscribe(listener: () => void): Unsubscribe;
}

export interface HistoryItemRecord {
  readonly id?: string;
  readonly url?: string;
  readonly title?: string;
  readonly visitCount?: number;
  readonly typedCount?: number;
  readonly lastVisitTime?: number;
}

export interface HistoryVisitRecord {
  readonly visitTime?: number;
}

export interface HistoryQuery {
  readonly text: string;
  readonly startTime?: number;
  readonly maxResults?: number;
}

export interface HistoryProvider {
  readonly isAvailable: boolean;
  hasPermission(): Promise<boolean>;
  /**
   * Must invoke chrome.permissions.request synchronously in the Chrome adapter
   * (no await before the native request call).
   */
  requestPermission(): Promise<boolean>;
  revokePermission(): Promise<boolean>;
  subscribePermission(listener: (granted: boolean) => void): Unsubscribe;
  search(query: HistoryQuery): Promise<HistoryItemRecord[]>;
  getVisits?(url: string): Promise<HistoryVisitRecord[]>;
  subscribeHistory(listener: () => void): Unsubscribe;
}

export interface OpenTabRecord {
  readonly id: number;
  readonly windowId: number;
  readonly url?: string;
  readonly pendingUrl?: string;
  readonly title?: string;
}

export interface OpenTabTarget {
  readonly tabId: number;
  readonly windowId: number;
}

export interface OpenLinkOptions {
  readonly newTab?: boolean;
  readonly title?: string;
}

export interface OpenGroupOptions {
  readonly title?: string;
}

export interface TabsProvider {
  /**
   * When true (standalone simulated mode), plain left-clicks on non-open bookmark links
   * are routed through openLink() so the page stays in the simulated session.
   */
  readonly interceptPlainLinkClicks: boolean;
  queryOpenTabs(): Promise<{ tabs: OpenTabRecord[]; currentWindowId?: number }>;
  subscribe(listener: () => void): Unsubscribe;
  openLink(url: string, options?: OpenLinkOptions): Promise<void>;
  openGroup(urls: readonly string[], options?: OpenGroupOptions): Promise<void>;
  switchToTab(target: OpenTabTarget, fallbackUrl?: string, title?: string): Promise<void>;
}

export type StorageAreaName = 'sync' | 'local' | 'session';

export interface StorageChangeValue {
  readonly oldValue?: unknown;
  readonly newValue?: unknown;
}

export type StorageChangeMap = Record<string, StorageChangeValue>;

export interface StorageProvider {
  /**
   * Synchronous fast-path cache (localStorage in Chrome/standalone, Map in memory)
   * used for zero-flash initial paint of theme, font, settings, and banners.
   */
  readFastCache(key: string): string | null;
  writeFastCache(key: string, value: string): void;
  removeFastCache(key: string): void;
  get(area: StorageAreaName, keys: string | readonly string[]): Promise<Record<string, unknown>>;
  set(area: StorageAreaName, items: Record<string, unknown>): Promise<void>;
  subscribe(listener: (changes: StorageChangeMap, area: StorageAreaName) => void): Unsubscribe;
  subscribeFastCache(listener: (key: string, newValue: string | null) => void): Unsubscribe;
}

export interface SplitViewSettingsRecord {
  enabled: boolean;
}

export interface PausedSplitPairRecord {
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

export interface SplitViewStateSnapshot {
  readonly settings: SplitViewSettingsRecord;
  readonly windowId: number | null;
  readonly pausedPairs: readonly PausedSplitPairRecord[];
}

export interface SplitViewProvider {
  readonly isSupported: boolean;
  getState(): Promise<SplitViewStateSnapshot>;
  setEnabled(enabled: boolean): Promise<void>;
  restorePair(windowId: number, pairId: string): Promise<void>;
  dismissPair(pairId: string): Promise<void>;
  subscribe(listener: () => void): Unsubscribe;
}

export interface FaviconResolver {
  getFaviconUrl(pageUrl: string): string;
}

export interface AppPlatform {
  readonly id: string;
  readonly bookmarks: BookmarksProvider;
  readonly sessions: SessionsProvider;
  readonly history: HistoryProvider;
  readonly tabs: TabsProvider;
  readonly storage: StorageProvider;
  readonly splitView: SplitViewProvider;
  readonly favicons: FaviconResolver;
}

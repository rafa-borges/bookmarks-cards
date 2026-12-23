import { getBrowserInstance } from '../../helpers/browser-instance.ts';
import type { AppPlatform } from '../types.ts';
import { createChromeBookmarksProvider } from './chrome-bookmarks.ts';
import { createChromeFaviconResolver } from './chrome-favicons.ts';
import { createChromeHistoryProvider } from './chrome-history.ts';
import { createChromeSessionsProvider } from './chrome-sessions.ts';
import { createChromeSplitViewProvider } from './chrome-split-view.ts';
import { createChromeStorageProvider } from './chrome-storage.ts';
import { createChromeTabsProvider } from './chrome-tabs.ts';

export function createChromePlatform(browserOverride?: typeof chrome): AppPlatform {
  const getBrowser = browserOverride ? () => browserOverride : getBrowserInstance;

  return {
    id: 'chrome',
    bookmarks: createChromeBookmarksProvider(getBrowser),
    sessions: createChromeSessionsProvider(getBrowser),
    history: createChromeHistoryProvider(getBrowser),
    tabs: createChromeTabsProvider(getBrowser),
    storage: createChromeStorageProvider(getBrowser),
    splitView: createChromeSplitViewProvider(getBrowser),
    favicons: createChromeFaviconResolver(getBrowser),
  };
}

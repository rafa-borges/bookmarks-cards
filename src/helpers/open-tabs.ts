import { getBrowserInstance } from './browser-instance.ts';
import { normalizeUrl } from './url-normalize.ts';

export interface OpenTabTarget {
  tabId: number;
  windowId: number;
}

export function buildOpenTabsMap(
  tabs: readonly chrome.tabs.Tab[],
  currentWindowId?: number,
): Map<string, OpenTabTarget> {
  const openTabsByUrl = new Map<string, OpenTabTarget>();

  for (const tab of tabs) {
    if (typeof tab.id !== 'number' || typeof tab.windowId !== 'number') {
      continue;
    }

    const rawUrl = tab.url ?? tab.pendingUrl;
    if (!rawUrl) {
      continue;
    }

    const normalized = normalizeUrl(rawUrl);
    if (!normalized) {
      continue;
    }

    const existing = openTabsByUrl.get(normalized);
    const isInCurrentWindow = currentWindowId !== undefined && tab.windowId === currentWindowId;
    const existingIsInCurrentWindow =
      existing !== undefined &&
      currentWindowId !== undefined &&
      existing.windowId === currentWindowId;

    if (!existing || (isInCurrentWindow && !existingIsInCurrentWindow)) {
      openTabsByUrl.set(normalized, {
        tabId: tab.id,
        windowId: tab.windowId,
      });
    }
  }

  return openTabsByUrl;
}

export function findOpenTabForUrl(
  rawUrl: string,
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>,
): OpenTabTarget | undefined {
  if (!openTabsByUrl || openTabsByUrl.size === 0) {
    return undefined;
  }

  const normalized = normalizeUrl(rawUrl);
  if (!normalized) {
    return undefined;
  }

  return openTabsByUrl.get(normalized);
}

export async function loadOpenTabsMap(): Promise<Map<string, OpenTabTarget>> {
  const browser = getBrowserInstance();
  if (!browser?.tabs?.query) {
    return new Map();
  }

  const [tabs, currentTab] = await Promise.all([
    browser.tabs.query({}),
    browser.tabs.getCurrent
      ? browser.tabs.getCurrent().catch(() => undefined)
      : Promise.resolve(undefined),
  ]);

  return buildOpenTabsMap(tabs, currentTab?.windowId);
}

export async function switchToOpenTab(target: OpenTabTarget, fallbackUrl?: string): Promise<void> {
  const browser = getBrowserInstance();
  if (!browser?.tabs?.update) {
    if (fallbackUrl) {
      window.location.assign(fallbackUrl);
    }
    return;
  }

  try {
    await browser.tabs.update(target.tabId, { active: true });
    if (browser.windows?.update) {
      await browser.windows.update(target.windowId, { focused: true });
    }
  } catch (error) {
    console.error('Failed to switch to open tab, navigating instead:', error);
    if (fallbackUrl) {
      window.location.assign(fallbackUrl);
    }
  }
}

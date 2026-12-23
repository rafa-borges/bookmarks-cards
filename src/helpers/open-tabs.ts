import type { OpenTabRecord, OpenTabTarget, TabsProvider } from '../platform/types.ts';
import { normalizeUrl } from './url-normalize.ts';

export type { OpenTabTarget };

export function buildOpenTabsMap(
  tabs: readonly OpenTabRecord[],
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

export async function loadOpenTabsMap(
  tabsProvider: TabsProvider,
): Promise<Map<string, OpenTabTarget>> {
  const { tabs, currentWindowId } = await tabsProvider.queryOpenTabs();
  return buildOpenTabsMap(tabs, currentWindowId);
}

export async function switchToOpenTab(
  tabsProvider: TabsProvider,
  target: OpenTabTarget,
  fallbackUrl?: string,
  title?: string,
): Promise<void> {
  await tabsProvider.switchToTab(target, fallbackUrl, title);
}

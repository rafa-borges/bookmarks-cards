import type { ClosedTabRecord, SessionsProvider, Unsubscribe } from '../types.ts';

export function createChromeSessionsProvider(
  getBrowser: () => typeof chrome | undefined,
): SessionsProvider {
  return {
    get isAvailable(): boolean {
      return Boolean(getBrowser()?.sessions?.getRecentlyClosed);
    },

    async getRecentlyClosed(maxResults: number): Promise<ClosedTabRecord[]> {
      const browser = getBrowser();
      if (!browser?.sessions?.getRecentlyClosed) {
        return [];
      }

      const sessions = await browser.sessions.getRecentlyClosed({ maxResults });
      const records: ClosedTabRecord[] = [];

      for (const [index, sessionItem] of sessions.entries()) {
        const tab = sessionItem.tab;
        if (!tab || typeof tab.url !== 'string' || tab.url.startsWith('chrome')) {
          continue;
        }
        records.push({
          id: tab.sessionId ?? `session-${index}-${tab.url}`,
          title: tab.title ?? '',
          url: tab.url,
        });
      }

      return records;
    },

    subscribe(listener: () => void): Unsubscribe {
      const event = getBrowser()?.sessions?.onChanged;
      if (!event?.addListener) {
        return () => {};
      }
      event.addListener(listener);
      return () => {
        event.removeListener(listener);
      };
    },
  };
}

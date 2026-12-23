import type {
  HistoryItemRecord,
  HistoryProvider,
  HistoryQuery,
  HistoryVisitRecord,
  Unsubscribe,
} from '../types.ts';

const HISTORY_PERMISSIONS_REQUEST: chrome.permissions.Permissions = {
  permissions: ['history'],
};

interface ChromeEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

export function createChromeHistoryProvider(
  getBrowser: () => typeof chrome | undefined,
): HistoryProvider {
  return {
    get isAvailable(): boolean {
      return Boolean(getBrowser()?.permissions?.request);
    },

    async hasPermission(): Promise<boolean> {
      const browser = getBrowser();
      if (!browser?.permissions?.contains) {
        return false;
      }
      return Boolean(
        await Promise.resolve(browser.permissions.contains(HISTORY_PERMISSIONS_REQUEST)),
      );
    },

    // Must invoke chrome.permissions.request synchronously in the caller's click turn (no await before it)
    requestPermission(): Promise<boolean> {
      const browser = getBrowser();
      if (!browser?.permissions?.request) {
        return Promise.resolve(false);
      }

      try {
        return Promise.resolve(browser.permissions.request(HISTORY_PERMISSIONS_REQUEST)).then(
          (granted) => Boolean(granted),
        );
      } catch (error) {
        return Promise.reject(error);
      }
    },

    async revokePermission(): Promise<boolean> {
      const browser = getBrowser();
      if (!browser?.permissions?.remove) {
        return false;
      }
      return Boolean(
        await Promise.resolve(browser.permissions.remove(HISTORY_PERMISSIONS_REQUEST)),
      );
    },

    subscribePermission(listener: (granted: boolean) => void): Unsubscribe {
      const browser = getBrowser();

      const handleAdded = (permissions: chrome.permissions.Permissions) => {
        if (permissions.permissions?.includes('history')) {
          listener(true);
        }
      };

      const handleRemoved = (permissions: chrome.permissions.Permissions) => {
        if (permissions.permissions?.includes('history')) {
          listener(false);
        }
      };

      browser?.permissions?.onAdded?.addListener(handleAdded);
      browser?.permissions?.onRemoved?.addListener(handleRemoved);

      return () => {
        browser?.permissions?.onAdded?.removeListener(handleAdded);
        browser?.permissions?.onRemoved?.removeListener(handleRemoved);
      };
    },

    async search(query: HistoryQuery): Promise<HistoryItemRecord[]> {
      const browser = getBrowser();
      if (!browser?.history?.search) {
        return [];
      }
      const items = await browser.history.search({
        text: query.text,
        startTime: query.startTime,
        maxResults: query.maxResults,
      });
      return items.map((item) => ({
        id: item.id,
        url: item.url,
        title: item.title,
        visitCount: item.visitCount,
        typedCount: item.typedCount,
        lastVisitTime: item.lastVisitTime,
      }));
    },

    async getVisits(url: string): Promise<HistoryVisitRecord[]> {
      const browser = getBrowser();
      if (!browser?.history?.getVisits) {
        return [];
      }
      const visits = await browser.history.getVisits({ url });
      return visits.map((visit) => ({
        visitTime: visit.visitTime,
      }));
    },

    subscribeHistory(listener: () => void): Unsubscribe {
      const browser = getBrowser();
      const candidateEvents: Array<ChromeEventLike | undefined> = [
        browser?.history?.onVisited as ChromeEventLike | undefined,
        browser?.history?.onVisitRemoved as ChromeEventLike | undefined,
      ];
      const events = candidateEvents.filter((event): event is ChromeEventLike =>
        Boolean(event?.addListener),
      );
      for (const event of events) {
        event.addListener(listener);
      }
      return () => {
        for (const event of events) {
          event.removeListener(listener);
        }
      };
    },
  };
}

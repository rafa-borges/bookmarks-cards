import { useEffect, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import { loadOpenTabsMap, type OpenTabTarget } from '../helpers/open-tabs.ts';

const SYNC_DEBOUNCE_MS = 50;

interface ChromeTabEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

export function useOpenTabs(): ReadonlyMap<string, OpenTabTarget> {
  const [openTabsByUrl, setOpenTabsByUrl] = useState<ReadonlyMap<string, OpenTabTarget>>(
    () => new Map(),
  );

  useEffect(() => {
    let isActive = true;
    let debounceTimer: number | null = null;
    let requestId = 0;

    const refreshOpenTabs = async () => {
      const currentRequestId = ++requestId;
      try {
        const nextMap = await loadOpenTabsMap();
        if (isActive && currentRequestId === requestId) {
          setOpenTabsByUrl(nextMap);
        }
      } catch (error) {
        console.error('Failed to query open tabs:', error);
      }
    };

    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void refreshOpenTabs();
      }, SYNC_DEBOUNCE_MS);
    };

    void refreshOpenTabs();

    const browser = getBrowserInstance();
    const candidateEvents: Array<ChromeTabEventLike | undefined> = [
      browser?.tabs?.onCreated,
      browser?.tabs?.onUpdated,
      browser?.tabs?.onRemoved,
      browser?.tabs?.onReplaced,
    ];
    const events = candidateEvents.filter((event): event is ChromeTabEventLike =>
      Boolean(event?.addListener),
    );

    for (const event of events) {
      event.addListener(scheduleRefresh);
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleRefresh();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isActive = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      for (const event of events) {
        event.removeListener(scheduleRefresh);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return openTabsByUrl;
}

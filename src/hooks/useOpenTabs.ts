import { useEffect, useState } from 'react';
import { loadOpenTabsMap, type OpenTabTarget } from '../helpers/open-tabs.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';

const SYNC_DEBOUNCE_MS = 50;

export function useOpenTabs(): ReadonlyMap<string, OpenTabTarget> {
  const platform = usePlatform();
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
        const nextMap = await loadOpenTabsMap(platform.tabs);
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

    const unsubscribeTabs = platform.tabs.subscribe(scheduleRefresh);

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
      unsubscribeTabs();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [platform]);

  return openTabsByUrl;
}

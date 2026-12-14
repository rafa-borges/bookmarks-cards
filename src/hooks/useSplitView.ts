import { useCallback, useEffect, useRef, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import {
  DEFAULT_SPLIT_VIEW_SETTINGS,
  isSplitViewApiSupported,
  type PausedSplitPair,
  readSplitViewSession,
  readSplitViewSettings,
  SPLIT_VIEW_SESSION_KEY,
  SPLIT_VIEW_SETTINGS_KEY,
  type SplitViewSettings,
  sanitizeSplitViewSession,
  sanitizeSplitViewSettings,
  writeSplitViewSettings,
} from '../helpers/split-view.ts';
import { dismissPausedPairById, restorePausedPairById } from '../helpers/split-view-controller.ts';

export interface UseSplitViewResult {
  isSupported: boolean;
  settings: SplitViewSettings;
  windowId: number | null;
  pausedPairs: readonly PausedSplitPair[];
  setEnabled: (enabled: boolean) => void;
  restorePair: (pairId: string) => Promise<void>;
  dismissPair: (pairId: string) => Promise<void>;
}

export function useSplitView(): UseSplitViewResult {
  const browser = getBrowserInstance();
  const isSupported = isSplitViewApiSupported(browser);

  const [settings, setSettings] = useState<SplitViewSettings>(() => ({
    ...DEFAULT_SPLIT_VIEW_SETTINGS,
  }));
  const [windowId, setWindowId] = useState<number | null>(null);
  const windowIdRef = useRef<number | null>(null);
  const [pausedPairs, setPausedPairs] = useState<PausedSplitPair[]>([]);

  const refreshState = useCallback(async () => {
    const activeBrowser = getBrowserInstance();
    if (!activeBrowser) {
      return;
    }

    try {
      const [nextSettings, session, currentWin] = await Promise.all([
        readSplitViewSettings(activeBrowser),
        readSplitViewSession(activeBrowser),
        activeBrowser.windows?.getCurrent
          ? activeBrowser.windows.getCurrent()
          : Promise.resolve(undefined),
      ]);

      setSettings(nextSettings);

      const resolvedWindowId = typeof currentWin?.id === 'number' ? currentWin.id : null;
      windowIdRef.current = resolvedWindowId;
      setWindowId(resolvedWindowId);

      if (resolvedWindowId !== null) {
        setPausedPairs(session.pausedPairs.filter((pair) => pair.windowId === resolvedWindowId));
      } else {
        setPausedPairs([]);
      }
    } catch (error) {
      console.error('Failed to refresh Split View state:', error);
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    const runRefresh = () => {
      if (isActive) {
        void refreshState();
      }
    };

    runRefresh();

    const activeBrowser = getBrowserInstance();

    const handleStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === 'local' && SPLIT_VIEW_SETTINGS_KEY in changes) {
        setSettings(sanitizeSplitViewSettings(changes[SPLIT_VIEW_SETTINGS_KEY]?.newValue));
      }
      if (SPLIT_VIEW_SESSION_KEY in changes) {
        const nextSession = sanitizeSplitViewSession(changes[SPLIT_VIEW_SESSION_KEY]?.newValue);
        const targetWinId = windowIdRef.current;
        if (targetWinId !== null) {
          setPausedPairs(nextSession.pausedPairs.filter((pair) => pair.windowId === targetWinId));
        } else {
          runRefresh();
        }
      }
    };

    activeBrowser?.storage?.onChanged?.addListener(handleStorageChange);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runRefresh();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isActive = false;
      activeBrowser?.storage?.onChanged?.removeListener(handleStorageChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshState]);

  const setEnabled = useCallback((enabled: boolean) => {
    const next: SplitViewSettings = { enabled };
    setSettings(next);
    void writeSplitViewSettings(next).catch((error) => {
      console.error('Failed to persist Split View settings:', error);
    });
  }, []);

  const restorePair = useCallback(
    async (pairId: string) => {
      if (windowId === null) {
        return;
      }
      await restorePausedPairById(windowId, pairId);
      await refreshState();
    },
    [refreshState, windowId],
  );

  const dismissPair = useCallback(
    async (pairId: string) => {
      await dismissPausedPairById(pairId);
      await refreshState();
    },
    [refreshState],
  );

  return {
    isSupported,
    settings,
    windowId,
    pausedPairs,
    setEnabled,
    restorePair,
    dismissPair,
  };
}

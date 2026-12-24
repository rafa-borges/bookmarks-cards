import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SPLIT_VIEW_SETTINGS,
  type PausedSplitPair,
  type SplitViewSettings,
} from '../helpers/split-view-shared.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';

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
  const platform = usePlatform();
  const [isSupported, setIsSupported] = useState<boolean>(() => platform.splitView.isSupported);
  const [settings, setSettings] = useState<SplitViewSettings>(() => ({
    ...DEFAULT_SPLIT_VIEW_SETTINGS,
  }));
  const [windowId, setWindowId] = useState<number | null>(null);
  const windowIdRef = useRef<number | null>(null);
  const [pausedPairs, setPausedPairs] = useState<readonly PausedSplitPair[]>([]);

  const refreshState = useCallback(async () => {
    try {
      const snapshot = await platform.splitView.getState();
      setIsSupported(platform.splitView.isSupported);
      setSettings(snapshot.settings);
      windowIdRef.current = snapshot.windowId;
      setWindowId(snapshot.windowId);
      setPausedPairs(snapshot.pausedPairs);
    } catch (error) {
      console.error('Failed to refresh Split View state:', error);
    }
  }, [platform]);

  useEffect(() => {
    let isActive = true;

    const runRefresh = () => {
      if (isActive) {
        void refreshState();
      }
    };

    runRefresh();

    const unsubscribe = platform.splitView.subscribe(runRefresh);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        runRefresh();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isActive = false;
      unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [platform, refreshState]);

  const setEnabled = useCallback(
    (enabled: boolean) => {
      const next: SplitViewSettings = { enabled };
      setSettings(next);
      void platform.splitView.setEnabled(enabled).catch((error) => {
        console.error('Failed to persist Split View settings:', error);
      });
    },
    [platform],
  );

  const restorePair = useCallback(
    async (pairId: string) => {
      const targetWindowId = windowIdRef.current;
      if (targetWindowId === null) {
        return;
      }
      await platform.splitView.restorePair(targetWindowId, pairId);
      await refreshState();
    },
    [platform, refreshState],
  );

  const dismissPair = useCallback(
    async (pairId: string) => {
      await platform.splitView.dismissPair(pairId);
      await refreshState();
    },
    [platform, refreshState],
  );

  return useMemo(
    () => ({
      isSupported,
      settings,
      windowId,
      pausedPairs,
      setEnabled,
      restorePair,
      dismissPair,
    }),
    [dismissPair, isSupported, pausedPairs, restorePair, setEnabled, settings, windowId],
  );
}

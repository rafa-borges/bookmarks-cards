import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LATEST_WHATS_NEW,
  WHATS_NEW_STORAGE_KEY,
  type WhatsNewRelease,
} from '../data/whats-new.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { StorageAreaName, StorageChangeMap, StorageProvider } from '../platform/types.ts';

function readFastLastSeenVersion(storage: StorageProvider): string | null {
  const stored = storage.readFastCache(WHATS_NEW_STORAGE_KEY);
  return typeof stored === 'string' && stored.length > 0 ? stored : null;
}

interface UseWhatsNewResult {
  release: WhatsNewRelease | null;
  isBannerVisible: boolean;
  dismiss: () => void;
}

export function useWhatsNew(release: WhatsNewRelease | null = LATEST_WHATS_NEW): UseWhatsNewResult {
  const { storage } = usePlatform();
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(() =>
    readFastLastSeenVersion(storage),
  );
  const dismissedLocallyRef = useRef(false);

  const applyVersion = useCallback(
    (nextVersion: string | null) => {
      setLastSeenVersion(nextVersion);
      if (nextVersion) {
        storage.writeFastCache(WHATS_NEW_STORAGE_KEY, nextVersion);
      } else {
        storage.removeFastCache(WHATS_NEW_STORAGE_KEY);
      }
    },
    [storage],
  );

  const dismiss = useCallback(() => {
    if (!release) {
      return;
    }

    dismissedLocallyRef.current = true;
    applyVersion(release.version);

    void (async () => {
      try {
        await storage.set('sync', { [WHATS_NEW_STORAGE_KEY]: release.version });
      } catch (error) {
        console.error('Failed to persist last seen version to storage:', error);
      }
    })();
  }, [applyVersion, release, storage]);

  useEffect(() => {
    let isActive = true;
    dismissedLocallyRef.current = false;
    setLastSeenVersion(readFastLastSeenVersion(storage));

    void (async () => {
      try {
        const result = await storage.get('sync', WHATS_NEW_STORAGE_KEY);
        if (!isActive || dismissedLocallyRef.current) {
          return;
        }
        const syncedVersion = result?.[WHATS_NEW_STORAGE_KEY];
        if (typeof syncedVersion === 'string' && syncedVersion.length > 0) {
          applyVersion(syncedVersion);
        }
      } catch (error) {
        console.error('Failed to read last seen version from storage:', error);
      }
    })();

    const unsubscribeStorage = storage.subscribe(
      (changes: StorageChangeMap, areaName: StorageAreaName) => {
        if (areaName !== 'sync' || !(WHATS_NEW_STORAGE_KEY in changes)) {
          return;
        }
        const nextValue = changes[WHATS_NEW_STORAGE_KEY]?.newValue;
        applyVersion(typeof nextValue === 'string' && nextValue.length > 0 ? nextValue : null);
      },
    );

    const unsubscribeFastCache = storage.subscribeFastCache((key, newValue) => {
      if (key !== WHATS_NEW_STORAGE_KEY) {
        return;
      }
      applyVersion(typeof newValue === 'string' && newValue.length > 0 ? newValue : null);
    });

    return () => {
      isActive = false;
      unsubscribeStorage();
      unsubscribeFastCache();
    };
  }, [applyVersion, storage]);

  const isBannerVisible = Boolean(release && lastSeenVersion !== release.version);

  return {
    release,
    isBannerVisible,
    dismiss,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LATEST_WHATS_NEW,
  WHATS_NEW_STORAGE_KEY,
  type WhatsNewRelease,
} from '../data/whats-new.ts';
import { getBrowserInstance } from '../helpers/browser-instance.ts';

function readLocalLastSeenVersion(): string | null {
  try {
    const stored = window.localStorage.getItem(WHATS_NEW_STORAGE_KEY);
    return typeof stored === 'string' && stored.length > 0 ? stored : null;
  } catch {
    return null;
  }
}

function writeLocalLastSeenVersion(version: string): void {
  try {
    window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, version);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function removeLocalLastSeenVersion(): void {
  try {
    window.localStorage.removeItem(WHATS_NEW_STORAGE_KEY);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface UseWhatsNewResult {
  release: WhatsNewRelease | null;
  isBannerVisible: boolean;
  dismiss: () => void;
}

export function useWhatsNew(release: WhatsNewRelease | null = LATEST_WHATS_NEW): UseWhatsNewResult {
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(() =>
    readLocalLastSeenVersion(),
  );
  const dismissedLocallyRef = useRef(false);

  const applyVersion = useCallback((nextVersion: string | null) => {
    setLastSeenVersion(nextVersion);
    if (nextVersion) {
      writeLocalLastSeenVersion(nextVersion);
    } else {
      removeLocalLastSeenVersion();
    }
  }, []);

  const dismiss = useCallback(() => {
    if (!release) {
      return;
    }

    dismissedLocallyRef.current = true;
    applyVersion(release.version);

    const browser = getBrowserInstance();
    if (browser?.storage?.sync?.set) {
      void (async () => {
        try {
          await browser.storage.sync.set({ [WHATS_NEW_STORAGE_KEY]: release.version });
        } catch (error) {
          console.error('Failed to persist last seen version to chrome.storage.sync:', error);
        }
      })();
    }
  }, [applyVersion, release]);

  useEffect(() => {
    let isActive = true;
    const browser = getBrowserInstance();

    if (browser?.storage?.sync?.get) {
      void (async () => {
        try {
          const result = await browser.storage.sync.get(WHATS_NEW_STORAGE_KEY);
          if (!isActive || dismissedLocallyRef.current) {
            return;
          }
          const syncedVersion = result?.[WHATS_NEW_STORAGE_KEY];
          if (typeof syncedVersion === 'string' && syncedVersion.length > 0) {
            applyVersion(syncedVersion);
          }
        } catch (error) {
          console.error('Failed to read last seen version from chrome.storage.sync:', error);
        }
      })();
    }

    const handleChromeStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'sync' || !(WHATS_NEW_STORAGE_KEY in changes)) {
        return;
      }
      const nextValue = changes[WHATS_NEW_STORAGE_KEY]?.newValue;
      applyVersion(typeof nextValue === 'string' && nextValue.length > 0 ? nextValue : null);
    };

    const handleWindowStorage = (event: StorageEvent) => {
      if (event.key !== WHATS_NEW_STORAGE_KEY) {
        return;
      }
      const nextValue = event.newValue;
      applyVersion(typeof nextValue === 'string' && nextValue.length > 0 ? nextValue : null);
    };

    browser?.storage?.onChanged?.addListener(handleChromeStorageChange);
    window.addEventListener('storage', handleWindowStorage);

    return () => {
      isActive = false;
      browser?.storage?.onChanged?.removeListener(handleChromeStorageChange);
      window.removeEventListener('storage', handleWindowStorage);
    };
  }, [applyVersion]);

  const isBannerVisible = Boolean(release && lastSeenVersion !== release.version);

  return {
    release,
    isBannerVisible,
    dismiss,
  };
}

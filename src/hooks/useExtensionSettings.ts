import { useCallback, useEffect, useRef, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import {
  type DynamicCardConfig,
  EXTENSION_SETTINGS_STORAGE_KEY,
  type ExtensionSettings,
  type SearchIconPosition,
  sanitizeExtensionSettings,
} from '../helpers/extension-settings.ts';

function parseLocalExtensionSettings(raw: string | null): ExtensionSettings {
  if (!raw) {
    return sanitizeExtensionSettings(undefined);
  }
  try {
    return sanitizeExtensionSettings(JSON.parse(raw));
  } catch {
    return sanitizeExtensionSettings(undefined);
  }
}

function readLocalExtensionSettings(): ExtensionSettings {
  try {
    return parseLocalExtensionSettings(window.localStorage.getItem(EXTENSION_SETTINGS_STORAGE_KEY));
  } catch {
    return sanitizeExtensionSettings(undefined);
  }
}

function writeLocalExtensionSettings(settings: ExtensionSettings): void {
  try {
    window.localStorage.setItem(EXTENSION_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export interface UseExtensionSettingsResult {
  settings: ExtensionSettings;
  updateRecentlyClosed: (patch: Partial<DynamicCardConfig>) => void;
  updateTrendingContent: (patch: Partial<DynamicCardConfig>) => void;
  updateSearchPosition: (position: SearchIconPosition) => void;
}

export function useExtensionSettings(): UseExtensionSettingsResult {
  const [settings, setSettingsState] = useState<ExtensionSettings>(() =>
    readLocalExtensionSettings(),
  );
  const settingsRef = useRef<ExtensionSettings>(settings);

  const applyAndStore = useCallback((nextSettings: ExtensionSettings) => {
    const sanitized = sanitizeExtensionSettings(nextSettings);
    settingsRef.current = sanitized;
    setSettingsState(sanitized);
    writeLocalExtensionSettings(sanitized);
  }, []);

  const persistSettings = useCallback(
    (nextSettings: ExtensionSettings) => {
      const sanitized = sanitizeExtensionSettings(nextSettings);
      applyAndStore(sanitized);

      const browser = getBrowserInstance();
      if (browser?.storage?.sync?.set) {
        void (async () => {
          try {
            await browser.storage.sync.set({ [EXTENSION_SETTINGS_STORAGE_KEY]: sanitized });
          } catch (error) {
            console.error('Failed to persist settings to chrome.storage.sync:', error);
          }
        })();
      }
    },
    [applyAndStore],
  );

  const updateRecentlyClosed = useCallback(
    (patch: Partial<DynamicCardConfig>) => {
      const current = settingsRef.current;
      persistSettings({
        ...current,
        recentlyClosed: {
          ...current.recentlyClosed,
          ...patch,
        },
      });
    },
    [persistSettings],
  );

  const updateTrendingContent = useCallback(
    (patch: Partial<DynamicCardConfig>) => {
      const current = settingsRef.current;
      persistSettings({
        ...current,
        trendingContent: {
          ...current.trendingContent,
          ...patch,
        },
      });
    },
    [persistSettings],
  );

  const updateSearchPosition = useCallback(
    (searchPosition: SearchIconPosition) => {
      const current = settingsRef.current;
      persistSettings({
        ...current,
        searchPosition,
      });
    },
    [persistSettings],
  );

  useEffect(() => {
    let isActive = true;
    const browser = getBrowserInstance();

    if (browser?.storage?.sync?.get) {
      void (async () => {
        try {
          const result = await browser.storage.sync.get(EXTENSION_SETTINGS_STORAGE_KEY);
          if (!isActive) {
            return;
          }
          const syncedValue = result?.[EXTENSION_SETTINGS_STORAGE_KEY];
          if (syncedValue !== undefined) {
            applyAndStore(sanitizeExtensionSettings(syncedValue));
          }
        } catch (error) {
          console.error('Failed to read settings from chrome.storage.sync:', error);
        }
      })();
    }

    const handleChromeStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'sync' || !(EXTENSION_SETTINGS_STORAGE_KEY in changes)) {
        return;
      }
      const nextValue = changes[EXTENSION_SETTINGS_STORAGE_KEY]?.newValue;
      applyAndStore(sanitizeExtensionSettings(nextValue));
    };

    const handleWindowStorage = (event: StorageEvent) => {
      if (event.key !== EXTENSION_SETTINGS_STORAGE_KEY) {
        return;
      }
      applyAndStore(parseLocalExtensionSettings(event.newValue));
    };

    browser?.storage?.onChanged?.addListener(handleChromeStorageChange);
    window.addEventListener('storage', handleWindowStorage);

    return () => {
      isActive = false;
      browser?.storage?.onChanged?.removeListener(handleChromeStorageChange);
      window.removeEventListener('storage', handleWindowStorage);
    };
  }, [applyAndStore]);

  return { settings, updateRecentlyClosed, updateTrendingContent, updateSearchPosition };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type DynamicCardConfig,
  EXTENSION_SETTINGS_STORAGE_KEY,
  type ExtensionSettings,
  type SearchIconPosition,
  sanitizeExtensionSettings,
} from '../helpers/extension-settings.ts';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { StorageAreaName, StorageChangeMap, StorageProvider } from '../platform/types.ts';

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

function readFastExtensionSettings(storage: StorageProvider): ExtensionSettings {
  return parseLocalExtensionSettings(storage.readFastCache(EXTENSION_SETTINGS_STORAGE_KEY));
}

export interface UseExtensionSettingsResult {
  settings: ExtensionSettings;
  updateRecentlyClosed: (patch: Partial<DynamicCardConfig>) => void;
  updateTrendingContent: (patch: Partial<DynamicCardConfig>) => void;
  updateSearchPosition: (position: SearchIconPosition) => void;
}

export function useExtensionSettings(): UseExtensionSettingsResult {
  const { storage } = usePlatform();
  const [settings, setSettingsState] = useState<ExtensionSettings>(() =>
    readFastExtensionSettings(storage),
  );
  const settingsRef = useRef<ExtensionSettings>(settings);

  const applyAndStore = useCallback(
    (nextSettings: ExtensionSettings) => {
      const sanitized = sanitizeExtensionSettings(nextSettings);
      settingsRef.current = sanitized;
      setSettingsState(sanitized);
      storage.writeFastCache(EXTENSION_SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
    },
    [storage],
  );

  const persistSettings = useCallback(
    (nextSettings: ExtensionSettings) => {
      const sanitized = sanitizeExtensionSettings(nextSettings);
      applyAndStore(sanitized);

      void (async () => {
        try {
          await storage.set('sync', { [EXTENSION_SETTINGS_STORAGE_KEY]: sanitized });
        } catch (error) {
          console.error('Failed to persist settings to storage:', error);
        }
      })();
    },
    [applyAndStore, storage],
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

    const cached = readFastExtensionSettings(storage);
    settingsRef.current = cached;
    setSettingsState(cached);

    void (async () => {
      try {
        const result = await storage.get('sync', EXTENSION_SETTINGS_STORAGE_KEY);
        if (!isActive) {
          return;
        }
        const syncedValue = result?.[EXTENSION_SETTINGS_STORAGE_KEY];
        if (syncedValue !== undefined) {
          applyAndStore(sanitizeExtensionSettings(syncedValue));
        }
      } catch (error) {
        console.error('Failed to read settings from storage:', error);
      }
    })();

    const unsubscribeStorage = storage.subscribe(
      (changes: StorageChangeMap, areaName: StorageAreaName) => {
        if (areaName !== 'sync' || !(EXTENSION_SETTINGS_STORAGE_KEY in changes)) {
          return;
        }
        const nextValue = changes[EXTENSION_SETTINGS_STORAGE_KEY]?.newValue;
        applyAndStore(sanitizeExtensionSettings(nextValue));
      },
    );

    const unsubscribeFastCache = storage.subscribeFastCache((key, newValue) => {
      if (key !== EXTENSION_SETTINGS_STORAGE_KEY) {
        return;
      }
      applyAndStore(parseLocalExtensionSettings(newValue));
    });

    return () => {
      isActive = false;
      unsubscribeStorage();
      unsubscribeFastCache();
    };
  }, [applyAndStore, storage]);

  return { settings, updateRecentlyClosed, updateTrendingContent, updateSearchPosition };
}

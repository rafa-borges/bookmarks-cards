import { useCallback, useMemo } from 'react';
import {
  type DynamicCardConfig,
  EXTENSION_SETTINGS_STORAGE_KEY,
  type ExtensionSettings,
  type SearchIconPosition,
  sanitizeExtensionSettings,
} from '../helpers/extension-settings.ts';
import { useSyncedStorage } from './useSyncedStorage.ts';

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

export interface UseExtensionSettingsResult {
  settings: ExtensionSettings;
  updateRecentlyClosed: (patch: Partial<DynamicCardConfig>) => void;
  updateTrendingContent: (patch: Partial<DynamicCardConfig>) => void;
  updateSearchPosition: (position: SearchIconPosition) => void;
}

export function useExtensionSettings(): UseExtensionSettingsResult {
  const {
    value: settings,
    setValue,
    valueRef: settingsRef,
  } = useSyncedStorage<ExtensionSettings>({
    key: EXTENSION_SETTINGS_STORAGE_KEY,
    area: 'sync',
    parseFastCache: parseLocalExtensionSettings,
    serializeFastCache: (next) => JSON.stringify(sanitizeExtensionSettings(next)),
    parseStorageValue: (raw) =>
      raw !== undefined
        ? { valid: true, value: sanitizeExtensionSettings(raw) }
        : { valid: true, value: sanitizeExtensionSettings(undefined) },
    serializeStorageValue: (next) => sanitizeExtensionSettings(next),
    errorLabel: 'settings',
  });

  const updateRecentlyClosed = useCallback(
    (patch: Partial<DynamicCardConfig>) => {
      const current = settingsRef.current;
      setValue(
        sanitizeExtensionSettings({
          ...current,
          recentlyClosed: {
            ...current.recentlyClosed,
            ...patch,
          },
        }),
      );
    },
    [setValue, settingsRef],
  );

  const updateTrendingContent = useCallback(
    (patch: Partial<DynamicCardConfig>) => {
      const current = settingsRef.current;
      setValue(
        sanitizeExtensionSettings({
          ...current,
          trendingContent: {
            ...current.trendingContent,
            ...patch,
          },
        }),
      );
    },
    [setValue, settingsRef],
  );

  const updateSearchPosition = useCallback(
    (searchPosition: SearchIconPosition) => {
      const current = settingsRef.current;
      setValue(
        sanitizeExtensionSettings({
          ...current,
          searchPosition,
        }),
      );
    },
    [setValue, settingsRef],
  );

  return useMemo(
    () => ({ settings, updateRecentlyClosed, updateTrendingContent, updateSearchPosition }),
    [settings, updateRecentlyClosed, updateTrendingContent, updateSearchPosition],
  );
}

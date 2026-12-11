import { useCallback, useEffect, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import {
  applyThemeToDocument,
  DEFAULT_THEME_ID,
  isThemeId,
  THEME_STORAGE_KEY,
  type ThemeId,
} from '../themes/themes.ts';

function readLocalTheme(): ThemeId {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

function writeLocalTheme(themeId: ThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function initThemeSync(): ThemeId {
  const initialTheme = readLocalTheme();
  applyThemeToDocument(initialTheme);
  return initialTheme;
}

interface UseThemeResult {
  theme: ThemeId;
  setTheme: (themeId: ThemeId) => void;
}

export function useTheme(): UseThemeResult {
  const [theme, setThemeState] = useState<ThemeId>(() => initThemeSync());

  const applyAndStore = useCallback((nextTheme: ThemeId) => {
    setThemeState(nextTheme);
    applyThemeToDocument(nextTheme);
    writeLocalTheme(nextTheme);
  }, []);

  const setTheme = useCallback(
    (nextTheme: ThemeId) => {
      applyAndStore(nextTheme);

      const browser = getBrowserInstance();
      if (browser?.storage?.sync?.set) {
        void Promise.resolve(browser.storage.sync.set({ [THEME_STORAGE_KEY]: nextTheme })).catch(
          (error) => {
            console.error('Failed to persist theme to chrome.storage.sync:', error);
          },
        );
      }
    },
    [applyAndStore],
  );

  useEffect(() => {
    let isActive = true;
    const browser = getBrowserInstance();

    if (browser?.storage?.sync?.get) {
      void Promise.resolve(browser.storage.sync.get(THEME_STORAGE_KEY))
        .then((result) => {
          if (!isActive) {
            return;
          }
          const syncedTheme = result?.[THEME_STORAGE_KEY];
          if (isThemeId(syncedTheme)) {
            applyAndStore(syncedTheme);
          }
        })
        .catch((error) => {
          console.error('Failed to read theme from chrome.storage.sync:', error);
        });
    }

    const handleChromeStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'sync') {
        return;
      }
      const nextValue = changes[THEME_STORAGE_KEY]?.newValue;
      if (isThemeId(nextValue)) {
        applyAndStore(nextValue);
      }
    };

    const handleWindowStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
        applyAndStore(event.newValue);
      }
    };

    browser?.storage?.onChanged?.addListener(handleChromeStorageChange);
    window.addEventListener('storage', handleWindowStorage);

    return () => {
      isActive = false;
      browser?.storage?.onChanged?.removeListener(handleChromeStorageChange);
      window.removeEventListener('storage', handleWindowStorage);
    };
  }, [applyAndStore]);

  return { theme, setTheme };
}

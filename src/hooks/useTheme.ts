import { useCallback, useEffect, useRef, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import {
  applyThemeToDocument,
  DEFAULT_THEME_ID,
  getSpaceThemeKey,
  isThemeId,
  SPACE_THEMES_STORAGE_KEY,
  type SpaceThemeMap,
  sanitizeSpaceThemes,
  THEME_STORAGE_KEY,
  type ThemeId,
} from '../themes/themes.ts';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';

export type ActiveThemeSpace = Pick<BookmarkSpace, 'id' | 'name' | 'isMain'>;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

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

function readLocalSpaceThemes(): Record<string, ThemeId> {
  try {
    const stored = window.localStorage.getItem(SPACE_THEMES_STORAGE_KEY);
    if (!stored) {
      return {};
    }
    return sanitizeSpaceThemes(JSON.parse(stored));
  } catch {
    return {};
  }
}

function writeLocalSpaceThemes(spaceThemes: SpaceThemeMap): void {
  try {
    window.localStorage.setItem(SPACE_THEMES_STORAGE_KEY, JSON.stringify(spaceThemes));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

function persistSpaceThemesToSync(spaceThemes: SpaceThemeMap): void {
  const browser = getBrowserInstance();
  if (browser?.storage?.sync?.set) {
    void Promise.resolve(
      browser.storage.sync.set({ [SPACE_THEMES_STORAGE_KEY]: spaceThemes }),
    ).catch((error) => {
      console.error('Failed to persist space themes to chrome.storage.sync:', error);
    });
  }
}

export function initThemeSync(): ThemeId {
  const initialTheme = readLocalTheme();
  applyThemeToDocument(initialTheme);
  return initialTheme;
}

interface UseThemeResult {
  theme: ThemeId;
  defaultTheme: ThemeId;
  isSpaceOverride: boolean;
  setTheme: (themeId: ThemeId) => void;
  resetSpaceTheme: () => void;
}

export function useTheme(activeSpace?: ActiveThemeSpace): UseThemeResult {
  const [defaultTheme, setDefaultTheme] = useState<ThemeId>(() => readLocalTheme());
  const [spaceThemes, setSpaceThemes] = useState<SpaceThemeMap>(() => readLocalSpaceThemes());
  const spaceThemesRef = useRef<SpaceThemeMap>(spaceThemes);
  spaceThemesRef.current = spaceThemes;

  const isSecondarySpace = Boolean(activeSpace && !activeSpace.isMain);
  const activeSpaceKey = isSecondarySpace && activeSpace ? getSpaceThemeKey(activeSpace.name) : '';
  const spaceOverrideTheme =
    activeSpaceKey && Object.hasOwn(spaceThemes, activeSpaceKey)
      ? spaceThemes[activeSpaceKey]
      : undefined;
  const isSpaceOverride = Boolean(spaceOverrideTheme);
  const theme: ThemeId = spaceOverrideTheme ?? defaultTheme;

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const applyAndStoreDefault = useCallback((nextTheme: ThemeId) => {
    setDefaultTheme(nextTheme);
    writeLocalTheme(nextTheme);
  }, []);

  const applyAndStoreSpaceThemes = useCallback((nextSpaceThemes: Record<string, ThemeId>) => {
    spaceThemesRef.current = nextSpaceThemes;
    setSpaceThemes(nextSpaceThemes);
    writeLocalSpaceThemes(nextSpaceThemes);
  }, []);

  const setTheme = useCallback(
    (nextTheme: ThemeId) => {
      if (activeSpaceKey) {
        const nextSpaceThemes: Record<string, ThemeId> = {
          ...spaceThemesRef.current,
          [activeSpaceKey]: nextTheme,
        };
        applyAndStoreSpaceThemes(nextSpaceThemes);
        persistSpaceThemesToSync(nextSpaceThemes);
        return;
      }

      applyAndStoreDefault(nextTheme);

      const browser = getBrowserInstance();
      if (browser?.storage?.sync?.set) {
        void Promise.resolve(browser.storage.sync.set({ [THEME_STORAGE_KEY]: nextTheme })).catch(
          (error) => {
            console.error('Failed to persist theme to chrome.storage.sync:', error);
          },
        );
      }
    },
    [activeSpaceKey, applyAndStoreDefault, applyAndStoreSpaceThemes],
  );

  const resetSpaceTheme = useCallback(() => {
    if (!activeSpaceKey || !Object.hasOwn(spaceThemesRef.current, activeSpaceKey)) {
      return;
    }

    const nextSpaceThemes: Record<string, ThemeId> = { ...spaceThemesRef.current };
    delete nextSpaceThemes[activeSpaceKey];
    applyAndStoreSpaceThemes(nextSpaceThemes);
    persistSpaceThemesToSync(nextSpaceThemes);
  }, [activeSpaceKey, applyAndStoreSpaceThemes]);

  useEffect(() => {
    let isActive = true;
    const browser = getBrowserInstance();

    if (browser?.storage?.sync?.get) {
      void Promise.resolve(browser.storage.sync.get([THEME_STORAGE_KEY, SPACE_THEMES_STORAGE_KEY]))
        .then((result) => {
          if (!isActive || !result) {
            return;
          }
          const syncedTheme = result[THEME_STORAGE_KEY];
          if (isThemeId(syncedTheme)) {
            applyAndStoreDefault(syncedTheme);
          }
          const syncedSpaceThemes = result[SPACE_THEMES_STORAGE_KEY];
          if (isPlainRecord(syncedSpaceThemes)) {
            applyAndStoreSpaceThemes(sanitizeSpaceThemes(syncedSpaceThemes));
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
      const nextTheme = changes[THEME_STORAGE_KEY]?.newValue;
      if (isThemeId(nextTheme)) {
        applyAndStoreDefault(nextTheme);
      }
      if (Object.hasOwn(changes, SPACE_THEMES_STORAGE_KEY)) {
        const nextRawSpaceThemes = changes[SPACE_THEMES_STORAGE_KEY]?.newValue;
        if (nextRawSpaceThemes === undefined) {
          applyAndStoreSpaceThemes({});
        } else if (isPlainRecord(nextRawSpaceThemes)) {
          applyAndStoreSpaceThemes(sanitizeSpaceThemes(nextRawSpaceThemes));
        }
      }
    };

    const handleWindowStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isThemeId(event.newValue)) {
        setDefaultTheme(event.newValue);
        return;
      }
      if (event.key === SPACE_THEMES_STORAGE_KEY) {
        if (event.newValue === null) {
          spaceThemesRef.current = {};
          setSpaceThemes({});
          return;
        }
        try {
          const parsed: unknown = JSON.parse(event.newValue);
          if (isPlainRecord(parsed)) {
            const nextSpaceThemes = sanitizeSpaceThemes(parsed);
            spaceThemesRef.current = nextSpaceThemes;
            setSpaceThemes(nextSpaceThemes);
          }
        } catch {
          // Ignore corrupt JSON from cross-tab storage events
        }
      }
    };

    browser?.storage?.onChanged?.addListener(handleChromeStorageChange);
    window.addEventListener('storage', handleWindowStorage);

    return () => {
      isActive = false;
      browser?.storage?.onChanged?.removeListener(handleChromeStorageChange);
      window.removeEventListener('storage', handleWindowStorage);
    };
  }, [applyAndStoreDefault, applyAndStoreSpaceThemes]);

  return { theme, defaultTheme, isSpaceOverride, setTheme, resetSpaceTheme };
}

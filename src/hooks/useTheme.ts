import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { StorageAreaName, StorageChangeMap, StorageProvider } from '../platform/types.ts';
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

function readFastTheme(storage?: Pick<StorageProvider, 'readFastCache'>): ThemeId {
  try {
    const stored = storage
      ? storage.readFastCache(THEME_STORAGE_KEY)
      : window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

function readFastSpaceThemes(storage: StorageProvider): Record<string, ThemeId> {
  try {
    const stored = storage.readFastCache(SPACE_THEMES_STORAGE_KEY);
    if (!stored) {
      return {};
    }
    return sanitizeSpaceThemes(JSON.parse(stored));
  } catch {
    return {};
  }
}

export function initThemeSync(storage?: Pick<StorageProvider, 'readFastCache'>): ThemeId {
  const initialTheme = readFastTheme(storage);
  applyThemeToDocument(initialTheme);
  return initialTheme;
}

interface UseThemeResult {
  theme: ThemeId;
  defaultTheme: ThemeId;
  isSpaceOverride: boolean;
  setTheme: (themeId: ThemeId) => void;
}

export function useTheme(activeSpace?: ActiveThemeSpace): UseThemeResult {
  const { storage } = usePlatform();
  const [defaultTheme, setDefaultTheme] = useState<ThemeId>(() => readFastTheme(storage));
  const [spaceThemes, setSpaceThemes] = useState<SpaceThemeMap>(() => readFastSpaceThemes(storage));
  const spaceThemesRef = useRef<SpaceThemeMap>(spaceThemes);
  const defaultMutationVersionRef = useRef(0);
  const spaceMutationVersionRef = useRef(0);

  useLayoutEffect(() => {
    spaceThemesRef.current = spaceThemes;
  }, [spaceThemes]);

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

  const applyAndStoreDefault = useCallback(
    (nextTheme: ThemeId) => {
      setDefaultTheme(nextTheme);
      storage.writeFastCache(THEME_STORAGE_KEY, nextTheme);
    },
    [storage],
  );

  const applyAndStoreSpaceThemes = useCallback(
    (nextSpaceThemes: Record<string, ThemeId>) => {
      spaceThemesRef.current = nextSpaceThemes;
      setSpaceThemes(nextSpaceThemes);
      storage.writeFastCache(SPACE_THEMES_STORAGE_KEY, JSON.stringify(nextSpaceThemes));
    },
    [storage],
  );

  const persistSpaceThemesToSync = useCallback(
    (nextSpaceThemes: SpaceThemeMap) => {
      void storage.set('sync', { [SPACE_THEMES_STORAGE_KEY]: nextSpaceThemes }).catch((error) => {
        console.error('Failed to persist space themes to storage:', error);
      });
    },
    [storage],
  );

  const setTheme = useCallback(
    (nextTheme: ThemeId) => {
      if (activeSpaceKey) {
        spaceMutationVersionRef.current += 1;
        const nextSpaceThemes: Record<string, ThemeId> = {
          ...spaceThemesRef.current,
          [activeSpaceKey]: nextTheme,
        };
        applyAndStoreSpaceThemes(nextSpaceThemes);
        persistSpaceThemesToSync(nextSpaceThemes);
        return;
      }

      defaultMutationVersionRef.current += 1;
      applyAndStoreDefault(nextTheme);
      void storage.set('sync', { [THEME_STORAGE_KEY]: nextTheme }).catch((error) => {
        console.error('Failed to persist theme to storage:', error);
      });
    },
    [
      activeSpaceKey,
      applyAndStoreDefault,
      applyAndStoreSpaceThemes,
      persistSpaceThemesToSync,
      storage,
    ],
  );

  useEffect(() => {
    let isActive = true;
    const defaultVersionAtStart = defaultMutationVersionRef.current;
    const spaceVersionAtStart = spaceMutationVersionRef.current;

    setDefaultTheme(readFastTheme(storage));
    const initialSpaces = readFastSpaceThemes(storage);
    spaceThemesRef.current = initialSpaces;
    setSpaceThemes(initialSpaces);

    void storage
      .get('sync', [THEME_STORAGE_KEY, SPACE_THEMES_STORAGE_KEY])
      .then((result) => {
        if (!isActive || !result) {
          return;
        }
        if (defaultMutationVersionRef.current === defaultVersionAtStart) {
          const syncedTheme = result[THEME_STORAGE_KEY];
          if (isThemeId(syncedTheme)) {
            applyAndStoreDefault(syncedTheme);
          }
        }
        if (spaceMutationVersionRef.current === spaceVersionAtStart) {
          const syncedSpaceThemes = result[SPACE_THEMES_STORAGE_KEY];
          if (isPlainRecord(syncedSpaceThemes)) {
            applyAndStoreSpaceThemes(sanitizeSpaceThemes(syncedSpaceThemes));
          }
        }
      })
      .catch((error) => {
        console.error('Failed to read theme from storage:', error);
      });

    const unsubscribeStorage = storage.subscribe(
      (changes: StorageChangeMap, areaName: StorageAreaName) => {
        if (areaName !== 'sync') {
          return;
        }
        const nextTheme = changes[THEME_STORAGE_KEY]?.newValue;
        if (isThemeId(nextTheme)) {
          defaultMutationVersionRef.current += 1;
          applyAndStoreDefault(nextTheme);
        }
        if (Object.hasOwn(changes, SPACE_THEMES_STORAGE_KEY)) {
          const nextRawSpaceThemes = changes[SPACE_THEMES_STORAGE_KEY]?.newValue;
          if (nextRawSpaceThemes === undefined) {
            spaceMutationVersionRef.current += 1;
            applyAndStoreSpaceThemes({});
          } else if (isPlainRecord(nextRawSpaceThemes)) {
            spaceMutationVersionRef.current += 1;
            applyAndStoreSpaceThemes(sanitizeSpaceThemes(nextRawSpaceThemes));
          }
        }
      },
    );

    const unsubscribeFastCache = storage.subscribeFastCache((key, newValue) => {
      if (key === THEME_STORAGE_KEY && isThemeId(newValue)) {
        defaultMutationVersionRef.current += 1;
        setDefaultTheme(newValue);
        return;
      }
      if (key === SPACE_THEMES_STORAGE_KEY) {
        if (newValue === null) {
          spaceMutationVersionRef.current += 1;
          spaceThemesRef.current = {};
          setSpaceThemes({});
          return;
        }
        try {
          const parsed: unknown = JSON.parse(newValue);
          if (isPlainRecord(parsed)) {
            spaceMutationVersionRef.current += 1;
            const nextSpaceThemes = sanitizeSpaceThemes(parsed);
            spaceThemesRef.current = nextSpaceThemes;
            setSpaceThemes(nextSpaceThemes);
          }
        } catch {
          // Ignore corrupt JSON from cross-tab storage events
        }
      }
    });

    return () => {
      isActive = false;
      unsubscribeStorage();
      unsubscribeFastCache();
    };
  }, [applyAndStoreDefault, applyAndStoreSpaceThemes, storage]);

  return useMemo(
    () => ({ theme, defaultTheme, isSpaceOverride, setTheme }),
    [defaultTheme, isSpaceOverride, setTheme, theme],
  );
}

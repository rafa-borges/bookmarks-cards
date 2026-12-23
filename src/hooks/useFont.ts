import { useCallback, useEffect, useState } from 'react';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { StorageAreaName, StorageChangeMap, StorageProvider } from '../platform/types.ts';
import {
  applyFontToDocument,
  DEFAULT_FONT_ID,
  FONT_STORAGE_KEY,
  type FontId,
  isFontId,
} from '../themes/fonts.ts';

function readFastFont(storage?: Pick<StorageProvider, 'readFastCache'>): FontId {
  try {
    const stored = storage
      ? storage.readFastCache(FONT_STORAGE_KEY)
      : window.localStorage.getItem(FONT_STORAGE_KEY);
    return isFontId(stored) ? stored : DEFAULT_FONT_ID;
  } catch {
    return DEFAULT_FONT_ID;
  }
}

export function initFontSync(storage?: Pick<StorageProvider, 'readFastCache'>): FontId {
  const initialFont = readFastFont(storage);
  applyFontToDocument(initialFont);
  return initialFont;
}

interface UseFontResult {
  font: FontId;
  setFont: (fontId: FontId) => void;
}

export function useFont(): UseFontResult {
  const { storage } = usePlatform();
  const [font, setFontState] = useState<FontId>(() => initFontSync(storage));

  const applyAndStore = useCallback(
    (nextFont: FontId) => {
      setFontState(nextFont);
      applyFontToDocument(nextFont);
      storage.writeFastCache(FONT_STORAGE_KEY, nextFont);
    },
    [storage],
  );

  const setFont = useCallback(
    (nextFont: FontId) => {
      applyAndStore(nextFont);

      void storage.set('sync', { [FONT_STORAGE_KEY]: nextFont }).catch((error) => {
        console.error('Failed to persist font to storage:', error);
      });
    },
    [applyAndStore, storage],
  );

  useEffect(() => {
    let isActive = true;

    const cachedFont = initFontSync(storage);
    setFontState(cachedFont);

    void storage
      .get('sync', FONT_STORAGE_KEY)
      .then((result) => {
        if (!isActive) {
          return;
        }
        const syncedFont = result?.[FONT_STORAGE_KEY];
        if (isFontId(syncedFont)) {
          applyAndStore(syncedFont);
        }
      })
      .catch((error) => {
        console.error('Failed to read font from storage:', error);
      });

    const unsubscribeStorage = storage.subscribe(
      (changes: StorageChangeMap, areaName: StorageAreaName) => {
        if (areaName !== 'sync') {
          return;
        }
        const nextValue = changes[FONT_STORAGE_KEY]?.newValue;
        if (isFontId(nextValue)) {
          applyAndStore(nextValue);
        }
      },
    );

    const unsubscribeFastCache = storage.subscribeFastCache((key, newValue) => {
      if (key === FONT_STORAGE_KEY && isFontId(newValue)) {
        applyAndStore(newValue);
      }
    });

    return () => {
      isActive = false;
      unsubscribeStorage();
      unsubscribeFastCache();
    };
  }, [applyAndStore, storage]);

  return { font, setFont };
}

import { useCallback, useEffect, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import {
  applyFontToDocument,
  DEFAULT_FONT_ID,
  FONT_STORAGE_KEY,
  type FontId,
  isFontId,
} from '../themes/fonts.ts';

function readLocalFont(): FontId {
  try {
    const stored = window.localStorage.getItem(FONT_STORAGE_KEY);
    return isFontId(stored) ? stored : DEFAULT_FONT_ID;
  } catch {
    return DEFAULT_FONT_ID;
  }
}

function writeLocalFont(fontId: FontId): void {
  try {
    window.localStorage.setItem(FONT_STORAGE_KEY, fontId);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function initFontSync(): FontId {
  const initialFont = readLocalFont();
  applyFontToDocument(initialFont);
  return initialFont;
}

interface UseFontResult {
  font: FontId;
  setFont: (fontId: FontId) => void;
}

export function useFont(): UseFontResult {
  const [font, setFontState] = useState<FontId>(() => initFontSync());

  const applyAndStore = useCallback((nextFont: FontId) => {
    setFontState(nextFont);
    applyFontToDocument(nextFont);
    writeLocalFont(nextFont);
  }, []);

  const setFont = useCallback(
    (nextFont: FontId) => {
      applyAndStore(nextFont);

      const browser = getBrowserInstance();
      if (browser?.storage?.sync?.set) {
        void Promise.resolve(browser.storage.sync.set({ [FONT_STORAGE_KEY]: nextFont })).catch(
          (error) => {
            console.error('Failed to persist font to chrome.storage.sync:', error);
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
      void Promise.resolve(browser.storage.sync.get(FONT_STORAGE_KEY))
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
          console.error('Failed to read font from chrome.storage.sync:', error);
        });
    }

    const handleChromeStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'sync') {
        return;
      }
      const nextValue = changes[FONT_STORAGE_KEY]?.newValue;
      if (isFontId(nextValue)) {
        applyAndStore(nextValue);
      }
    };

    const handleWindowStorage = (event: StorageEvent) => {
      if (event.key === FONT_STORAGE_KEY && isFontId(event.newValue)) {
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

  return { font, setFont };
}

import { useCallback, useEffect, useMemo } from 'react';
import type { StorageProvider } from '../platform/types.ts';
import {
  applyFontToDocument,
  DEFAULT_FONT_ID,
  FONT_STORAGE_KEY,
  type FontId,
  isFontId,
} from '../themes/fonts.ts';
import { readFastCacheValue, useSyncedStorage } from './useSyncedStorage.ts';

function parseFont(raw: string | null): FontId {
  return isFontId(raw) ? raw : DEFAULT_FONT_ID;
}

export function initFontSync(storage?: Pick<StorageProvider, 'readFastCache'>): FontId {
  const initialFont = storage
    ? readFastCacheValue(storage, FONT_STORAGE_KEY, parseFont)
    : (() => {
        try {
          return parseFont(window.localStorage.getItem(FONT_STORAGE_KEY));
        } catch {
          return DEFAULT_FONT_ID;
        }
      })();
  applyFontToDocument(initialFont);
  return initialFont;
}

interface UseFontResult {
  font: FontId;
  setFont: (fontId: FontId) => void;
}

export function useFont(): UseFontResult {
  const { value: font, setValue } = useSyncedStorage<FontId>({
    key: FONT_STORAGE_KEY,
    area: 'sync',
    parseFastCache: parseFont,
    serializeFastCache: (nextFont) => nextFont,
    parseStorageValue: (raw) => (isFontId(raw) ? { valid: true, value: raw } : { valid: false }),
    onExternalChange: applyFontToDocument,
    errorLabel: 'font',
  });

  useEffect(() => {
    applyFontToDocument(font);
  }, [font]);

  const setFont = useCallback(
    (nextFont: FontId) => {
      applyFontToDocument(nextFont);
      setValue(nextFont);
    },
    [setValue],
  );

  return useMemo(() => ({ font, setFont }), [font, setFont]);
}

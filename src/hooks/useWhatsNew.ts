import { useCallback, useMemo } from 'react';
import {
  LATEST_WHATS_NEW,
  WHATS_NEW_STORAGE_KEY,
  type WhatsNewRelease,
} from '../data/whats-new.ts';
import { useSyncedStorage } from './useSyncedStorage.ts';

function parseLastSeenVersion(raw: string | null): string | null {
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

interface UseWhatsNewResult {
  release: WhatsNewRelease | null;
  isBannerVisible: boolean;
  dismiss: () => void;
}

export function useWhatsNew(release: WhatsNewRelease | null = LATEST_WHATS_NEW): UseWhatsNewResult {
  const { value: lastSeenVersion, setValue } = useSyncedStorage<string | null>({
    key: WHATS_NEW_STORAGE_KEY,
    area: 'sync',
    parseFastCache: parseLastSeenVersion,
    serializeFastCache: (version) => version,
    parseStorageValue: (raw) => {
      if (raw === undefined || raw === null) {
        return { valid: true, value: null };
      }
      if (typeof raw === 'string' && raw.length > 0) {
        return { valid: true, value: raw };
      }
      return { valid: false };
    },
    errorLabel: 'last seen version',
  });

  const dismiss = useCallback(() => {
    if (!release) {
      return;
    }
    setValue(release.version);
  }, [release, setValue]);

  const isBannerVisible = Boolean(release && lastSeenVersion !== release.version);

  return useMemo(
    () => ({
      release,
      isBannerVisible,
      dismiss,
    }),
    [dismiss, isBannerVisible, release],
  );
}

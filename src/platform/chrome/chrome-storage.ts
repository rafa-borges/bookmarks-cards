import type { StorageAreaName, StorageChangeMap, StorageProvider, Unsubscribe } from '../types.ts';

function resolveChromeArea(
  browser: typeof chrome | undefined,
  area: StorageAreaName,
): chrome.storage.StorageArea | undefined {
  if (!browser?.storage) {
    return undefined;
  }
  if (area === 'sync') {
    return browser.storage.sync;
  }
  if (area === 'session') {
    return browser.storage.session ?? browser.storage.local;
  }
  return browser.storage.local;
}

export function createChromeStorageProvider(
  getBrowser: () => typeof chrome | undefined,
): StorageProvider {
  return {
    readFastCache(key: string): string | null {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },

    writeFastCache(key: string, value: string): void {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignore storage errors in restricted environments
      }
    },

    removeFastCache(key: string): void {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage errors in restricted environments
      }
    },

    async get(
      area: StorageAreaName,
      keys: string | readonly string[],
    ): Promise<Record<string, unknown>> {
      const storageArea = resolveChromeArea(getBrowser(), area);
      if (!storageArea?.get) {
        return {};
      }
      const keyArg = Array.isArray(keys) ? [...keys] : (keys as string);
      const result = await Promise.resolve(storageArea.get(keyArg));
      return (result ?? {}) as Record<string, unknown>;
    },

    async set(area: StorageAreaName, items: Record<string, unknown>): Promise<void> {
      const storageArea = resolveChromeArea(getBrowser(), area);
      if (!storageArea?.set) {
        return;
      }
      await Promise.resolve(storageArea.set(items));
    },

    subscribe(listener: (changes: StorageChangeMap, area: StorageAreaName) => void): Unsubscribe {
      const event = getBrowser()?.storage?.onChanged;
      if (!event?.addListener) {
        return () => {};
      }

      const handleChange = (
        changes: Record<string, chrome.storage.StorageChange>,
        areaName: string,
      ) => {
        if (areaName !== 'sync' && areaName !== 'local' && areaName !== 'session') {
          return;
        }
        const normalized: StorageChangeMap = {};
        for (const [key, change] of Object.entries(changes)) {
          normalized[key] = {
            oldValue: change.oldValue,
            newValue: change.newValue,
          };
        }
        listener(normalized, areaName);
      };

      event.addListener(handleChange);
      return () => {
        event.removeListener(handleChange);
      };
    },

    subscribeFastCache(listener: (key: string, newValue: string | null) => void): Unsubscribe {
      if (typeof window === 'undefined') {
        return () => {};
      }
      const handleStorage = (event: StorageEvent) => {
        if (event.key !== null) {
          listener(event.key, event.newValue);
        }
      };
      window.addEventListener('storage', handleStorage);
      return () => {
        window.removeEventListener('storage', handleStorage);
      };
    },
  };
}

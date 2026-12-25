import type { StorageAreaName, StorageChangeMap, StorageProvider, Unsubscribe } from '../types.ts';
import {
  type SimulatedRuntimeContext,
  safeReadLocalStorage,
  safeRemoveLocalStorage,
  safeWriteLocalStorage,
} from './simulated-state.ts';

export function createSimulatedStorageProvider(ctx: SimulatedRuntimeContext): StorageProvider {
  const readAreaValue = (area: StorageAreaName, key: string): unknown => {
    if (ctx.persistence === 'localStorage') {
      const raw = safeReadLocalStorage(`${ctx.areaPrefix(area)}${key}`);
      if (raw === null) {
        return undefined;
      }
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        return undefined;
      }
    }
    return ctx.memoryAreas[area].get(key);
  };

  const writeAreaValue = (area: StorageAreaName, key: string, value: unknown): void => {
    if (ctx.persistence === 'localStorage') {
      safeWriteLocalStorage(`${ctx.areaPrefix(area)}${key}`, JSON.stringify(value));
    } else {
      ctx.memoryAreas[area].set(key, value);
    }
  };

  return {
    readFastCache(key: string): string | null {
      if (ctx.persistence === 'localStorage') {
        return safeReadLocalStorage(`${ctx.fastCachePrefix}${key}`);
      }
      return ctx.memoryFastCache.get(key) ?? null;
    },

    writeFastCache(key: string, value: string): void {
      if (ctx.persistence === 'localStorage') {
        safeWriteLocalStorage(`${ctx.fastCachePrefix}${key}`, value);
      } else {
        ctx.memoryFastCache.set(key, value);
      }
    },

    removeFastCache(key: string): void {
      if (ctx.persistence === 'localStorage') {
        safeRemoveLocalStorage(`${ctx.fastCachePrefix}${key}`);
      } else {
        ctx.memoryFastCache.delete(key);
      }
    },

    async get(
      area: StorageAreaName,
      keys: string | readonly string[],
    ): Promise<Record<string, unknown>> {
      const keyList = Array.isArray(keys) ? keys : [keys as string];
      const result: Record<string, unknown> = {};
      for (const key of keyList) {
        const val = readAreaValue(area, key);
        if (val !== undefined) {
          result[key] = val;
        }
      }
      return result;
    },

    async set(area: StorageAreaName, items: Record<string, unknown>): Promise<void> {
      const changes: StorageChangeMap = {};
      for (const [key, newValue] of Object.entries(items)) {
        const oldValue = readAreaValue(area, key);
        writeAreaValue(area, key, newValue);
        changes[key] = { oldValue, newValue };
      }
      for (const listener of ctx.storageListeners) {
        listener(changes, area);
      }
    },

    subscribe(listener: (changes: StorageChangeMap, area: StorageAreaName) => void): Unsubscribe {
      ctx.storageListeners.add(listener);
      return () => {
        ctx.storageListeners.delete(listener);
      };
    },

    subscribeFastCache(listener: (key: string, newValue: string | null) => void): Unsubscribe {
      ctx.fastCacheListeners.add(listener);
      return () => {
        ctx.fastCacheListeners.delete(listener);
      };
    },
  };
}

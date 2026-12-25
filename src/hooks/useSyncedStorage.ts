import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlatform } from '../platform/PlatformContext.tsx';
import type { StorageAreaName, StorageChangeMap, StorageProvider } from '../platform/types.ts';

export interface UseSyncedStorageOptions<T> {
  readonly key: string;
  readonly area: StorageAreaName;
  readonly parseFastCache: (raw: string | null) => T;
  readonly serializeFastCache: (value: T) => string | null;
  readonly parseStorageValue: (
    raw: unknown,
  ) => { readonly valid: true; readonly value: T } | { readonly valid: false };
  readonly serializeStorageValue?: (value: T) => unknown;
  readonly onExternalChange?: (value: T) => void;
  readonly errorLabel?: string;
}

export interface UseSyncedStorageResult<T> {
  readonly value: T;
  readonly setValue: (nextValue: T) => void;
  readonly valueRef: React.RefObject<T>;
}

export function readFastCacheValue<T>(
  storage: Pick<StorageProvider, 'readFastCache'>,
  key: string,
  parse: (raw: string | null) => T,
): T {
  try {
    return parse(storage.readFastCache(key));
  } catch {
    return parse(null);
  }
}

function syncFastCache(storage: StorageProvider, key: string, serialized: string | null): void {
  if (serialized === null) {
    storage.removeFastCache(key);
  } else {
    storage.writeFastCache(key, serialized);
  }
}

export function useSyncedStorage<T>({
  key,
  area,
  parseFastCache,
  serializeFastCache,
  parseStorageValue,
  serializeStorageValue,
  onExternalChange,
  errorLabel,
}: UseSyncedStorageOptions<T>): UseSyncedStorageResult<T> {
  const { storage } = usePlatform();

  const callbacksRef = useRef({
    parseFastCache,
    serializeFastCache,
    parseStorageValue,
    serializeStorageValue,
    onExternalChange,
    errorLabel,
  });

  useEffect(() => {
    callbacksRef.current = {
      parseFastCache,
      serializeFastCache,
      parseStorageValue,
      serializeStorageValue,
      onExternalChange,
      errorLabel,
    };
  });

  const [value, setValueState] = useState<T>(() =>
    readFastCacheValue(storage, key, parseFastCache),
  );
  const valueRef = useRef<T>(value);
  const localMutationVersionRef = useRef(0);

  const applyValue = useCallback(
    (nextValue: T, notifyExternal: boolean) => {
      valueRef.current = nextValue;
      setValueState(nextValue);
      syncFastCache(storage, key, callbacksRef.current.serializeFastCache(nextValue));
      if (notifyExternal) {
        callbacksRef.current.onExternalChange?.(nextValue);
      }
    },
    [key, storage],
  );

  const setValue = useCallback(
    (nextValue: T) => {
      localMutationVersionRef.current += 1;
      applyValue(nextValue, false);

      const storedPayload = callbacksRef.current.serializeStorageValue
        ? callbacksRef.current.serializeStorageValue(nextValue)
        : nextValue;

      try {
        void Promise.resolve(storage.set(area, { [key]: storedPayload })).catch((error) => {
          console.error(
            `Failed to persist ${callbacksRef.current.errorLabel ?? key} to storage:`,
            error,
          );
        });
      } catch (error) {
        console.error(
          `Failed to persist ${callbacksRef.current.errorLabel ?? key} to storage:`,
          error,
        );
      }
    },
    [applyValue, area, key, storage],
  );

  useEffect(() => {
    let isActive = true;
    const mutationVersionAtStart = localMutationVersionRef.current;

    const cached = readFastCacheValue(storage, key, callbacksRef.current.parseFastCache);
    valueRef.current = cached;
    setValueState(cached);
    callbacksRef.current.onExternalChange?.(cached);

    try {
      void Promise.resolve(storage.get(area, key))
        .then((result) => {
          if (!isActive || localMutationVersionRef.current !== mutationVersionAtStart) {
            return;
          }
          if (!result || !Object.hasOwn(result, key)) {
            return;
          }
          const parsed = callbacksRef.current.parseStorageValue(result[key]);
          if (parsed.valid) {
            applyValue(parsed.value, true);
          }
        })
        .catch((error) => {
          console.error(
            `Failed to read ${callbacksRef.current.errorLabel ?? key} from storage:`,
            error,
          );
        });
    } catch (error) {
      console.error(
        `Failed to read ${callbacksRef.current.errorLabel ?? key} from storage:`,
        error,
      );
    }

    const unsubscribeStorage = storage.subscribe(
      (changes: StorageChangeMap, areaName: StorageAreaName) => {
        if (areaName !== area || !(key in changes)) {
          return;
        }
        const parsed = callbacksRef.current.parseStorageValue(changes[key]?.newValue);
        if (parsed.valid) {
          localMutationVersionRef.current += 1;
          applyValue(parsed.value, true);
        }
      },
    );

    const unsubscribeFastCache = storage.subscribeFastCache((changedKey, newValue) => {
      if (changedKey !== key) {
        return;
      }
      const nextValue = callbacksRef.current.parseFastCache(newValue);
      localMutationVersionRef.current += 1;
      applyValue(nextValue, true);
    });

    return () => {
      isActive = false;
      unsubscribeStorage();
      unsubscribeFastCache();
    };
  }, [applyValue, area, key, storage]);

  return { value, setValue, valueRef };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePlatform } from '../platform/PlatformContext.tsx';

export interface UseHistoryPermissionOptions {
  readonly enabled?: boolean;
}

export interface UseHistoryPermissionResult {
  readonly hasHistoryPermission: boolean;
  readonly isHistoryApiAvailable: boolean;
  readonly requestHistoryPermission: () => Promise<boolean>;
  readonly revokeHistoryPermission: () => Promise<void>;
}

export function useHistoryPermission(
  options: UseHistoryPermissionOptions = {},
): UseHistoryPermissionResult {
  const { enabled = true } = options;
  const platform = usePlatform();
  const [hasHistoryPermission, setHasHistoryPermission] = useState(false);

  const isHistoryApiAvailable = platform.history.isAvailable;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isActive = true;

    void Promise.resolve(platform.history.hasPermission())
      .then((granted) => {
        if (isActive) {
          setHasHistoryPermission(Boolean(granted));
        }
      })
      .catch((error) => {
        console.error('Failed to check history permission:', error);
      });

    const unsubscribe = platform.history.subscribePermission((granted) => {
      setHasHistoryPermission(Boolean(granted));
    });

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [enabled, platform]);

  // Must invoke history.requestPermission synchronously inside the user click turn (no await before it)
  const requestHistoryPermission = useCallback((): Promise<boolean> => {
    if (!platform.history.isAvailable) {
      return Promise.resolve(false);
    }

    try {
      return Promise.resolve(platform.history.requestPermission())
        .then((granted) => {
          const isGranted = Boolean(granted);
          setHasHistoryPermission(isGranted);
          return isGranted;
        })
        .catch((error) => {
          console.error('Failed to request history permission:', error);
          return false;
        });
    } catch (error) {
      console.error('Failed to request history permission:', error);
      return Promise.resolve(false);
    }
  }, [platform]);

  const revokeHistoryPermission = useCallback(async (): Promise<void> => {
    if (!platform.history.isAvailable) {
      return;
    }

    try {
      const removed = await platform.history.revokePermission();
      if (removed) {
        setHasHistoryPermission(false);
      }
    } catch (error) {
      console.error('Failed to revoke history permission:', error);
    }
  }, [platform]);

  return useMemo(
    () => ({
      hasHistoryPermission,
      isHistoryApiAvailable,
      requestHistoryPermission,
      revokeHistoryPermission,
    }),
    [
      hasHistoryPermission,
      isHistoryApiAvailable,
      requestHistoryPermission,
      revokeHistoryPermission,
    ],
  );
}

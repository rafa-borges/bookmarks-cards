import { useCallback, useEffect, useState } from 'react';
import { getBrowserInstance } from '../helpers/browser-instance.ts';

export interface UseHistoryPermissionOptions {
  readonly enabled?: boolean;
}

export interface UseHistoryPermissionResult {
  readonly hasHistoryPermission: boolean;
  readonly isHistoryApiAvailable: boolean;
  readonly requestHistoryPermission: () => Promise<boolean>;
  readonly revokeHistoryPermission: () => Promise<void>;
}

const HISTORY_PERMISSIONS_REQUEST: chrome.permissions.Permissions = {
  permissions: ['history'],
};

export function useHistoryPermission(
  options: UseHistoryPermissionOptions = {},
): UseHistoryPermissionResult {
  const { enabled = true } = options;
  const [hasHistoryPermission, setHasHistoryPermission] = useState(false);

  const isHistoryApiAvailable = Boolean(getBrowserInstance()?.permissions?.request);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isActive = true;
    const browser = getBrowserInstance();

    if (browser?.permissions?.contains) {
      void Promise.resolve(browser.permissions.contains(HISTORY_PERMISSIONS_REQUEST))
        .then((granted) => {
          if (isActive) {
            setHasHistoryPermission(Boolean(granted));
          }
        })
        .catch((error) => {
          console.error('Failed to check history permission:', error);
        });
    }

    const handlePermissionsAdded = (permissions: chrome.permissions.Permissions) => {
      if (permissions.permissions?.includes('history')) {
        setHasHistoryPermission(true);
      }
    };

    const handlePermissionsRemoved = (permissions: chrome.permissions.Permissions) => {
      if (permissions.permissions?.includes('history')) {
        setHasHistoryPermission(false);
      }
    };

    browser?.permissions?.onAdded?.addListener(handlePermissionsAdded);
    browser?.permissions?.onRemoved?.addListener(handlePermissionsRemoved);

    return () => {
      isActive = false;
      browser?.permissions?.onAdded?.removeListener(handlePermissionsAdded);
      browser?.permissions?.onRemoved?.removeListener(handlePermissionsRemoved);
    };
  }, [enabled]);

  // Must invoke permissions.request synchronously inside the user click turn (no await before it)
  const requestHistoryPermission = useCallback((): Promise<boolean> => {
    const browser = getBrowserInstance();
    if (!browser?.permissions?.request) {
      return Promise.resolve(false);
    }

    try {
      return Promise.resolve(browser.permissions.request(HISTORY_PERMISSIONS_REQUEST))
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
  }, []);

  const revokeHistoryPermission = useCallback(async (): Promise<void> => {
    const browser = getBrowserInstance();
    if (!browser?.permissions?.remove) {
      return;
    }

    try {
      const removed = await browser.permissions.remove(HISTORY_PERMISSIONS_REQUEST);
      if (removed) {
        setHasHistoryPermission(false);
      }
    } catch (error) {
      console.error('Failed to revoke history permission:', error);
    }
  }, []);

  return {
    hasHistoryPermission,
    isHistoryApiAvailable,
    requestHistoryPermission,
    revokeHistoryPermission,
  };
}

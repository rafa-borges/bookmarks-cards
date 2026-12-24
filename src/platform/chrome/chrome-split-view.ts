import {
  DEFAULT_SPLIT_VIEW_SETTINGS,
  isSplitViewApiSupported,
  readSplitViewSession,
  readSplitViewSettings,
  SPLIT_VIEW_MESSAGE_TYPE,
  SPLIT_VIEW_SESSION_KEY,
  SPLIT_VIEW_SETTINGS_KEY,
  type SplitViewRuntimeMessage,
  writeSplitViewSettings,
} from '../../helpers/split-view.ts';
import {
  dismissPausedPairById,
  restorePausedPairById,
} from '../../helpers/split-view-controller.ts';
import type { SplitViewProvider, SplitViewStateSnapshot, Unsubscribe } from '../types.ts';

function isMissingReceiverError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return error.message.includes('Receiving end does not exist');
}

async function sendSplitViewMessage(
  browser: typeof chrome | undefined,
  message: SplitViewRuntimeMessage,
): Promise<boolean> {
  if (!browser?.runtime?.sendMessage) {
    return false;
  }
  try {
    await Promise.resolve(browser.runtime.sendMessage(message));
    return true;
  } catch (error) {
    if (isMissingReceiverError(error)) {
      return false;
    }
    throw error;
  }
}

export function createChromeSplitViewProvider(
  getBrowser: () => typeof chrome | undefined,
): SplitViewProvider {
  return {
    get isSupported(): boolean {
      return isSplitViewApiSupported(getBrowser());
    },

    async getState(): Promise<SplitViewStateSnapshot> {
      const browser = getBrowser();
      if (!browser) {
        return {
          settings: { ...DEFAULT_SPLIT_VIEW_SETTINGS },
          windowId: null,
          pausedPairs: [],
        };
      }

      const [settings, session, currentWin] = await Promise.all([
        readSplitViewSettings(browser),
        readSplitViewSession(browser),
        browser.windows?.getCurrent ? browser.windows.getCurrent() : Promise.resolve(undefined),
      ]);

      const windowId = typeof currentWin?.id === 'number' ? currentWin.id : null;
      const pausedPairs =
        windowId !== null ? session.pausedPairs.filter((pair) => pair.windowId === windowId) : [];

      return {
        settings,
        windowId,
        pausedPairs,
      };
    },

    async setEnabled(enabled: boolean): Promise<void> {
      await writeSplitViewSettings({ enabled }, getBrowser());
    },

    async restorePair(windowId: number, pairId: string): Promise<void> {
      const browser = getBrowser();
      const dispatched = await sendSplitViewMessage(browser, {
        type: SPLIT_VIEW_MESSAGE_TYPE,
        action: 'restore-pair',
        windowId,
        pairId,
      });
      if (!dispatched) {
        await restorePausedPairById(windowId, pairId, browser);
      }
    },

    async dismissPair(pairId: string): Promise<void> {
      const browser = getBrowser();
      const dispatched = await sendSplitViewMessage(browser, {
        type: SPLIT_VIEW_MESSAGE_TYPE,
        action: 'dismiss-pair',
        pairId,
      });
      if (!dispatched) {
        await dismissPausedPairById(pairId, browser);
      }
    },

    subscribe(listener: () => void): Unsubscribe {
      const event = getBrowser()?.storage?.onChanged;
      if (!event?.addListener) {
        return () => {};
      }

      const handleChange = (
        changes: Record<string, chrome.storage.StorageChange>,
        areaName: string,
      ) => {
        if (
          (areaName === 'local' && SPLIT_VIEW_SETTINGS_KEY in changes) ||
          SPLIT_VIEW_SESSION_KEY in changes
        ) {
          listener();
        }
      };

      event.addListener(handleChange);
      return () => {
        event.removeListener(handleChange);
      };
    },
  };
}

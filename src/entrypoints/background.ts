import { defineBackground } from 'wxt/utils/define-background';
import { getBrowserInstance } from '../helpers/browser-instance.ts';
import {
  getSplitViewIdNone,
  isSplitViewApiSupported,
  SPLIT_VIEW_SETTINGS_KEY,
  sanitizeSplitViewSettings,
} from '../helpers/split-view.ts';
import {
  cleanupRemovedWindow,
  cleanupTabFromPausedPairs,
  handleWindowBoundsChanged,
  reconcileAllWindows,
  syncWindowBuckets,
} from '../helpers/split-view-controller.ts';

const BOUNDS_DEBOUNCE_MS = 350;

export function registerSplitViewBackgroundListeners(
  browser: typeof chrome | undefined = getBrowserInstance(),
): void {
  if (!browser) {
    return;
  }

  const pendingTimers = new Map<number, ReturnType<typeof setTimeout>>();

  const scheduleBoundsEvaluation = (windowId: number) => {
    const existing = pendingTimers.get(windowId);
    if (existing !== undefined) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      pendingTimers.delete(windowId);
      void handleWindowBoundsChanged(windowId, browser);
    }, BOUNDS_DEBOUNCE_MS);
    pendingTimers.set(windowId, timer);
  };

  browser.windows?.onBoundsChanged?.addListener((win) => {
    if (typeof win.id !== 'number' || win.type !== 'normal' || win.state === 'minimized') {
      return;
    }
    scheduleBoundsEvaluation(win.id);
  });

  // Fallback for OS display switches where bounds may change without firing onBoundsChanged
  browser.windows?.onFocusChanged?.addListener((windowId) => {
    const noneId = browser.windows?.WINDOW_ID_NONE ?? -1;
    if (typeof windowId !== 'number' || windowId === noneId || windowId < 0) {
      return;
    }
    scheduleBoundsEvaluation(windowId);
  });

  browser.windows?.onCreated?.addListener(() => {
    void syncWindowBuckets(browser);
  });

  browser.windows?.onRemoved?.addListener((windowId) => {
    const existing = pendingTimers.get(windowId);
    if (existing !== undefined) {
      clearTimeout(existing);
      pendingTimers.delete(windowId);
    }
    void cleanupRemovedWindow(windowId, browser);
  });

  browser.tabs?.onRemoved?.addListener((tabId) => {
    void cleanupTabFromPausedPairs(tabId, browser);
  });

  browser.tabs?.onDetached?.addListener((tabId) => {
    void cleanupTabFromPausedPairs(tabId, browser);
  });

  browser.tabs?.onUpdated?.addListener((tabId, changeInfo) => {
    const nextSplitId = changeInfo.splitViewId;
    if (typeof nextSplitId !== 'number') {
      return;
    }
    const noneValue = getSplitViewIdNone(browser);
    if (nextSplitId !== noneValue && nextSplitId >= 0) {
      void cleanupTabFromPausedPairs(tabId, browser);
    }
  });

  browser.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local' || !(SPLIT_VIEW_SETTINGS_KEY in changes)) {
      return;
    }
    const prev = sanitizeSplitViewSettings(changes[SPLIT_VIEW_SETTINGS_KEY]?.oldValue);
    const next = sanitizeSplitViewSettings(changes[SPLIT_VIEW_SETTINGS_KEY]?.newValue);
    if (next.enabled && !prev.enabled) {
      void reconcileAllWindows(browser, { force: true });
    } else {
      void syncWindowBuckets(browser);
    }
  });

  browser.runtime?.onInstalled?.addListener(() => {
    void reconcileAllWindows(browser, { force: false });
  });

  browser.runtime?.onStartup?.addListener(() => {
    void reconcileAllWindows(browser, { force: false });
  });

  if (isSplitViewApiSupported(browser)) {
    void reconcileAllWindows(browser, { force: false });
  }
}

export default defineBackground(() => {
  registerSplitViewBackgroundListeners();
});

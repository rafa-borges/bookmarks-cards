// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerSplitViewBackgroundListeners } from '../entrypoints/background.ts';
import * as controller from '../helpers/split-view-controller.ts';
import { SPLIT_VIEW_MESSAGE_TYPE, SPLIT_VIEW_SETTINGS_KEY } from '../helpers/split-view-shared.ts';

function createEventStub<T extends (...args: never[]) => unknown>() {
  const listeners = new Set<T>();
  return {
    addListener: vi.fn((listener: T) => {
      listeners.add(listener);
    }),
    removeListener: vi.fn((listener: T) => {
      listeners.delete(listener);
    }),
    emit: (...args: Parameters<T>) => {
      for (const listener of listeners) {
        listener(...args);
      }
    },
    get firstListener(): T | undefined {
      return Array.from(listeners)[0];
    },
  };
}

function createMockChrome() {
  const windows = {
    WINDOW_ID_NONE: -1,
    onBoundsChanged: createEventStub<(win: Partial<chrome.windows.Window>) => void>(),
    onFocusChanged: createEventStub<(windowId: number) => void>(),
    onCreated: createEventStub<() => void>(),
    onRemoved: createEventStub<(windowId: number) => void>(),
  };

  const tabs = {
    SPLIT_VIEW_ID_NONE: -1,
    createSplit: vi.fn(),
    unsplit: vi.fn(),
    onRemoved: createEventStub<(tabId: number) => void>(),
    onDetached: createEventStub<(tabId: number) => void>(),
    onUpdated: createEventStub<(tabId: number, changeInfo: { splitViewId?: number }) => void>(),
  };

  const storage = {
    onChanged:
      createEventStub<
        (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
      >(),
  };

  const runtime = {
    onInstalled: createEventStub<() => void>(),
    onStartup: createEventStub<() => void>(),
    onMessage:
      createEventStub<
        (
          message: unknown,
          sender: chrome.runtime.MessageSender,
          sendResponse: (response: unknown) => void,
        ) => boolean | undefined
      >(),
  };

  return { windows, tabs, storage, runtime } as unknown as typeof chrome;
}

describe('registerSplitViewBackgroundListeners', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not reconcile unconditionally on registration, and wires bounds/focus/removed/tab/storage/lifecycle listeners', async () => {
    vi.useFakeTimers();

    const reconcileSpy = vi.spyOn(controller, 'reconcileAllWindows').mockResolvedValue(undefined);
    const syncBucketsSpy = vi.spyOn(controller, 'syncWindowBuckets').mockResolvedValue(undefined);
    const boundsSpy = vi
      .spyOn(controller, 'handleWindowBoundsChanged')
      .mockResolvedValue({ action: 'none', count: 0 });
    const cleanupWinSpy = vi.spyOn(controller, 'cleanupRemovedWindow').mockResolvedValue(undefined);
    const cleanupTabSpy = vi
      .spyOn(controller, 'cleanupTabFromPausedPairs')
      .mockResolvedValue(undefined);

    const mockChrome = createMockChrome();
    registerSplitViewBackgroundListeners(mockChrome);

    // Must NOT eagerly reconcile all windows on every SW cold start
    expect(reconcileSpy).not.toHaveBeenCalled();

    // Debounced bounds evaluation
    const onBoundsChanged = mockChrome.windows.onBoundsChanged as unknown as ReturnType<
      typeof createEventStub<(win: Partial<chrome.windows.Window>) => void>
    >;
    onBoundsChanged.emit({ id: 1, type: 'normal', state: 'normal' });
    onBoundsChanged.emit({ id: 1, type: 'normal', state: 'normal' });
    onBoundsChanged.emit({ id: 2, type: 'popup', state: 'normal' });
    onBoundsChanged.emit({ id: 3, type: 'normal', state: 'minimized' });

    vi.advanceTimersByTime(349);
    expect(boundsSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(boundsSpy).toHaveBeenCalledTimes(1);
    expect(boundsSpy).toHaveBeenCalledWith(1, mockChrome);

    // Focus changed fallback schedules evaluation and ignores WINDOW_ID_NONE
    const onFocusChanged = mockChrome.windows.onFocusChanged as unknown as ReturnType<
      typeof createEventStub<(windowId: number) => void>
    >;
    onFocusChanged.emit(-1);
    onFocusChanged.emit(4);
    vi.advanceTimersByTime(350);
    expect(boundsSpy).toHaveBeenCalledWith(4, mockChrome);

    // Window removed clears pending timer and cleans up window
    const onRemoved = mockChrome.windows.onRemoved as unknown as ReturnType<
      typeof createEventStub<(windowId: number) => void>
    >;
    onFocusChanged.emit(5);
    onRemoved.emit(5);
    vi.advanceTimersByTime(350);
    expect(cleanupWinSpy).toHaveBeenCalledWith(5, mockChrome);
    expect(boundsSpy).not.toHaveBeenCalledWith(5, mockChrome);

    // Window created syncs buckets
    (
      mockChrome.windows.onCreated as unknown as ReturnType<typeof createEventStub<() => void>>
    ).emit();
    expect(syncBucketsSpy).toHaveBeenCalledTimes(1);

    // Tab removal/detach/splitView update clean up paused pairs
    (
      mockChrome.tabs.onRemoved as unknown as ReturnType<
        typeof createEventStub<(tabId: number) => void>
      >
    ).emit(10);
    (
      mockChrome.tabs.onDetached as unknown as ReturnType<
        typeof createEventStub<(tabId: number) => void>
      >
    ).emit(11);
    const onUpdated = mockChrome.tabs.onUpdated as unknown as ReturnType<
      typeof createEventStub<(tabId: number, changeInfo: { splitViewId?: number }) => void>
    >;
    onUpdated.emit(12, { splitViewId: -1 });
    onUpdated.emit(13, { splitViewId: 99 });
    expect(cleanupTabSpy).toHaveBeenCalledWith(10, mockChrome);
    expect(cleanupTabSpy).toHaveBeenCalledWith(11, mockChrome);
    expect(cleanupTabSpy).not.toHaveBeenCalledWith(12, mockChrome);
    expect(cleanupTabSpy).toHaveBeenCalledWith(13, mockChrome);

    // Storage toggle on force-reconciles; toggle off syncs buckets
    const onChanged = mockChrome.storage.onChanged as unknown as ReturnType<
      typeof createEventStub<
        (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void
      >
    >;
    onChanged.emit(
      { [SPLIT_VIEW_SETTINGS_KEY]: { oldValue: { enabled: false }, newValue: { enabled: true } } },
      'local',
    );
    expect(reconcileSpy).toHaveBeenCalledWith(mockChrome, { force: true });

    onChanged.emit(
      { [SPLIT_VIEW_SETTINGS_KEY]: { oldValue: { enabled: true }, newValue: { enabled: false } } },
      'local',
    );
    expect(syncBucketsSpy).toHaveBeenCalledTimes(2);

    // Lifecycle hooks reconcile without force
    (
      mockChrome.runtime.onInstalled as unknown as ReturnType<typeof createEventStub<() => void>>
    ).emit();
    (
      mockChrome.runtime.onStartup as unknown as ReturnType<typeof createEventStub<() => void>>
    ).emit();
    expect(reconcileSpy).toHaveBeenCalledWith(mockChrome, { force: false });
  });

  it('handles runtime.onMessage restore-pair and dismiss-pair mutations asynchronously', async () => {
    const restoreSpy = vi.spyOn(controller, 'restorePausedPairById').mockResolvedValue(true);
    const dismissSpy = vi.spyOn(controller, 'dismissPausedPairById').mockResolvedValue(undefined);

    const mockChrome = createMockChrome();
    registerSplitViewBackgroundListeners(mockChrome);

    const listener = (
      mockChrome.runtime.onMessage as unknown as ReturnType<
        typeof createEventStub<
          (
            message: unknown,
            sender: chrome.runtime.MessageSender,
            sendResponse: (response: unknown) => void,
          ) => boolean | undefined
        >
      >
    ).firstListener;

    expect(listener).toBeDefined();
    const sendResponse = vi.fn();

    // Unrelated message returns false
    expect(listener?.({ type: 'other' }, {} as chrome.runtime.MessageSender, sendResponse)).toBe(
      false,
    );

    // Restore message returns true and replies with { ok: true, restored: true }
    expect(
      listener?.(
        {
          type: SPLIT_VIEW_MESSAGE_TYPE,
          action: 'restore-pair',
          windowId: 2,
          pairId: '10:11',
        },
        {} as chrome.runtime.MessageSender,
        sendResponse,
      ),
    ).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(restoreSpy).toHaveBeenCalledWith(2, '10:11', mockChrome);
    expect(sendResponse).toHaveBeenCalledWith({ ok: true, restored: true });

    // Dismiss message returns true and replies with { ok: true }
    const sendResponse2 = vi.fn();
    expect(
      listener?.(
        {
          type: SPLIT_VIEW_MESSAGE_TYPE,
          action: 'dismiss-pair',
          pairId: '10:11',
        },
        {} as chrome.runtime.MessageSender,
        sendResponse2,
      ),
    ).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(dismissSpy).toHaveBeenCalledWith('10:11', mockChrome);
    expect(sendResponse2).toHaveBeenCalledWith({ ok: true });
  });
});

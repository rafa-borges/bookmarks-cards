import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { useSplitView } from './useSplitView.ts';

describe('useSplitView', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  it('hydrates state, handles setEnabled/restorePair/dismissPair, and memoizes return identity', async () => {
    const { platform, controller } = createTestPlatform({
      seed: {
        splitViewSupported: true,
        splitViewSettings: { enabled: false },
        pausedSplitPairs: [
          {
            id: '1:2',
            windowId: 1,
            leftTabId: 1,
            rightTabId: 2,
            leftTitle: 'GitHub',
            rightTitle: 'Docs',
            pausedAt: 1000,
          },
          {
            id: '3:4',
            windowId: 1,
            leftTabId: 3,
            rightTabId: 4,
            leftTitle: 'Mail',
            rightTitle: 'Calendar',
            pausedAt: 2000,
          },
        ],
      },
    });

    const { result, rerender } = renderHook(() => useSplitView(), {
      wrapper: createPlatformWrapper(platform),
    });

    await waitFor(() => {
      expect(result.current.windowId).toBe(1);
      expect(result.current.pausedPairs).toHaveLength(2);
    });

    // Memoized return object stays referentially stable across unrelated rerenders
    const prevRef = result.current;
    rerender();
    expect(result.current).toBe(prevRef);

    act(() => {
      result.current.setEnabled(true);
    });
    expect(result.current.settings.enabled).toBe(true);

    await act(async () => {
      await result.current.restorePair('1:2');
    });
    expect(result.current.pausedPairs.map((pair) => pair.id)).toEqual(['3:4']);

    await act(async () => {
      await result.current.dismissPair('3:4');
    });
    expect(result.current.pausedPairs).toHaveLength(0);

    // Subscribed external update refreshes state
    act(() => {
      controller.simulateSplitViewPause();
    });
    await waitFor(() => {
      expect(result.current.pausedPairs).toHaveLength(1);
    });
  });

  it('refreshes on visibilitychange and logs errors gracefully', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { platform } = createTestPlatform();
    const getStateSpy = vi.spyOn(platform.splitView, 'getState');

    renderHook(() => useSplitView(), {
      wrapper: createPlatformWrapper(platform),
    });

    await waitFor(() => {
      expect(getStateSpy).toHaveBeenCalledTimes(1);
    });

    getStateSpy.mockRejectedValueOnce(new Error('split view unavailable'));
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });

    expect(getStateSpy).toHaveBeenCalledTimes(2);
    expect(errorSpy).toHaveBeenCalled();
  });
});

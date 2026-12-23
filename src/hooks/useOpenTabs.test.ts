import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
import { useOpenTabs } from './useOpenTabs.ts';

describe('useOpenTabs', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('loads open tabs on mount and refreshes when tab events fire', async () => {
    vi.useFakeTimers();

    let tabListener: (() => void) | undefined;
    const unsubscribe = vi.fn();
    const queryOpenTabs = vi
      .fn()
      .mockResolvedValueOnce({
        tabs: [{ id: 1, windowId: 10, url: 'https://first.example.com/' }],
        currentWindowId: 10,
      })
      .mockResolvedValueOnce({
        tabs: [
          { id: 1, windowId: 10, url: 'https://first.example.com/' },
          { id: 2, windowId: 10, url: 'https://second.example.com/' },
        ],
        currentWindowId: 10,
      });

    const { platform } = createTestPlatform({
      overrides: {
        tabs: {
          interceptPlainLinkClicks: false,
          queryOpenTabs,
          subscribe: vi.fn((fn: () => void) => {
            tabListener = fn;
            return unsubscribe;
          }),
          openLink: vi.fn(),
          openGroup: vi.fn(),
          switchToTab: vi.fn(),
        },
      },
    });

    const { result, unmount } = renderHook(() => useOpenTabs(), {
      wrapper: createPlatformWrapper(platform),
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.get('https://first.example.com/')).toEqual({ tabId: 1, windowId: 10 });
    expect(result.current.has('https://second.example.com/')).toBe(false);

    act(() => {
      tabListener?.();
      tabListener?.();
    });

    await act(async () => {
      vi.advanceTimersByTime(50);
      await Promise.resolve();
    });

    expect(result.current.get('https://second.example.com/')).toEqual({ tabId: 2, windowId: 10 });

    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});

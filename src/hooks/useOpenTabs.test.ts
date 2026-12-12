import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import { useOpenTabs } from './useOpenTabs.ts';

describe('useOpenTabs', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('loads open tabs on mount and refreshes when tab events fire', async () => {
    vi.useFakeTimers();

    let onCreatedListener: (() => void) | undefined;
    let onRemovedListener: (() => void) | undefined;

    const query = vi
      .fn()
      .mockResolvedValueOnce([{ id: 1, windowId: 10, url: 'https://first.example.com/' }])
      .mockResolvedValueOnce([
        { id: 1, windowId: 10, url: 'https://first.example.com/' },
        { id: 2, windowId: 10, url: 'https://second.example.com/' },
      ]);

    const addCreated = vi.fn((fn: () => void) => {
      onCreatedListener = fn;
    });
    const removeCreated = vi.fn();
    const addRemoved = vi.fn((fn: () => void) => {
      onRemovedListener = fn;
    });
    const removeRemoved = vi.fn();

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      tabs: {
        query,
        getCurrent: vi.fn().mockResolvedValue({ id: 50, windowId: 10 }),
        onCreated: { addListener: addCreated, removeListener: removeCreated },
        onRemoved: { addListener: addRemoved, removeListener: removeRemoved },
      },
    } as unknown as typeof chrome);

    const { result, unmount } = renderHook(() => useOpenTabs());

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.get('https://first.example.com/')).toEqual({ tabId: 1, windowId: 10 });
    expect(result.current.has('https://second.example.com/')).toBe(false);

    act(() => {
      onCreatedListener?.();
      onRemovedListener?.();
    });

    await act(async () => {
      vi.advanceTimersByTime(50);
      await Promise.resolve();
    });

    expect(result.current.get('https://second.example.com/')).toEqual({ tabId: 2, windowId: 10 });

    unmount();
    expect(removeCreated).toHaveBeenCalledWith(onCreatedListener);
    expect(removeRemoved).toHaveBeenCalledWith(onRemovedListener);
  });
});

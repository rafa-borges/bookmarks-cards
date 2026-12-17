import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as browserInstance from '../helpers/browser-instance.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { INSIGHTS_DIM_KEY, useBookmarkInsights } from './useBookmarkInsights.ts';
import type { UseHistoryPermissionResult } from './useHistoryPermission.ts';

const sampleCards: BookmarkCard[] = [
  {
    id: 'work',
    name: 'Work',
    isNested: false,
    items: [
      { id: 'b1', name: 'Old Spec', url: 'https://old-spec.example.com', icon: '' },
      { id: 'b2', name: 'Docs', url: 'https://docs.example.com', icon: '' },
    ],
  },
];

function createSharedPermission(hasHistoryPermission: boolean): UseHistoryPermissionResult {
  return {
    hasHistoryPermission,
    isHistoryApiAvailable: true,
    requestHistoryPermission: vi.fn().mockResolvedValue(true),
    revokeHistoryPermission: vi.fn().mockResolvedValue(undefined),
  };
}

describe('useBookmarkInsights', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults dimUnusedOnCards to false when nothing is stored, even after history permission is granted', async () => {
    const storageGet = vi.fn().mockResolvedValue({});
    const historySearch = vi.fn().mockResolvedValue([
      {
        id: 'h1',
        url: 'https://docs.example.com',
        title: 'Docs',
        visitCount: 5,
        lastVisitTime: Date.now(),
      },
    ]);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      history: { search: historySearch },
      storage: { local: { get: storageGet, set: vi.fn().mockResolvedValue(undefined) } },
    } as unknown as typeof chrome);

    const { result } = renderHook(() =>
      useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(true)),
    );

    expect(result.current.dimUnusedOnCards).toBe(false);

    await waitFor(() => {
      expect(result.current.insights.unusedBookmarkIds.has('b1')).toBe(true);
    });

    // Granting history permission must not automatically turn on dimming
    expect(result.current.dimUnusedOnCards).toBe(false);
  });

  it('persists explicit dimUnusedOnCards=true to localStorage and chrome.storage.local and restores it on reload', async () => {
    const storageSet = vi.fn().mockResolvedValue(undefined);
    const storageGet = vi.fn().mockResolvedValue({ [INSIGHTS_DIM_KEY]: true });

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: { local: { get: vi.fn().mockResolvedValue({}), set: storageSet } },
    } as unknown as typeof chrome);

    const { result, unmount } = renderHook(() =>
      useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(false)),
    );

    expect(result.current.dimUnusedOnCards).toBe(false);

    act(() => {
      result.current.setDimUnusedOnCards(true);
    });

    expect(result.current.dimUnusedOnCards).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(INSIGHTS_DIM_KEY) ?? 'null')).toBe(true);
    expect(storageSet).toHaveBeenCalledWith({ [INSIGHTS_DIM_KEY]: true });

    unmount();

    // Hydrates true from chrome.storage.local even if localStorage was cleared
    window.localStorage.clear();
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      storage: { local: { get: storageGet, set: storageSet } },
    } as unknown as typeof chrome);

    const { result: rehydrated } = renderHook(() =>
      useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(false)),
    );

    await waitFor(() => {
      expect(rehydrated.current.dimUnusedOnCards).toBe(true);
    });
  });
});

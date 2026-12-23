import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlatformWrapper, createTestPlatform } from '../test/test-platform.tsx';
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
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults dimUnusedOnCards to false when nothing is stored, even after history permission is granted', async () => {
    const { platform } = createTestPlatform({
      seed: {
        hasHistoryPermission: true,
        history: [
          {
            id: 'h1',
            url: 'https://docs.example.com',
            title: 'Docs',
            visitCount: 5,
            lastVisitTime: Date.now(),
            visitTimes: [Date.now()],
          },
        ],
      },
    });

    const { result } = renderHook(
      () => useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(true)),
      { wrapper: createPlatformWrapper(platform) },
    );

    expect(result.current.dimUnusedOnCards).toBe(false);

    await waitFor(() => {
      expect(result.current.insights.unusedBookmarkIds.has('b1')).toBe(true);
    });

    // Granting history permission must not automatically turn on dimming
    expect(result.current.dimUnusedOnCards).toBe(false);
  });

  it('persists explicit dimUnusedOnCards=true to storage and restores it on reload', async () => {
    const { platform } = createTestPlatform({
      seed: { hasHistoryPermission: false },
    });
    const setSpy = vi.spyOn(platform.storage, 'set');

    const { result, unmount } = renderHook(
      () => useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(false)),
      { wrapper: createPlatformWrapper(platform) },
    );

    expect(result.current.dimUnusedOnCards).toBe(false);

    act(() => {
      result.current.setDimUnusedOnCards(true);
    });

    expect(result.current.dimUnusedOnCards).toBe(true);
    expect(JSON.parse(platform.storage.readFastCache(INSIGHTS_DIM_KEY) ?? 'null')).toBe(true);
    expect(setSpy).toHaveBeenCalledWith('local', { [INSIGHTS_DIM_KEY]: true });

    unmount();

    // Hydrates true from async local storage even if fast cache was cleared
    platform.storage.removeFastCache(INSIGHTS_DIM_KEY);

    const { result: rehydrated } = renderHook(
      () => useBookmarkInsights(sampleCards, sampleCards, createSharedPermission(false)),
      { wrapper: createPlatformWrapper(platform) },
    );

    await waitFor(() => {
      expect(rehydrated.current.dimUnusedOnCards).toBe(true);
    });
  });
});

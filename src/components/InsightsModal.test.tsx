import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { UseBookmarkInsightsResult } from '../hooks/useBookmarkInsights.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { InsightsModal } from './InsightsModal.tsx';

const cards: BookmarkCard[] = [
  {
    id: '1',
    name: 'Key Links',
    isNested: false,
    items: [{ id: 'k1', name: 'Mail', url: 'https://mail.example.com', icon: '' }],
  },
  {
    id: '2',
    name: 'Work',
    isNested: false,
    items: [{ id: 'w1', name: 'Old Link', url: 'https://old.example.com', icon: '' }],
  },
];

function createState(
  overrides: Partial<UseBookmarkInsightsResult> = {},
): UseBookmarkInsightsResult {
  return {
    hasHistoryPermission: true,
    isHistoryApiAvailable: true,
    isAnalyzing: false,
    dimUnusedOnCards: true,
    insights: {
      addCandidates: [
        {
          normalizedUrl: 'https://frequent.example.com/',
          url: 'https://frequent.example.com/',
          title: 'Frequent App',
          domain: 'frequent.example.com',
          icon: '',
          visitCount: 14,
          lastVisitTime: Date.now() - 3_600_000,
          score: 28,
        },
      ],
      cleanupCandidates: [
        {
          id: 'w1',
          name: 'Old Link',
          url: 'https://old.example.com',
          domain: 'old.example.com',
          icon: '',
          folderId: '2',
          folderName: 'Work',
          parentId: '2',
          index: 0,
        },
      ],
      unusedBookmarkIds: new Set(['w1']),
    },
    lastRemoved: null,
    requestHistoryPermission: vi.fn().mockResolvedValue(true),
    revokeHistoryPermission: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined),
    setDimUnusedOnCards: vi.fn(),
    addCandidate: vi.fn().mockResolvedValue(undefined),
    dismissCandidate: vi.fn(),
    removeBookmark: vi.fn().mockResolvedValue(undefined),
    undoLastRemove: vi.fn().mockResolvedValue(undefined),
    keepBookmark: vi.fn(),
    ...overrides,
  };
}

describe('InsightsModal', () => {
  it('shows opt-in prompt when history permission is not yet granted', () => {
    const state = createState({ hasHistoryPermission: false });
    render(<InsightsModal cards={cards} insightsState={state} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open bookmark insights' }));

    const enableBtn = screen.getByRole('button', { name: 'Enable History Insights' });
    fireEvent.click(enableBtn);

    expect(state.requestHistoryPermission).toHaveBeenCalledOnce();
  });

  it('supports adding/dismissing candidates, switching to cleanup tab, keeping/removing, and dimming toggle', () => {
    const state = createState();
    render(<InsightsModal cards={cards} insightsState={state} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open bookmark insights' }));
    expect(state.refresh).toHaveBeenCalledOnce();

    // Change target folder and click Add
    const select = screen.getByLabelText('Target folder for Frequent App');
    fireEvent.change(select, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(state.addCandidate).toHaveBeenCalledWith(state.insights.addCandidates[0], '2');

    // Dismiss
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Frequent App' }));
    expect(state.dismissCandidate).toHaveBeenCalledWith('https://frequent.example.com/');

    // Toggle dim unused checkbox
    fireEvent.click(screen.getByLabelText('Dim unused on cards'));
    expect(state.setDimUnusedOnCards).toHaveBeenCalledWith(false);

    // Switch to Cleanup tab
    fireEvent.click(screen.getByRole('tab', { name: 'Unused in 90d (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
    expect(state.keepBookmark).toHaveBeenCalledWith('w1');

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(state.removeBookmark).toHaveBeenCalledWith(state.insights.cleanupCandidates[0]);

    // Escape closes modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Bookmark Insights' })).not.toBeInTheDocument();
  });

  it('traps initial focus, supports arrow-key tab switching, and restores focus to trigger on Escape', () => {
    const state = createState();
    render(<InsightsModal cards={cards} insightsState={state} />);

    const trigger = screen.getByRole('button', { name: 'Open bookmark insights' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Bookmark Insights' });
    expect(dialog.contains(document.activeElement)).toBe(true);

    const addTab = screen.getByRole('tab', { name: 'Suggested to Add (1)' });
    const cleanupTab = screen.getByRole('tab', { name: 'Unused in 90d (1)' });
    expect(addTab).toHaveAttribute('tabindex', '0');
    expect(cleanupTab).toHaveAttribute('tabindex', '-1');

    addTab.focus();
    fireEvent.keyDown(addTab, { key: 'ArrowRight' });
    expect(cleanupTab).toHaveAttribute('aria-selected', 'true');
    expect(cleanupTab).toHaveFocus();

    fireEvent.keyDown(cleanupTab, { key: 'ArrowLeft' });
    expect(addTab).toHaveAttribute('aria-selected', 'true');
    expect(addTab).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(trigger).toHaveFocus();
  });
});

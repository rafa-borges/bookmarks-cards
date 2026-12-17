import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { UseSplitViewResult } from '../../hooks/useSplitView.ts';
import type { BookmarkCard } from '../../types/BookmarkCards.ts';
import { SplitViewSection } from './SplitViewSection.tsx';

function createMockState(overrides: Partial<UseSplitViewResult> = {}): UseSplitViewResult {
  return {
    isSupported: true,
    settings: {
      enabled: false,
    },
    windowId: 1,
    pausedPairs: [],
    setEnabled: vi.fn(),
    restorePair: vi.fn().mockResolvedValue(undefined),
    dismissPair: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('SplitViewSection', () => {
  it('toggles auto-unsplit below 1600px', () => {
    const state = createMockState();
    render(<SplitViewSection splitViewState={state} />);

    expect(screen.queryByText(/this window/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: /auto-unsplit below 1600 px/i }));
    expect(state.setEnabled).toHaveBeenCalledWith(true);
  });

  it('renders paused pairs with bookmark icons, short titles (including canonicalized Workday links), and per-pair restore/dismiss', () => {
    const bookmarkCards: BookmarkCard[] = [
      {
        id: 'key',
        name: 'Key Links',
        isNested: false,
        items: [
          {
            id: 'b1',
            name: 'Gmail',
            url: 'https://mail.google.com/mail/u/0/',
            icon: 'chrome-extension://id/_favicon/?pageUrl=gmail',
          },
          {
            id: 'b2',
            name: 'Workday',
            url: 'https://www.myworkday.com/deliveryhero/d/home.htmld',
            icon: 'chrome-extension://id/_favicon/?pageUrl=workday',
          },
        ],
      },
    ];

    const state = createMockState({
      settings: { enabled: true },
      pausedPairs: [
        {
          id: '10:11',
          windowId: 1,
          leftTabId: 10,
          rightTabId: 11,
          leftTitle: 'Inbox (1) - user@example.com - Mail',
          rightTitle: 'Request Time Off - Workday',
          leftUrl: 'https://mail.google.com/mail/u/0/#inbox',
          rightUrl: 'https://wd3.myworkday.com/deliveryhero/d/task/1422$3512.htmld',
          pausedAt: Date.now(),
        },
        {
          id: '12:13',
          windowId: 1,
          leftTabId: 12,
          rightTabId: 13,
          leftTitle: '2027 Mobile Engineering OKRs - Google Docs',
          rightTitle: 'Pull Request #142 Review Notes - GitHub',
          pausedAt: Date.now(),
        },
      ],
    });

    render(<SplitViewSection splitViewState={state} bookmarkCards={bookmarkCards} />);

    expect(screen.getByText(/paused pairs \(2\)/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: /restore all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument();

    // Bookmark-matched pair uses bookmark names and icons
    expect(screen.getByText('Gmail')).toBeVisible();
    expect(screen.getByText('Workday')).toBeVisible();
    const icons = document.querySelectorAll('img');
    expect(icons).toHaveLength(2);
    expect(icons[0]).toHaveAttribute('src', 'chrome-extension://id/_favicon/?pageUrl=gmail');
    expect(icons[1]).toHaveAttribute('src', 'chrome-extension://id/_favicon/?pageUrl=workday');

    // Non-bookmarked long titles collapse to 2 words
    expect(screen.getByText('2027 Mobile')).toBeVisible();
    expect(screen.getByText('Pull Request')).toBeVisible();

    const [firstRestore] = screen.getAllByRole('button', { name: 'Restore' });
    expect(firstRestore).toBeDefined();
    if (firstRestore) {
      fireEvent.click(firstRestore);
    }
    expect(state.restorePair).toHaveBeenCalledWith('10:11');

    fireEvent.click(screen.getByRole('button', { name: /dismiss paused pair gmail and workday/i }));
    expect(state.dismissPair).toHaveBeenCalledWith('10:11');
  });

  it('shows a Chrome 155+ notice when the Split View API is unavailable', () => {
    const state = createMockState({ isSupported: false });
    render(<SplitViewSection splitViewState={state} />);

    expect(screen.getByText(/requires chrome 155 or later/i)).toBeVisible();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});

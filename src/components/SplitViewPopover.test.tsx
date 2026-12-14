import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { UseSplitViewResult } from '../hooks/useSplitView.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { SplitViewPopover } from './SplitViewPopover.tsx';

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

describe('SplitViewPopover', () => {
  it('opens the popover, toggles auto-unsplit below 1600px, and closes on Escape', () => {
    const state = createMockState();
    render(<SplitViewPopover splitViewState={state} />);

    fireEvent.click(screen.getByRole('button', { name: /split view settings/i }));
    expect(screen.getByRole('dialog', { name: 'Split View settings' })).toBeVisible();
    expect(screen.queryByText(/this window/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: /auto-unsplit below 1600 px/i }));
    expect(state.setEnabled).toHaveBeenCalledWith(true);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Split View settings' })).not.toBeInTheDocument();
  });

  it('renders paused pairs with bookmark icons, short titles, and per-pair restore/dismiss', () => {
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
            name: 'Calendar',
            url: 'https://calendar.google.com/calendar/u/0/r',
            icon: 'chrome-extension://id/_favicon/?pageUrl=calendar',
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
          rightTitle: 'Delivery Hero SE – Calendar - Week of 1 February 2027',
          leftUrl: 'https://mail.google.com/mail/u/0/#inbox',
          rightUrl: 'https://calendar.google.com/calendar/u/0/r/week/2027/2/4',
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

    render(<SplitViewPopover splitViewState={state} bookmarkCards={bookmarkCards} />);
    const trigger = screen.getByRole('button', { name: /2 paused/i });
    expect(trigger).toHaveTextContent('2');

    fireEvent.click(trigger);
    expect(screen.getByText(/paused pairs \(2\)/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: /restore all/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument();

    // Bookmark-matched pair uses bookmark names and icons
    expect(screen.getByText('Gmail')).toBeVisible();
    expect(screen.getByText('Calendar')).toBeVisible();
    const icons = document.querySelectorAll('img');
    expect(icons).toHaveLength(2);
    expect(icons[0]).toHaveAttribute('src', 'chrome-extension://id/_favicon/?pageUrl=gmail');
    expect(icons[1]).toHaveAttribute('src', 'chrome-extension://id/_favicon/?pageUrl=calendar');

    // Non-bookmarked long titles collapse to 2 words
    expect(screen.getByText('2027 Mobile')).toBeVisible();
    expect(screen.getByText('Pull Request')).toBeVisible();

    const [firstRestore] = screen.getAllByRole('button', { name: 'Restore' });
    expect(firstRestore).toBeDefined();
    if (firstRestore) {
      fireEvent.click(firstRestore);
    }
    expect(state.restorePair).toHaveBeenCalledWith('10:11');

    fireEvent.click(
      screen.getByRole('button', { name: /dismiss paused pair gmail and calendar/i }),
    );
    expect(state.dismissPair).toHaveBeenCalledWith('10:11');
  });

  it('shows a Chrome 155+ notice when the Split View API is unavailable', () => {
    const state = createMockState({ isSupported: false });
    render(<SplitViewPopover splitViewState={state} />);

    fireEvent.click(screen.getByRole('button', { name: /split view settings/i }));
    expect(screen.getByText(/requires chrome 155 or later/i)).toBeVisible();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});

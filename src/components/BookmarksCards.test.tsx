import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import BookmarksCards from './BookmarksCards.tsx';

const fixtureCards: BookmarkCard[] = [
  {
    id: 'key',
    name: 'Key Links',
    isNested: false,
    items: [{ id: 'k1', name: 'Mail', url: 'https://mail.example.com', icon: '' }],
  },
  {
    id: 'standard',
    name: 'Work',
    isNested: false,
    items: [{ id: 'w1', name: 'Jira', url: 'https://jira.example.com', icon: '' }],
  },
  {
    id: 'nested',
    name: 'Work → Docs',
    isNested: true,
    items: [{ id: 'd1', name: 'Wiki', url: 'https://wiki.example.com', icon: '' }],
  },
];

describe('BookmarksCards', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders key and standard bookmark items as semantic links', () => {
    render(<BookmarksCards cards={fixtureCards} onCardClick={vi.fn()} />);

    expect(screen.getByRole('link', { name: 'Mail' })).toHaveAttribute(
      'href',
      'https://mail.example.com',
    );
    expect(screen.getByRole('link', { name: 'Jira' })).toHaveAttribute(
      'href',
      'https://jira.example.com',
    );
  });

  it('keeps nested cards collapsed by default and toggles them on click', () => {
    render(<BookmarksCards cards={fixtureCards} onCardClick={vi.fn()} />);

    expect(screen.queryByRole('link', { name: 'Wiki' })).not.toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: 'Expand Work → Docs' });
    fireEvent.click(toggleButton);

    expect(screen.getByRole('link', { name: 'Wiki' })).toHaveAttribute(
      'href',
      'https://wiki.example.com',
    );
    expect(screen.getByRole('button', { name: 'Collapse Work → Docs' })).toBeInTheDocument();
  });

  it('opens and closes the collapsed card preview overlay on click and Escape', () => {
    render(<BookmarksCards cards={fixtureCards} onCardClick={vi.fn()} />);

    const previewTrigger = screen.getByRole('button', { name: 'Preview Work → Docs bookmarks' });
    fireEvent.click(previewTrigger);

    expect(screen.getByRole('dialog', { name: 'Work → Docs bookmarks preview' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Wiki' })).toHaveAttribute(
      'href',
      'https://wiki.example.com',
    );

    fireEvent.keyDown(window, { key: 'Escape' });

    expect(
      screen.queryByRole('dialog', { name: 'Work → Docs bookmarks preview' }),
    ).not.toBeInTheDocument();
  });

  it('shows and hides the collapsed card preview overlay on hover with delays', () => {
    vi.useFakeTimers();
    render(<BookmarksCards cards={fixtureCards} onCardClick={vi.fn()} />);

    const previewTrigger = screen.getByRole('button', { name: 'Preview Work → Docs bookmarks' });
    fireEvent.mouseEnter(previewTrigger);

    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(
      screen.queryByRole('dialog', { name: 'Work → Docs bookmarks preview' }),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('dialog', { name: 'Work → Docs bookmarks preview' })).toBeVisible();

    fireEvent.mouseLeave(previewTrigger);
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(
      screen.queryByRole('dialog', { name: 'Work → Docs bookmarks preview' }),
    ).not.toBeInTheDocument();
  });

  it('preserves expanded nested card state across live card updates', () => {
    const onCardClick = vi.fn();
    const { rerender } = render(<BookmarksCards cards={fixtureCards} onCardClick={onCardClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Expand Work → Docs' }));
    expect(screen.getByRole('link', { name: 'Wiki' })).toBeInTheDocument();

    const updatedFixture: BookmarkCard[] = [
      ...fixtureCards.slice(0, 2),
      {
        id: 'nested',
        name: 'Work → Docs',
        isNested: true,
        items: [
          { id: 'd1', name: 'Wiki', url: 'https://wiki.example.com', icon: '' },
          { id: 'd2', name: 'API', url: 'https://api.example.com', icon: '' },
        ],
      },
    ];

    rerender(<BookmarksCards cards={updatedFixture} onCardClick={onCardClick} />);

    expect(screen.getByRole('link', { name: 'API' })).toHaveAttribute(
      'href',
      'https://api.example.com',
    );
  });

  it('subtly dims unused bookmarks on both Key Links and standard cards', () => {
    render(
      <BookmarksCards
        cards={fixtureCards}
        onCardClick={vi.fn()}
        unusedBookmarkIds={new Set(['k1', 'w1'])}
      />,
    );

    const keyLink = screen.getByRole('link', { name: 'Mail' });
    const standardLink = screen.getByRole('link', { name: 'Jira' });

    expect(keyLink).toHaveAttribute('data-unused', 'true');
    expect(keyLink).toHaveAttribute('title', 'No visits in 90 days');
    expect(standardLink).toHaveAttribute('data-unused', 'true');
    expect(standardLink).toHaveAttribute('title', 'No visits in 90 days');
  });

  it('invokes onCardClick when a card title button is clicked', () => {
    const onCardClick = vi.fn();
    render(<BookmarksCards cards={fixtureCards} onCardClick={onCardClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Work' }));

    expect(onCardClick).toHaveBeenCalledWith(fixtureCards[1]);
  });

  it('shows a hover-only indicator and switches to an open tab on plain click, while preserving Cmd/Ctrl+click', () => {
    const onSwitchToTab = vi.fn();
    const openTabsByUrl = new Map([
      ['https://mail.example.com/', { tabId: 10, windowId: 1 }],
      ['https://jira.example.com/', { tabId: 20, windowId: 2 }],
    ]);

    render(
      <BookmarksCards
        cards={fixtureCards}
        onCardClick={vi.fn()}
        openTabsByUrl={openTabsByUrl}
        onSwitchToTab={onSwitchToTab}
      />,
    );

    const keyLink = screen.getByRole('link', { name: 'Mail' });
    const standardLink = screen.getByRole('link', { name: 'Jira' });

    expect(keyLink).toHaveAttribute('data-open-tab', 'true');
    expect(keyLink).toHaveAttribute('title', 'Already open — click to switch tab');
    expect(standardLink).toHaveAttribute('data-open-tab', 'true');

    const keyIndicator = keyLink.querySelector('[data-open-tab-indicator="true"]');
    const standardIndicator = standardLink.querySelector('[data-open-tab-indicator="true"]');
    expect(keyIndicator).toBeInTheDocument();
    expect(keyIndicator?.className).toContain('opacity-0');
    expect(keyIndicator?.className).toContain('group-hover:opacity-100');
    expect(standardIndicator).toBeInTheDocument();

    // Plain click switches to the open tab instead of navigating
    const plainClick = fireEvent.click(standardLink, { button: 0 });
    expect(plainClick).toBe(false);
    expect(onSwitchToTab).toHaveBeenCalledWith(
      { tabId: 20, windowId: 2 },
      'https://jira.example.com',
      'Jira',
    );

    onSwitchToTab.mockClear();

    // Cmd+click (metaKey) and Ctrl+click let the browser open a new tab normally
    const seenDefaultPrevented: boolean[] = [];
    const suppressJsdomNav = (event: MouseEvent) => {
      seenDefaultPrevented.push(event.defaultPrevented);
      event.preventDefault();
    };
    document.addEventListener('click', suppressJsdomNav);
    try {
      fireEvent.click(keyLink, { button: 0, metaKey: true });
      fireEvent.click(standardLink, { button: 0, ctrlKey: true });
    } finally {
      document.removeEventListener('click', suppressJsdomNav);
    }
    expect(seenDefaultPrevented).toEqual([false, false]);
    expect(onSwitchToTab).not.toHaveBeenCalled();
  });

  it('pins Main Key Links on secondary spaces and renders all secondary cards without slicing', () => {
    const archiveCards: BookmarkCard[] = [
      {
        id: 'archive-root',
        name: 'Archive',
        isNested: false,
        items: [{ id: 'a1', name: 'Old Site', url: 'https://old.example.com', icon: '' }],
      },
      {
        id: 'archive-sub',
        name: '2025 Taxes',
        isNested: false,
        items: [{ id: 'a2', name: 'Tax Filing', url: 'https://tax.example.com', icon: '' }],
      },
    ];

    render(
      <BookmarksCards
        cards={archiveCards}
        keyLinksCard={fixtureCards[0]}
        isSecondarySpace
        spaceId="archive"
        spaceName="Archive"
        slideDirection="next"
        onCardClick={vi.fn()}
      />,
    );

    // Pinned Key Links bar remains visible
    expect(screen.getByRole('link', { name: 'Mail' })).toBeInTheDocument();
    // Both secondary cards render (first card is NOT eaten by Key Links)
    expect(screen.getByRole('link', { name: 'Old Site' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tax Filing' })).toBeInTheDocument();
  });

  it('renders a helpful empty state when an empty secondary space is active', () => {
    render(
      <BookmarksCards
        cards={[]}
        keyLinksCard={fixtureCards[0]}
        isSecondarySpace
        spaceId="archive"
        spaceName="Archive"
        onCardClick={vi.fn()}
      />,
    );

    expect(screen.getByRole('link', { name: 'Mail' })).toBeInTheDocument();
    expect(screen.getByText('Archive is empty')).toBeVisible();
    expect(screen.getByText('[Archive]')).toBeVisible();
  });

  it('never promotes a virtual card at index 0 to Key Links and preserves it in standard cards', () => {
    const virtualOnlyCards: BookmarkCard[] = [
      {
        id: 'trending-content',
        name: 'Trending Content',
        isNested: false,
        isVirtual: true,
        items: [
          {
            id: 't1',
            name: 'Top Docs',
            url: 'https://docs.example.com',
            icon: '',
            badge: '14',
            tooltip: '14 visits in the last 10 days',
          },
        ],
      },
    ];

    render(<BookmarksCards cards={virtualOnlyCards} keyLinksCard={null} onCardClick={vi.fn()} />);

    expect(screen.queryByRole('region', { name: 'Trending Content' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trending Content' })).toBeInTheDocument();
    const topLink = screen.getByRole('link', { name: 'Top Docs' });
    expect(topLink).toHaveAttribute('title', '14 visits in the last 10 days');
    expect(topLink.querySelector('[data-item-badge="true"]')).toHaveTextContent('14');
  });

  it('fades item badge on hover/focus when the link is also an open tab to avoid overlapping OpenTabIndicator', () => {
    const cardsWithBadge: BookmarkCard[] = [
      {
        id: 'key',
        name: 'Key Links',
        isNested: false,
        items: [{ id: 'k1', name: 'Mail', url: 'https://mail.example.com', icon: '' }],
      },
      {
        id: 'trending-content',
        name: 'Trending Content',
        isNested: false,
        isVirtual: true,
        items: [
          {
            id: 't1',
            name: 'Open Trending',
            url: 'https://open.example.com',
            icon: '',
            badge: '22',
            tooltip: '22 visits in the last 10 days',
          },
          {
            id: 't2',
            name: 'Closed Trending',
            url: 'https://closed.example.com',
            icon: '',
            badge: '7',
            tooltip: '7 visits in the last 10 days',
          },
        ],
      },
    ];

    const openTabsByUrl = new Map([['https://open.example.com/', { tabId: 5, windowId: 1 }]]);

    render(
      <BookmarksCards
        cards={cardsWithBadge}
        onCardClick={vi.fn()}
        openTabsByUrl={openTabsByUrl}
        onSwitchToTab={vi.fn()}
      />,
    );

    const openLink = screen.getByRole('link', { name: 'Open Trending' });
    const openBadge = openLink.querySelector('[data-item-badge="true"]');
    expect(openBadge).toHaveTextContent('22');
    expect(openBadge?.className).toContain('group-hover:opacity-0');
    expect(openBadge?.className).toContain('group-focus-visible:opacity-0');
    expect(openLink.querySelector('[data-open-tab-indicator="true"]')).toBeInTheDocument();
    expect(openLink).toHaveAttribute(
      'title',
      'Already open — click to switch tab · 22 visits in the last 10 days',
    );

    const closedLink = screen.getByRole('link', { name: 'Closed Trending' });
    const closedBadge = closedLink.querySelector('[data-item-badge="true"]');
    expect(closedBadge).toHaveTextContent('7');
    expect(closedBadge?.className).not.toContain('group-hover:opacity-0');
    expect(closedLink).toHaveAttribute('title', '7 visits in the last 10 days');
  });
});

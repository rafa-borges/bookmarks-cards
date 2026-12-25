import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';
import { BookmarkSearch } from './BookmarkSearch.tsx';
import BookmarksCards from './BookmarksCards.tsx';

const fixtureSpaces: BookmarkSpace[] = [
  {
    id: 'main',
    name: 'Main',
    isMain: true,
    cards: [
      {
        id: 'key-links',
        name: 'Bookmarks Bar',
        isNested: false,
        items: [
          {
            id: 'k1',
            name: 'Gmail',
            url: 'https://mail.google.com',
            icon: 'chrome-extension://id/_favicon/?pageUrl=https%3A%2F%2Fmail.google.com',
          },
        ],
      },
      {
        id: 'work',
        name: 'Daily Work',
        isNested: false,
        items: [
          {
            id: 'w1',
            name: 'Roadmap',
            url: 'https://roadmap.example.com',
            icon: '',
          },
          {
            id: 'w2',
            name: 'Release Notes',
            url: 'https://releases.example.com',
            icon: 'chrome-extension://id/_favicon/?pageUrl=https%3A%2F%2Freleases.example.com',
          },
        ],
      },
      {
        id: 'virtual-card',
        name: 'Recently Closed',
        isNested: false,
        isVirtual: true,
        items: [{ id: 'v1', name: 'Ghost Roadmap', url: 'https://ghost.example.com', icon: '' }],
      },
    ],
  },
  {
    id: 'archive',
    name: 'Archive',
    isMain: false,
    cards: [
      {
        id: 'archive-2025',
        name: '2025 Projects',
        isNested: false,
        items: [
          {
            id: 'a1',
            name: 'Old Roadmap',
            url: 'https://old-roadmap.example.com',
            icon: '',
          },
        ],
      },
    ],
  },
];

describe('BookmarkSearch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts collapsed with only the search icon button visible, opens on click, and focuses the input', () => {
    render(<BookmarkSearch spaces={fixtureSpaces} />);

    const trigger = screen.getByRole('button', { name: /search bookmarks/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Search bookmarks' })).toBeVisible();
    const input = screen.getByRole('combobox', { name: 'Search bookmarks' });
    expect(input).toHaveFocus();
    expect(screen.getByText(/type to search bookmarks across all spaces/i)).toBeVisible();
  });

  it('opens on `/` and `Cmd/Ctrl+K` (calling preventDefault) and ignores `Cmd/Ctrl+F`', () => {
    render(<BookmarkSearch spaces={fixtureSpaces} />);

    // Cmd/Ctrl+F must NOT open search or be prevented
    const findResult = fireEvent.keyDown(window, { key: 'f', metaKey: true });
    expect(findResult).toBe(true);
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // `/` opens search and prevents default
    const slashResult = fireEvent.keyDown(window, { key: '/' });
    expect(slashResult).toBe(false);
    expect(screen.getByRole('dialog', { name: 'Search bookmarks' })).toBeVisible();

    // Close via Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Cmd+K opens search and prevents default
    const cmdKResult = fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(cmdKResult).toBe(false);
    expect(screen.getByRole('dialog', { name: 'Search bookmarks' })).toBeVisible();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Ctrl+K opens search and prevents default
    const ctrlKResult = fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(ctrlKResult).toBe(false);
    expect(screen.getByRole('dialog', { name: 'Search bookmarks' })).toBeVisible();
  });

  it('does not open on `/` when focused in an editable element or when another overlay is open', () => {
    render(
      <div>
        <input aria-label="Other input" />
        <div role="dialog" aria-label="Other dialog" />
        <BookmarkSearch spaces={fixtureSpaces} />
      </div>,
    );

    const otherInput = screen.getByLabelText('Other input');
    otherInput.focus();
    fireEvent.keyDown(otherInput, { key: '/' });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Even Cmd+K should not open when another dialog is open
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();
  });

  it('does not open on `/` inside an editable element even with no other overlay', () => {
    render(
      <div>
        <textarea aria-label="Notes" />
        <div contentEditable="true" data-testid="editable" />
        <BookmarkSearch spaces={fixtureSpaces} />
      </div>,
    );

    const textarea = screen.getByLabelText('Notes');
    fireEvent.keyDown(textarea, { key: '/' });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    const editable = screen.getByTestId('editable');
    fireEvent.keyDown(editable, { key: '/' });
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();
  });

  it('clears query and closes on Escape, outside click, and close button', () => {
    render(
      <div>
        <button type="button">Outside</button>
        <BookmarkSearch spaces={fixtureSpaces} />
      </div>,
    );

    const trigger = screen.getByRole('button', { name: /search bookmarks/i });

    // Close via close button
    fireEvent.click(trigger);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'roadmap' } });
    expect(screen.getAllByRole('link', { name: /Roadmap/ })).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Close search' }));
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Reopen -> query is cleared
    fireEvent.click(trigger);
    expect(screen.getByRole('combobox')).toHaveValue('');

    // Close via outside click
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'gmail' } });
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Reopen -> query is cleared again
    fireEvent.click(trigger);
    expect(screen.getByRole('combobox')).toHaveValue('');
  });

  it('renders favicon, name, card group, and secondary-only Space badge (never showing Main)', () => {
    render(<BookmarkSearch spaces={fixtureSpaces} />);

    fireEvent.click(screen.getByRole('button', { name: /search bookmarks/i }));
    const input = screen.getByRole('combobox');

    // Search for "roadmap" -> matches Main ("Roadmap" in Daily Work) and Archive ("Old Roadmap" in 2025 Projects), excludes virtual "Ghost Roadmap"
    fireEvent.change(input, { target: { value: 'roadmap' } });

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);

    const mainLink = links[0];
    const archiveLink = links[1];

    expect(mainLink).toHaveAttribute('href', 'https://roadmap.example.com');
    expect(mainLink).toHaveTextContent('Roadmap');
    expect(mainLink).toHaveTextContent('Daily Work');
    expect(mainLink?.querySelector('[data-space-badge="true"]')).toBeNull();
    expect(mainLink).not.toHaveTextContent('Main');
    // Icon omitted cleanly when empty
    expect(mainLink?.querySelector('img')).toBeNull();

    expect(archiveLink).toHaveAttribute('href', 'https://old-roadmap.example.com');
    expect(archiveLink).toHaveTextContent('Old Roadmap');
    expect(archiveLink).toHaveTextContent('2025 Projects');
    const spaceBadge = archiveLink?.querySelector('[data-space-badge="true"]');
    expect(spaceBadge).toHaveTextContent('Archive');

    // Search for "gmail" -> favicon img is rendered
    fireEvent.change(input, { target: { value: 'gmail' } });
    const gmailLink = screen.getByRole('link', { name: /Gmail/ });
    const img = gmailLink.querySelector('img');
    expect(img).toHaveAttribute(
      'src',
      'chrome-extension://id/_favicon/?pageUrl=https%3A%2F%2Fmail.google.com',
    );
    expect(gmailLink).toHaveTextContent('Bookmarks Bar');
    expect(gmailLink.querySelector('[data-space-badge="true"]')).toBeNull();
  });

  it('shows empty state when no bookmarks match and truncated footer when results exceed limit', () => {
    const manyItems = Array.from({ length: 18 }, (_, i) => ({
      id: `b-${i + 1}`,
      name: `Doc ${i + 1}`,
      url: `https://docs.example.com/${i + 1}`,
      icon: '',
    }));
    const largeSpaces: BookmarkSpace[] = [
      {
        id: 'main',
        name: 'Main',
        isMain: true,
        cards: [{ id: 'c1', name: 'Docs', isNested: false, items: manyItems }],
      },
    ];

    render(<BookmarkSearch spaces={largeSpaces} />);

    fireEvent.click(screen.getByRole('button', { name: /search bookmarks/i }));
    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'zzznomatch' } });
    expect(screen.getByText(/no bookmarks match/i)).toBeVisible();

    fireEvent.change(input, { target: { value: 'doc' } });
    expect(screen.getAllByRole('link')).toHaveLength(15);
    expect(screen.getByText('Showing 15 of 18 results')).toBeVisible();
  });

  it('supports ArrowDown/ArrowUp navigation, resets active index on query change, and opens or switches on Enter / Cmd+Enter', () => {
    const onSwitchToTab = vi.fn();
    const onOpenLink = vi.fn();

    const openTabsByUrl = new Map([
      ['https://old-roadmap.example.com/', { tabId: 77, windowId: 2 }],
    ]);

    render(
      <BookmarkSearch
        spaces={fixtureSpaces}
        openTabsByUrl={openTabsByUrl}
        onSwitchToTab={onSwitchToTab}
        onOpenLink={onOpenLink}
      />,
    );

    const trigger = screen.getByRole('button', { name: /search bookmarks/i });
    fireEvent.click(trigger);

    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'roadmap' } });

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('data-active', 'true');
    expect(links[1]).not.toHaveAttribute('data-active');
    expect(links[1]).toHaveAttribute('data-open-tab', 'true');
    expect(links[1]?.querySelector('[data-open-tab-indicator="true"]')).toBeInTheDocument();

    // ArrowDown moves active highlight cleanly off index 0 onto index 1 (only one active row, no CSS hover dual-highlight)
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(document.querySelectorAll('[data-active="true"]')).toHaveLength(1);
    expect(links[0]).not.toHaveAttribute('data-active');
    expect(links[0]).toHaveClass('bg-card-bg');
    expect(links[0]).not.toHaveClass('bg-item-hover-bg');
    expect(links[0]).not.toHaveClass('hover:bg-item-hover-bg');
    expect(links[1]).toHaveAttribute('data-active', 'true');
    expect(links[1]).toHaveClass('bg-item-hover-bg');

    // Query change resets active highlight back to index 0
    fireEvent.change(input, { target: { value: 'road' } });
    const updatedLinks = screen.getAllByRole('link');
    expect(updatedLinks[0]).toHaveAttribute('data-active', 'true');
    expect(updatedLinks[1]).not.toHaveAttribute('data-active');

    // ArrowDown -> ArrowUp returns to index 0
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(updatedLinks[1]).toHaveAttribute('data-active', 'true');
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(updatedLinks[0]).toHaveAttribute('data-active', 'true');

    // Move to index 1 (which is an open tab) and press Enter -> switches to open tab
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSwitchToTab).toHaveBeenCalledWith(
      { tabId: 77, windowId: 2 },
      'https://old-roadmap.example.com',
      'Old Roadmap',
    );
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();

    // Reopen, search, press Cmd+Enter -> opens in new tab
    fireEvent.click(trigger);
    const input2 = screen.getByRole('combobox');
    fireEvent.change(input2, { target: { value: 'roadmap' } });
    fireEvent.keyDown(input2, { key: 'Enter', metaKey: true });
    expect(onOpenLink).toHaveBeenCalledWith('https://roadmap.example.com', {
      newTab: true,
      title: 'Roadmap',
    });

    // Reopen, search, press plain Enter on non-open tab -> opens in current tab
    fireEvent.click(trigger);
    const input3 = screen.getByRole('combobox');
    fireEvent.change(input3, { target: { value: 'roadmap' } });
    fireEvent.keyDown(input3, { key: 'Enter' });
    expect(onOpenLink).toHaveBeenCalledWith('https://roadmap.example.com', {
      newTab: false,
      title: 'Roadmap',
    });
  });

  it('syncs active highlight on result focus (Tab navigation) and supports Arrow keys on focused result links', () => {
    render(<BookmarkSearch spaces={fixtureSpaces} />);

    fireEvent.click(screen.getByRole('button', { name: /search bookmarks/i }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'roadmap' } });

    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('data-active', 'true');
    expect(links[1]).not.toHaveAttribute('data-active');

    // Focusing index 1 (simulating Tab) moves active highlight off index 0 onto index 1
    fireEvent.focus(links[1] as HTMLElement);
    expect(document.querySelectorAll('[data-active="true"]')).toHaveLength(1);
    expect(links[0]).not.toHaveAttribute('data-active');
    expect(links[0]).toHaveClass('bg-card-bg');
    expect(links[0]).not.toHaveClass('hover:bg-item-hover-bg');
    expect(links[1]).toHaveAttribute('data-active', 'true');
    expect(links[1]).toHaveClass('bg-item-hover-bg');

    // ArrowUp on focused result moves both active highlight and focus to index 0
    fireEvent.keyDown(links[1] as HTMLElement, { key: 'ArrowUp' });
    expect(links[0]).toHaveAttribute('data-active', 'true');
    expect(links[1]).not.toHaveAttribute('data-active');
    expect(links[0]).toHaveFocus();

    // ArrowDown on focused result moves both active highlight and focus back to index 1
    fireEvent.keyDown(links[0] as HTMLElement, { key: 'ArrowDown' });
    expect(links[1]).toHaveAttribute('data-active', 'true');
    expect(links[0]).not.toHaveAttribute('data-active');
    expect(links[1]).toHaveFocus();
  });

  it('updates active highlight on actual pointer movement while ignoring stationary mouse coordinates', () => {
    render(<BookmarkSearch spaces={fixtureSpaces} />);

    fireEvent.click(screen.getByRole('button', { name: /search bookmarks/i }));
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'roadmap' } });

    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('data-active', 'true');
    expect(links[1]).not.toHaveAttribute('data-active');

    // Moving the pointer over row 1 highlights row 1 and un-highlights row 0
    fireEvent.mouseMove(links[1] as HTMLElement, { clientX: 40, clientY: 120 });
    expect(document.querySelectorAll('[data-active="true"]')).toHaveLength(1);
    expect(links[0]).not.toHaveAttribute('data-active');
    expect(links[1]).toHaveAttribute('data-active', 'true');

    // Keyboard ArrowUp moves highlight back to row 0
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(links[0]).toHaveAttribute('data-active', 'true');
    expect(links[1]).not.toHaveAttribute('data-active');

    // Stationary pointer at identical coordinates must NOT snap activeIndex back to row 1
    fireEvent.mouseMove(links[1] as HTMLElement, { clientX: 40, clientY: 120 });
    expect(links[0]).toHaveAttribute('data-active', 'true');
    expect(links[1]).not.toHaveAttribute('data-active');

    // Actual pointer movement to new coordinates updates activeIndex to row 1
    fireEvent.mouseMove(links[1] as HTMLElement, { clientX: 44, clientY: 124 });
    expect(links[0]).not.toHaveAttribute('data-active');
    expect(links[1]).toHaveAttribute('data-active', 'true');
  });

  it('switches to an open tab on plain click while preserving Cmd/Ctrl+click for native new tab', () => {
    const onSwitchToTab = vi.fn();
    const openTabsByUrl = new Map([['https://roadmap.example.com/', { tabId: 42, windowId: 1 }]]);

    render(
      <BookmarkSearch
        spaces={fixtureSpaces}
        openTabsByUrl={openTabsByUrl}
        onSwitchToTab={onSwitchToTab}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /search bookmarks/i }));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'roadmap' } });

    const roadmapLink = screen.getAllByRole('link')[0];
    expect(roadmapLink).toBeDefined();

    // Cmd+click does NOT switch tab (lets browser open a new tab natively)
    let cmdDefaultPrevented = true;
    const suppressJsdomNav = (event: MouseEvent) => {
      cmdDefaultPrevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', suppressJsdomNav);
    try {
      fireEvent.click(roadmapLink as HTMLElement, { button: 0, metaKey: true });
    } finally {
      document.removeEventListener('click', suppressJsdomNav);
    }
    expect(cmdDefaultPrevented).toBe(false);
    expect(onSwitchToTab).not.toHaveBeenCalled();

    // Plain click switches to open tab and closes search
    const plainClick = fireEvent.click(roadmapLink as HTMLElement, { button: 0 });
    expect(plainClick).toBe(false);
    expect(onSwitchToTab).toHaveBeenCalledWith(
      { tabId: 42, windowId: 1 },
      'https://roadmap.example.com',
      'Roadmap',
    );
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();
  });

  it('routes plain mouse clicks on non-open results through onPlainLinkClick and closes search', () => {
    const onPlainLinkClick = vi.fn(() => true);

    render(<BookmarkSearch spaces={fixtureSpaces} onPlainLinkClick={onPlainLinkClick} />);

    fireEvent.click(screen.getByRole('button', { name: /search bookmarks/i }));
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'roadmap' } });

    expect(input).toHaveAttribute('aria-controls', 'bookmark-search-listbox');
    expect(input).toHaveAttribute('aria-activedescendant', 'bookmark-search-option-0');
    expect(screen.getByRole('listbox', { name: 'Search results' })).toBeInTheDocument();
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');

    const roadmapLink = screen.getAllByRole('link')[0] as HTMLElement;

    // Cmd+click preserves native new-tab behavior
    let cmdDefaultPrevented = true;
    const suppressJsdomNav = (event: MouseEvent) => {
      cmdDefaultPrevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', suppressJsdomNav);
    try {
      fireEvent.click(roadmapLink, { button: 0, metaKey: true });
    } finally {
      document.removeEventListener('click', suppressJsdomNav);
    }
    expect(cmdDefaultPrevented).toBe(false);
    expect(onPlainLinkClick).not.toHaveBeenCalled();

    // Plain click delegates to onPlainLinkClick, prevents navigation, and closes search
    const plainClick = fireEvent.click(roadmapLink, { button: 0 });
    expect(plainClick).toBe(false);
    expect(onPlainLinkClick).toHaveBeenCalledWith('https://roadmap.example.com', 'Roadmap');
    expect(screen.queryByRole('dialog', { name: 'Search bookmarks' })).not.toBeInTheDocument();
  });

  it('renders aligned right on the top row even when Key Links is absent', () => {
    render(
      <BookmarksCards
        cards={[]}
        keyLinksCard={null}
        onCardClick={vi.fn()}
        searchSlot={<BookmarkSearch spaces={fixtureSpaces} />}
      />,
    );

    const trigger = screen.getByRole('button', { name: /search bookmarks/i });
    expect(trigger).toBeVisible();
    expect(trigger.closest('.ml-auto')).not.toBeNull();
  });

  it('places search icon on the left of Key Links and anchors dialog left when position="left"', () => {
    render(
      <BookmarksCards
        cards={fixtureSpaces[0]?.cards ?? []}
        onCardClick={vi.fn()}
        searchPosition="left"
        searchSlot={<BookmarkSearch spaces={fixtureSpaces} position="left" />}
      />,
    );

    const trigger = screen.getByRole('button', { name: /search bookmarks/i });
    const keyLinksRegion = screen.getByRole('region', { name: 'Bookmarks Bar' });

    expect(
      trigger.compareDocumentPosition(keyLinksRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Search bookmarks' });
    expect(dialog).toHaveClass('left-0');
    expect(dialog).not.toHaveClass('right-0');
  });
});

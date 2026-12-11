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

  it('invokes onCardClick when a card title button is clicked', () => {
    const onCardClick = vi.fn();
    render(<BookmarksCards cards={fixtureCards} onCardClick={onCardClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Work' }));

    expect(onCardClick).toHaveBeenCalledWith(fixtureCards[1]);
  });
});

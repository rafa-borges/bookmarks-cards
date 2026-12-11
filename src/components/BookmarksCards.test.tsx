import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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

  it('invokes onCardClick when a card title button is clicked', () => {
    const onCardClick = vi.fn();
    render(<BookmarksCards cards={fixtureCards} onCardClick={onCardClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Work' }));

    expect(onCardClick).toHaveBeenCalledWith(fixtureCards[1]);
  });
});

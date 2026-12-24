import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkCardItem } from '../types/BookmarkCards.ts';
import { CollapsedCardPreview } from './CollapsedCardPreview.tsx';

const sampleItems: BookmarkCardItem[] = [
  { id: 'i1', name: 'Wiki', url: 'https://wiki.example.com', icon: 'icon-wiki.png' },
  { id: 'i2', name: 'Docs', url: 'https://docs.example.com', icon: '' },
];

function PreviewHarness({
  onOpenLink,
}: {
  readonly onOpenLink?: (url: string, title: string) => boolean | undefined;
}) {
  const cardRef = useRef<HTMLElement>(null);
  return (
    <div>
      <button type="button">Outside</button>
      <section ref={cardRef}>
        <CollapsedCardPreview
          cardName="Engineering"
          items={sampleItems}
          cardRef={cardRef}
          onOpenLink={onOpenLink}
        />
      </section>
    </div>
  );
}

describe('CollapsedCardPreview', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens portal preview on click, forwards link clicks, and closes on outside click or Escape', () => {
    const onOpenLink = vi.fn(() => true);
    render(<PreviewHarness onOpenLink={onOpenLink} />);

    const trigger = screen.getByRole('button', { name: 'Preview Engineering bookmarks' });
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Engineering bookmarks preview' });
    expect(dialog).toBeVisible();
    expect(dialog.parentElement).toBe(document.body);

    const wikiLink = screen.getByRole('link', { name: 'Wiki' });
    fireEvent.click(wikiLink, { button: 0 });
    expect(onOpenLink).toHaveBeenCalledWith('https://wiki.example.com', 'Wiki');

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }));
    expect(
      screen.queryByRole('dialog', { name: 'Engineering bookmarks preview' }),
    ).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Engineering bookmarks preview' })).toBeVisible();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Engineering bookmarks preview' }),
    ).not.toBeInTheDocument();
  });

  it('opens and closes after hover delays', () => {
    vi.useFakeTimers();
    render(<PreviewHarness />);

    const trigger = screen.getByRole('button', { name: 'Preview Engineering bookmarks' });
    fireEvent.mouseEnter(trigger);

    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(
      screen.queryByRole('dialog', { name: 'Engineering bookmarks preview' }),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('dialog', { name: 'Engineering bookmarks preview' })).toBeVisible();

    fireEvent.mouseLeave(trigger);
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(
      screen.queryByRole('dialog', { name: 'Engineering bookmarks preview' }),
    ).not.toBeInTheDocument();
  });
});
